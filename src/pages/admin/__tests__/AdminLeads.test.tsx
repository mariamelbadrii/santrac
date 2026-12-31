import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { LeadRow } from "@/lib/database.types";

// A minimal fake Supabase query builder: chainable methods return itself,
// and it's thenable so `await supabase.from(...).select(...).order(...)`
// resolves directly, matching how AdminLeads.tsx actually uses the client.
function makeBuilder(result: { data: unknown; error: { message: string } | null }) {
  const builder: Record<string, unknown> = {};
  const chain = () => builder;
  builder.select = vi.fn(chain);
  builder.order = vi.fn(chain);
  builder.update = vi.fn(chain);
  builder.eq = vi.fn(chain);
  builder.maybeSingle = vi.fn(() => Promise.resolve(result));
  builder.then = (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve);
  return builder;
}

const fromMock = vi.fn();

vi.mock("@/lib/supabase", () => ({
  supabase: {
    // "employees" (the assignment dropdown's sales-rep list) always gets a
    // stable empty result so it never consumes a mockReturnValueOnce slot
    // a test queued for its "leads" calls — every test below is about
    // leads, so fromMock's queue is reserved for those calls only.
    from: (table: string) =>
      table === "employees" ? makeBuilder({ data: [], error: null }) : fromMock(table),
  },
}));

// These tests predate RBAC and exercise AdminLeads as a full-access admin
// (the "manageLeads" super_admin/sales_manager case) — the assignment
// dropdown this unlocks fetches from "employees", which is just the
// chainable fromMock above and resolves to an empty list by default.
vi.mock("@/lib/auth/AdminAuthContext", () => ({
  useAdminAuth: () => ({
    session: { user: { id: "test-admin-id" } },
    role: "super_admin",
    permissions: {
      manageInventory: true,
      manageLeads: true,
      manageEmployees: true,
      manageSettings: true,
      isSuperAdmin: true,
      isSalesRep: false,
    },
    loading: false,
    roleError: null,
    signIn: vi.fn(),
    signOut: vi.fn(),
  }),
}));

function makeLead(overrides: Partial<LeadRow> = {}): LeadRow {
  return {
    id: "lead-1",
    full_name: "Ahmed Test",
    phone: "201012345678",
    equipment_need: "Forklift",
    location: "Cairo",
    company: null,
    email: null,
    brand_model_preference: null,
    additional_requirements: null,
    equipment_id: null,
    status: "new",
    source: null,
    utm_source: null,
    utm_medium: null,
    utm_campaign: null,
    utm_term: null,
    utm_content: null,
    honeypot: null,
    idempotency_key: null,
    is_suspicious: false,
    is_spam: false,
    archived: false,
    is_inspection_request: false,
    preferred_visit_date: null,
    assigned_to: null,
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

async function renderAdminLeads() {
  const { default: AdminLeads } = await import("@/pages/admin/AdminLeads");
  return render(<AdminLeads />);
}

beforeEach(() => {
  fromMock.mockReset();
});

describe("AdminLeads", () => {
  it("shows a retryable error instead of silently rendering 'No leads yet' on a failed read", async () => {
    fromMock.mockReturnValue(makeBuilder({ data: null, error: { message: "network down" } }));
    await renderAdminLeads();

    await waitFor(() => expect(screen.getByText(/couldn't load leads/i)).toBeInTheDocument());
    expect(screen.queryByText(/no leads yet/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("retry re-fetches and renders leads on success", async () => {
    fromMock
      .mockReturnValueOnce(makeBuilder({ data: null, error: { message: "network down" } }))
      .mockReturnValueOnce(makeBuilder({ data: [makeLead()], error: null }));
    await renderAdminLeads();

    await waitFor(() => expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => expect(screen.getByText("Ahmed Test")).toBeInTheDocument());
  });

  it("reverts the status change and shows an error when the update fails", async () => {
    const lead = makeLead();
    fromMock
      .mockReturnValueOnce(makeBuilder({ data: [lead], error: null }))
      .mockReturnValueOnce(makeBuilder({ data: null, error: { message: "update failed" } }));
    await renderAdminLeads();

    await waitFor(() => expect(screen.getByText("Ahmed Test")).toBeInTheDocument());
    const select = screen.getByDisplayValue("new") as HTMLSelectElement;
    await userEvent.selectOptions(select, "contacted");

    await waitFor(() => expect(screen.getByText(/update failed/i)).toBeInTheDocument());
    expect((screen.getByDisplayValue("new") as HTMLSelectElement).value).toBe("new");
  });

  it("reverts on a zero-row update (no error, but no data) with a generic message", async () => {
    const lead = makeLead();
    fromMock
      .mockReturnValueOnce(makeBuilder({ data: [lead], error: null }))
      .mockReturnValueOnce(makeBuilder({ data: null, error: null }));
    await renderAdminLeads();

    await waitFor(() => expect(screen.getByText("Ahmed Test")).toBeInTheDocument());
    const select = screen.getByDisplayValue("new") as HTMLSelectElement;
    await userEvent.selectOptions(select, "won");

    await waitFor(() => expect(screen.getByText(/didn't save/i)).toBeInTheDocument());
    expect((screen.getByDisplayValue("new") as HTMLSelectElement).value).toBe("new");
  });

  it("commits the status change and reconciles with the persisted row on success", async () => {
    const lead = makeLead();
    const updated = { ...lead, status: "contacted" as const };
    fromMock
      .mockReturnValueOnce(makeBuilder({ data: [lead], error: null }))
      .mockReturnValueOnce(makeBuilder({ data: updated, error: null }));
    await renderAdminLeads();

    await waitFor(() => expect(screen.getByText("Ahmed Test")).toBeInTheDocument());
    const select = screen.getByDisplayValue("new") as HTMLSelectElement;
    await userEvent.selectOptions(select, "contacted");

    await waitFor(() => expect((screen.getByDisplayValue("contacted") as HTMLSelectElement).value).toBe("contacted"));
  });

  it("recovers cleanly from a duplicate/suspicious-flagged lead — still renders and is actionable", async () => {
    const lead = makeLead({ is_suspicious: true, phone: "201099990000" });
    fromMock.mockReturnValueOnce(makeBuilder({ data: [lead], error: null }));
    await renderAdminLeads();

    await waitFor(() => expect(screen.getByText("Ahmed Test")).toBeInTheDocument());
    expect(screen.getByText(/suspicious/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /mark spam/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /archive/i })).toBeInTheDocument();
  });

  it("shows the inspection intent and preferred visit date on the admin dashboard", async () => {
    const lead = makeLead({
      is_inspection_request: true,
      preferred_visit_date: "2027-03-15",
      phone: "201099990001",
    });
    fromMock.mockReturnValueOnce(makeBuilder({ data: [lead], error: null }));
    await renderAdminLeads();

    await waitFor(() => expect(screen.getByText("Ahmed Test")).toBeInTheDocument());
    expect(screen.getByText(/^Inspection$/)).toBeInTheDocument();
    expect(screen.getByText(/preferred visit date/i)).toBeInTheDocument();
  });
});
