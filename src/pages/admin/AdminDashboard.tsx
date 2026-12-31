import { Link } from "react-router-dom";
import { Package, MessageSquare, Settings, Tag, Users } from "lucide-react";
import { useNewLeadsCount } from "@/hooks/useNewLeadsCount";
import { useAdminAuth, type AdminPermissions } from "@/lib/auth/AdminAuthContext";

const links: {
  to: string;
  icon: typeof Package;
  label: string;
  body: string;
  show: (p: AdminPermissions) => boolean;
}[] = [
  {
    to: "/admin/inventory",
    icon: Package,
    label: "Inventory",
    body: "Add, edit, publish, and manage equipment listings.",
    show: () => true,
  },
  {
    to: "/admin/categories",
    icon: Tag,
    label: "Categories",
    body: "Manage the equipment categories used across the site.",
    show: (p) => p.manageInventory,
  },
  {
    to: "/admin/leads",
    icon: MessageSquare,
    label: "Leads",
    body: "Review quote requests and update their status.",
    show: (p) => p.manageLeads || p.isSalesRep,
  },
  {
    to: "/admin/team",
    icon: Users,
    label: "Team Management",
    body: "Invite employees, assign roles, and manage access.",
    show: (p) => p.manageEmployees,
  },
  {
    to: "/admin/settings",
    icon: Settings,
    label: "Settings",
    body: "Update the phone, WhatsApp, email, address, and social links shown on the site.",
    show: (p) => p.manageSettings,
  },
];

export default function AdminDashboard() {
  const newLeadsCount = useNewLeadsCount();
  const { permissions } = useAdminAuth();
  const visibleLinks = links.filter((link) => link.show(permissions));

  return (
    <div>
      <h1 className="text-2xl font-bold text-ink-900">Dashboard</h1>
      <p className="mt-1 text-sm text-ink-500">SANTRAC admin.</p>

      {Boolean(newLeadsCount) && (permissions.manageLeads || permissions.isSalesRep) && (
        <Link
          to="/admin/leads"
          className="mt-4 flex items-center gap-3 rounded-lg border border-brand-200 bg-brand-50 p-4 text-sm font-semibold text-brand-700"
        >
          <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-brand-500 px-2 text-white">
            {newLeadsCount}
          </span>
          {newLeadsCount === 1 ? "New lead waiting" : "New leads waiting"} — review now →
        </Link>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {visibleLinks.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.to}
              to={link.to}
              className="rounded-lg border border-ink-200 bg-white p-5 transition-colors hover:border-ink-900"
            >
              <Icon aria-hidden="true" className="h-5 w-5 text-brand-500" />
              <p className="mt-3 text-sm font-semibold text-ink-900">{link.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-500">{link.body}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
