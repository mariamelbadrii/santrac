import { useState, type FormEvent } from "react";
import { useEmployees } from "@/hooks/useEmployees";
import { useAdminAuth } from "@/lib/auth/AdminAuthContext";
import { supabase } from "@/lib/supabase";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import type { AppRole, EmployeeStatus } from "@/lib/database.types";

const ASSIGNABLE_ROLES: AppRole[] = [
  "super_admin",
  "inventory_manager",
  "sales_manager",
  "sales_rep",
];

const roleLabel: Record<string, string> = {
  admin: "Super Admin (legacy)",
  super_admin: "Super Admin",
  inventory_manager: "Inventory Manager",
  sales_manager: "Sales Manager",
  sales_rep: "Sales Representative",
};

export default function AdminTeam() {
  const { employees, loading, refresh } = useEmployees();
  const { session } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<AppRole>("sales_rep");
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const currentUserId = session?.user.id;

  const onInvite = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setInviting(true);
    const { error: invokeError } = await supabase.functions.invoke("invite-employee", {
      body: { email, role, full_name: fullName || undefined },
    });
    setInviting(false);
    if (invokeError) {
      setError(invokeError.message);
      return;
    }
    setEmail("");
    setFullName("");
    setRole("sales_rep");
    refresh();
  };

  const changeRole = async (userId: string, nextRole: AppRole) => {
    setBusyUserId(userId);
    const { error: rpcError } = await supabase.rpc("update_employee_role", {
      _user_id: userId,
      _role: nextRole,
    });
    setBusyUserId(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    refresh();
  };

  const setStatus = async (userId: string, status: EmployeeStatus) => {
    setBusyUserId(userId);
    const { error: rpcError } = await supabase.rpc("set_employee_status", {
      _user_id: userId,
      _status: status,
    });
    setBusyUserId(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    refresh();
  };

  const removeAccess = async (userId: string, label: string) => {
    if (!window.confirm(`Remove ${label}'s access entirely? They would need a new invitation.`)) {
      return;
    }
    setBusyUserId(userId);
    const { error: rpcError } = await supabase.rpc("remove_employee_access", {
      _user_id: userId,
    });
    setBusyUserId(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    refresh();
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-ink-900">Team Management</h1>
      <p className="mt-1 text-sm text-ink-500">
        Invite employees, assign roles, and suspend or remove access. Only super admins can see
        this page.
      </p>

      <form onSubmit={onInvite} className="mt-6 flex max-w-2xl flex-wrap items-end gap-3">
        <Field label="Email" htmlFor="invite-email" required>
          <Input
            id="invite-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Field label="Full name" htmlFor="invite-name">
          <Input id="invite-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label="Role" htmlFor="invite-role" required>
          <Select
            id="invite-role"
            value={role}
            onChange={(e) => setRole(e.target.value as AppRole)}
          >
            {ASSIGNABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" disabled={inviting}>
          {inviting ? "Inviting…" : "Invite employee"}
        </Button>
      </form>
      {error && <p className="mt-2 text-sm text-brand-600">{error}</p>}

      <div className="mt-6 overflow-hidden rounded-lg border border-ink-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-ink-50 text-left text-ink-500">
            <tr>
              <th className="px-4 py-3 font-medium">Employee</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="px-4 py-6 text-ink-500" colSpan={4}>
                  Loading…
                </td>
              </tr>
            ) : employees.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-ink-500" colSpan={4}>
                  No employees yet.
                </td>
              </tr>
            ) : (
              employees.map((employee) => {
                const isSelf = employee.user_id === currentUserId;
                const busy = busyUserId === employee.user_id;
                return (
                  <tr key={employee.user_id} className="border-t border-ink-100">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink-900">{employee.full_name || employee.email}</p>
                      <p className="text-ink-500">{employee.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      {isSelf ? (
                        <Badge tone="brand">{roleLabel[employee.role]}</Badge>
                      ) : (
                        <Select
                          value={employee.role}
                          disabled={busy}
                          onChange={(e) => changeRole(employee.user_id, e.target.value as AppRole)}
                          className="h-9 w-48"
                        >
                          {ASSIGNABLE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {roleLabel[r]}
                            </option>
                          ))}
                        </Select>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={employee.status === "active" ? "success" : "neutral"}>
                        {employee.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-end">
                      {isSelf ? (
                        <span className="text-ink-400">This is you</span>
                      ) : (
                        <span className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setStatus(
                                employee.user_id,
                                employee.status === "active" ? "suspended" : "active",
                              )
                            }
                            className="text-brand-600 hover:text-brand-700 disabled:opacity-50"
                          >
                            {employee.status === "active" ? "Suspend" : "Reactivate"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              removeAccess(employee.user_id, employee.full_name || employee.email)
                            }
                            className="text-ink-400 hover:text-brand-600 disabled:opacity-50"
                          >
                            Remove access
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
