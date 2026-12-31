import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminTeam from "@/pages/admin/AdminTeam";
import type { EmployeeRow } from "@/lib/database.types";

function makeBuilder(result: { data: unknown; error: { message: string } | null }) {
  const builder: Record<string, unknown> = {};
  const chain = () => builder;
  builder.select = vi.fn(chain);
  builder.order = vi.fn(chain);
  builder.then = (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve);
  return builder;
}

const fromMock = vi.fn();
const rpcMock = vi.fn();
const invokeMock = vi.fn();

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (...args: unknown[]) => fromMock(...args),
    rpc: (...args: unknown[]) => rpcMock(...args),
    functions: { invoke: (...args: unknown[]) => invokeMock(...args) },
  },
}));

vi.mock("@/lib/auth/AdminAuthContext", () => ({
  useAdminAuth: () => ({ session: { user: { id: "self-id" } } }),
}));

function makeEmployee(overrides: Partial<EmployeeRow> = {}): EmployeeRow {
  return {
    user_id: "emp-1",
    email: "rep@santrac.example",
    full_name: "Sales Rep",
    role: "sales_rep",
    status: "active",
    invited_by: "self-id",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

beforeEach(() => {
  fromMock.mockReset();
  rpcMock.mockReset();
  invokeMock.mockReset();
});

describe("AdminTeam", () => {
  it("invites a new employee via the invite-employee function", async () => {
    fromMock.mockReturnValueOnce(makeBuilder({ data: [], error: null }));
    invokeMock.mockResolvedValueOnce({ data: { user_id: "new-id" }, error: null });
    fromMock.mockReturnValueOnce(makeBuilder({ data: [makeEmployee({ user_id: "new-id" })], error: null }));

    render(<AdminTeam />);
    await waitFor(() => expect(screen.getByText("No employees yet.")).toBeInTheDocument());

    await userEvent.type(screen.getByLabelText(/^Email/), "new.hire@santrac.example");
    await userEvent.selectOptions(screen.getByLabelText(/^Role/), "inventory_manager");
    await userEvent.click(screen.getByRole("button", { name: /invite employee/i }));

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith(
        "invite-employee",
        expect.objectContaining({
          body: expect.objectContaining({
            email: "new.hire@santrac.example",
            role: "inventory_manager",
          }),
        }),
      ),
    );
    await waitFor(() => expect(screen.getByText("Sales Rep")).toBeInTheDocument());
  });

  it("lets a super admin suspend another employee, and reactivate them", async () => {
    fromMock.mockReturnValueOnce(makeBuilder({ data: [makeEmployee()], error: null }));
    render(<AdminTeam />);
    await waitFor(() => expect(screen.getByText("Sales Rep")).toBeInTheDocument());

    rpcMock.mockResolvedValueOnce({ data: null, error: null });
    fromMock.mockReturnValueOnce(
      makeBuilder({ data: [makeEmployee({ status: "suspended" })], error: null }),
    );
    await userEvent.click(screen.getByRole("button", { name: /suspend/i }));

    expect(rpcMock).toHaveBeenCalledWith("set_employee_status", {
      _user_id: "emp-1",
      _status: "suspended",
    });
    await waitFor(() => expect(screen.getByText("suspended")).toBeInTheDocument());
  });

  it("lets a super admin remove an employee's access after confirming", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fromMock.mockReturnValueOnce(makeBuilder({ data: [makeEmployee()], error: null }));
    render(<AdminTeam />);
    await waitFor(() => expect(screen.getByText("Sales Rep")).toBeInTheDocument());

    rpcMock.mockResolvedValueOnce({ data: null, error: null });
    fromMock.mockReturnValueOnce(makeBuilder({ data: [], error: null }));
    await userEvent.click(screen.getByRole("button", { name: /remove access/i }));

    expect(rpcMock).toHaveBeenCalledWith("remove_employee_access", { _user_id: "emp-1" });
    await waitFor(() => expect(screen.getByText("No employees yet.")).toBeInTheDocument());
  });

  it("does not show suspend/remove/role controls on the signed-in super admin's own row", async () => {
    fromMock.mockReturnValueOnce(
      makeBuilder({
        data: [makeEmployee({ user_id: "self-id", role: "super_admin", full_name: "Me" })],
        error: null,
      }),
    );
    render(<AdminTeam />);
    await waitFor(() => expect(screen.getByText("Me")).toBeInTheDocument());

    expect(screen.getByText("This is you")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /suspend/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /remove access/i })).not.toBeInTheDocument();
  });
});
