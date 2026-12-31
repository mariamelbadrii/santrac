import { useState } from "react";
import { Link } from "react-router-dom";
import { useAdminEquipmentList } from "@/hooks/useAdminEquipment";
import { equipmentTitle } from "@/lib/display";
import { Badge } from "@/components/ui/Badge";
import { useAdminAuth } from "@/lib/auth/AdminAuthContext";
import { supabase } from "@/lib/supabase";
import type { EquipmentStatus } from "@/lib/database.types";

const statusTone: Record<EquipmentStatus, "success" | "neutral" | "warning" | "brand"> = {
  published: "success",
  draft: "neutral",
  sold: "warning",
  archived: "neutral",
};

export default function AdminInventoryList() {
  const { equipment, loading, refresh } = useAdminEquipmentList();
  const { permissions } = useAdminAuth();
  const [markingSoldId, setMarkingSoldId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const markSold = async (id: string) => {
    setMarkingSoldId(id);
    const { error } = await supabase.rpc("mark_equipment_sold", { _equipment_id: id });
    setMarkingSoldId(null);
    if (!error) refresh();
  };

  const review = async (id: string, approve: boolean) => {
    setReviewingId(id);
    const { error } = await supabase.rpc("approve_equipment", { _equipment_id: id, _approve: approve });
    setReviewingId(null);
    if (!error) refresh();
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-ink-900">Inventory</h1>
        {permissions.manageInventory && (
          <Link
            to="/admin/inventory/new"
            className="inline-flex h-10 items-center justify-center rounded-md bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
          >
            Add equipment
          </Link>
        )}
      </div>

      <div className="mt-6 overflow-hidden rounded-lg border border-ink-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-ink-50 text-left text-ink-500">
            <tr>
              <th className="px-4 py-3 font-medium">Equipment</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Availability</th>
              <th className="px-4 py-3 font-medium">Featured</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="px-4 py-6 text-ink-500" colSpan={5}>
                  Loading…
                </td>
              </tr>
            ) : equipment.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-ink-500" colSpan={5}>
                  No equipment yet.
                </td>
              </tr>
            ) : (
              equipment.map((item) => (
                <tr key={item.id} className="border-t border-ink-100">
                  <td className="px-4 py-3 font-medium text-ink-900">
                    <span className="flex items-center gap-2">
                      {equipmentTitle(item)}
                      {item.model_is_reference && (
                        <Badge tone="warning">Reference — review model</Badge>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2">
                      <Badge tone={statusTone[item.status]}>{item.status}</Badge>
                      {item.approval_status === "pending" && (
                        <Badge tone="warning">Pending approval</Badge>
                      )}
                      {item.approval_status === "rejected" && <Badge tone="neutral">Rejected</Badge>}
                    </span>
                  </td>
                  <td className="px-4 py-3 capitalize text-ink-600">
                    {item.availability.replace("_", " ")}
                  </td>
                  <td className="px-4 py-3 text-ink-600">{item.featured ? "Yes" : "No"}</td>
                  <td className="px-4 py-3 text-end">
                    <span className="inline-flex items-center gap-3">
                      {permissions.isSuperAdmin && item.approval_status === "pending" && (
                        <>
                          <button
                            type="button"
                            onClick={() => review(item.id, true)}
                            disabled={reviewingId === item.id}
                            className="text-emerald-600 hover:text-emerald-700 disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => review(item.id, false)}
                            disabled={reviewingId === item.id}
                            className="text-ink-500 hover:text-brand-600 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {permissions.manageLeads && item.availability !== "sold" && (
                        <button
                          type="button"
                          onClick={() => markSold(item.id)}
                          disabled={markingSoldId === item.id}
                          className="text-ink-600 hover:text-ink-900 disabled:opacity-50"
                        >
                          {markingSoldId === item.id ? "Marking…" : "Mark as sold"}
                        </button>
                      )}
                      {permissions.manageInventory && (
                        <Link to={`/admin/inventory/${item.id}/edit`} className="text-brand-600">
                          Edit
                        </Link>
                      )}
                    </span>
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
