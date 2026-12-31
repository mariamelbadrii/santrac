import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import type { AdminPermissions } from "@/lib/auth/AdminAuthContext";

const mockPermissions = vi.hoisted(() => ({ current: {} as AdminPermissions }));

vi.mock("@/lib/auth/AdminAuthContext", () => ({
  useAdminAuth: () => ({ permissions: mockPermissions.current }),
}));

vi.mock("@/hooks/useNewLeadsCount", () => ({
  useNewLeadsCount: () => 0,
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

function renderDashboard() {
  return render(
    <MemoryRouter>
      <AdminDashboard />
    </MemoryRouter>,
  );
}

describe("AdminDashboard quick links", () => {
  it("shows every quick link to a super admin", () => {
    setPermissions({
      manageInventory: true,
      manageLeads: true,
      manageEmployees: true,
      manageSettings: true,
      isSuperAdmin: true,
    });
    renderDashboard();
    for (const label of ["Inventory", "Categories", "Leads", "Team Management", "Settings"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("only offers Inventory to a sales rep, not Categories, Settings, or Team Management", () => {
    setPermissions({ isSalesRep: true });
    renderDashboard();
    expect(screen.getByText("Inventory")).toBeInTheDocument();
    expect(screen.getByText("Leads")).toBeInTheDocument();
    expect(screen.queryByText("Categories")).not.toBeInTheDocument();
    expect(screen.queryByText("Settings")).not.toBeInTheDocument();
    expect(screen.queryByText("Team Management")).not.toBeInTheDocument();
  });

  it("offers Categories to an inventory manager but not Leads or Settings", () => {
    setPermissions({ manageInventory: true });
    renderDashboard();
    expect(screen.getByText("Inventory")).toBeInTheDocument();
    expect(screen.getByText("Categories")).toBeInTheDocument();
    expect(screen.queryByText("Leads")).not.toBeInTheDocument();
    expect(screen.queryByText("Settings")).not.toBeInTheDocument();
    expect(screen.queryByText("Team Management")).not.toBeInTheDocument();
  });
});
