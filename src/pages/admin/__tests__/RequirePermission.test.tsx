import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { RequirePermission } from "@/pages/admin/RequirePermission";
import type { AdminPermissions } from "@/lib/auth/AdminAuthContext";

const mockPermissions = vi.hoisted(() => ({ current: {} as AdminPermissions }));

vi.mock("@/lib/auth/AdminAuthContext", () => ({
  useAdminAuth: () => ({ permissions: mockPermissions.current }),
}));

function setPermissions(overrides: Partial<AdminPermissions>) {
  mockPermissions.current = {
    manageInventory: false,
    manageLeads: false,
    manageEmployees: false,
    manageSettings: false,
    isSuperAdmin: false,
    isSalesRep: false,
    ...overrides,
  };
}

describe("RequirePermission", () => {
  it("renders children when the named permission is granted", () => {
    setPermissions({ manageEmployees: true });
    render(
      <RequirePermission check="manageEmployees">
        <p>Team Management content</p>
      </RequirePermission>,
    );
    expect(screen.getByText("Team Management content")).toBeInTheDocument();
  });

  it("renders a denial message instead of children when the permission is missing", () => {
    setPermissions({ manageEmployees: false });
    render(
      <RequirePermission check="manageEmployees">
        <p>Team Management content</p>
      </RequirePermission>,
    );
    expect(screen.queryByText("Team Management content")).not.toBeInTheDocument();
    expect(screen.getByText(/don't have access to this section/i)).toBeInTheDocument();
  });

  it("supports a predicate check combining multiple permissions", () => {
    setPermissions({ manageLeads: false, isSalesRep: true });
    render(
      <RequirePermission check={(p) => p.manageLeads || p.isSalesRep}>
        <p>Leads content</p>
      </RequirePermission>,
    );
    expect(screen.getByText("Leads content")).toBeInTheDocument();
  });
});
