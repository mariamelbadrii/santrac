import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AdminLayout } from "@/components/admin/AdminLayout";
import type { AdminPermissions } from "@/lib/auth/AdminAuthContext";

const mockPermissions = vi.hoisted(() => ({ current: {} as AdminPermissions }));

vi.mock("@/lib/auth/AdminAuthContext", () => ({
  useAdminAuth: () => ({ signOut: vi.fn(), permissions: mockPermissions.current }),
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

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AdminLayout />
    </MemoryRouter>,
  );
}

describe("AdminLayout navigation", () => {
  it("shows every section to a super admin", () => {
    setPermissions({
      manageInventory: true,
      manageLeads: true,
      manageEmployees: true,
      manageSettings: true,
      isSuperAdmin: true,
    });
    renderLayout();
    for (const label of [
      "Dashboard",
      "Inventory",
      "Categories",
      "Leads",
      "Data Quality",
      "Team Management",
      "Activity Log",
      "Settings",
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("hides Team Management, Settings, Categories, and Data Quality from a sales rep", () => {
    setPermissions({ isSalesRep: true });
    renderLayout();
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Inventory")).toBeInTheDocument();
    expect(screen.getByText("Leads")).toBeInTheDocument();
    expect(screen.queryByText("Categories")).not.toBeInTheDocument();
    expect(screen.queryByText("Data Quality")).not.toBeInTheDocument();
    expect(screen.queryByText("Team Management")).not.toBeInTheDocument();
    expect(screen.queryByText("Activity Log")).not.toBeInTheDocument();
    expect(screen.queryByText("Settings")).not.toBeInTheDocument();
  });

  it("gives an inventory manager inventory-side sections but not leads or employee management", () => {
    setPermissions({ manageInventory: true });
    renderLayout();
    expect(screen.getByText("Categories")).toBeInTheDocument();
    expect(screen.getByText("Data Quality")).toBeInTheDocument();
    expect(screen.queryByText("Leads")).not.toBeInTheDocument();
    expect(screen.queryByText("Team Management")).not.toBeInTheDocument();
    expect(screen.queryByText("Settings")).not.toBeInTheDocument();
  });

  it("gives a sales manager leads but not inventory management or employee management", () => {
    setPermissions({ manageLeads: true });
    renderLayout();
    expect(screen.getByText("Leads")).toBeInTheDocument();
    expect(screen.queryByText("Categories")).not.toBeInTheDocument();
    expect(screen.queryByText("Data Quality")).not.toBeInTheDocument();
    expect(screen.queryByText("Team Management")).not.toBeInTheDocument();
  });
});
