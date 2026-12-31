import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { ActivityLogRow } from "@/lib/database.types";

const actionLabel: Record<string, string> = {
  equipment_created: "Equipment created",
  equipment_updated: "Equipment updated",
  equipment_marked_sold: "Equipment marked sold",
  equipment_approved: "Equipment approved",
  equipment_rejected: "Equipment rejected",
  lead_updated: "Lead updated",
  lead_assigned: "Lead assigned",
  employee_invited: "Employee invited",
  employee_suspended: "Employee suspended",
  employee_reactivated: "Employee reactivated",
  employee_access_removed: "Employee access removed",
  employee_role_changed: "Employee role changed",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default function AdminActivityLog() {
  const [entries, setEntries] = useState<ActivityLogRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("activity_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200)
      .then(({ data }) => {
        setEntries(data ?? []);
        setLoading(false);
      });
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold text-ink-900">Activity Log</h1>
      <p className="mt-1 text-sm text-ink-500">
        Every privileged action — equipment changes, lead assignment, employee management, and
        equipment approvals — recorded with who, when, and what changed.
      </p>

      <div className="mt-6 overflow-hidden rounded-lg border border-ink-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-ink-50 text-left text-ink-500">
            <tr>
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3 font-medium">Who</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Record</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="px-4 py-6 text-ink-500" colSpan={4}>
                  Loading…
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-ink-500" colSpan={4}>
                  No activity recorded yet.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.id} className="border-t border-ink-100 align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-ink-500">
                    {formatDate(entry.created_at)}
                  </td>
                  <td className="px-4 py-3 text-ink-700">{entry.actor_email ?? "—"}</td>
                  <td className="px-4 py-3 font-medium text-ink-900">
                    {actionLabel[entry.action] ?? entry.action}
                  </td>
                  <td className="px-4 py-3 text-ink-500">
                    {entry.entity_type}
                    {entry.entity_id ? ` · ${entry.entity_id.slice(0, 8)}` : ""}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
