import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import type { EquipmentRow } from "@/lib/database.types";
import { useAdminAuth } from "@/lib/auth/AdminAuthContext";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface EquipmentActionsPanelProps {
  equipment: EquipmentRow;
  onChange: (next: EquipmentRow) => void;
}

export function EquipmentActionsPanel({ equipment, onChange }: EquipmentActionsPanelProps) {
  const navigate = useNavigate();
  const { permissions } = useAdminAuth();
  const [busy, setBusy] = useState<string | null>(null);

  const apply = async (label: string, patch: Partial<EquipmentRow>) => {
    setBusy(label);
    const { data, error } = await supabase
      .from("equipment")
      .update(patch)
      .eq("id", equipment.id)
      .select()
      .single();
    setBusy(null);
    if (!error && data) onChange(data);
  };

  const review = async (approve: boolean) => {
    setBusy(approve ? "approve" : "reject");
    const { error } = await supabase.rpc("approve_equipment", {
      _equipment_id: equipment.id,
      _approve: approve,
    });
    setBusy(null);
    if (!error) {
      onChange({
        ...equipment,
        approval_status: approve ? "approved" : "rejected",
        published: approve,
      });
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete ${equipment.brand} ${equipment.model}? This cannot be undone.`)) return;
    setBusy("delete");
    const { error } = await supabase.from("equipment").delete().eq("id", equipment.id);
    setBusy(null);
    if (!error) navigate("/admin/inventory");
  };

  return (
    <div className="rounded-lg border border-ink-200 bg-white p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={equipment.published ? "success" : "neutral"}>
          {equipment.published ? "Published" : "Not published"}
        </Badge>
        <Badge tone="neutral">{equipment.status}</Badge>
        {equipment.featured && <Badge tone="brand">Featured</Badge>}
        {equipment.approval_status === "pending" && <Badge tone="warning">Pending approval</Badge>}
        {equipment.approval_status === "rejected" && <Badge tone="neutral">Rejected</Badge>}
      </div>

      {permissions.isSuperAdmin && equipment.approval_status === "pending" && (
        <div className="mt-4 flex flex-wrap gap-2 rounded-md bg-amber-50 p-3">
          <p className="w-full text-sm text-amber-800">
            This listing is held pending your approval before it can go live.
          </p>
          <Button size="sm" disabled={busy !== null} onClick={() => review(true)}>
            {busy === "approve" ? "Approving…" : "Approve & publish"}
          </Button>
          <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => review(false)}>
            {busy === "reject" ? "Rejecting…" : "Reject"}
          </Button>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {!equipment.published ? (
          <Button
            size="sm"
            disabled={busy !== null}
            onClick={() => apply("publish", { published: true, status: "published" })}
          >
            {busy === "publish" ? "Publishing…" : "Publish"}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={busy !== null}
            onClick={() => apply("unpublish", { published: false, status: "draft" })}
          >
            {busy === "unpublish" ? "Unpublishing…" : "Unpublish"}
          </Button>
        )}

        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null}
          onClick={() => apply("sold", { status: "sold", availability: "sold" })}
        >
          {busy === "sold" ? "Saving…" : "Mark sold"}
        </Button>

        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null}
          onClick={() => apply("archive", { status: "archived", published: false })}
        >
          {busy === "archive" ? "Archiving…" : "Archive"}
        </Button>

        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null}
          onClick={() => apply("feature", { featured: !equipment.featured })}
        >
          {busy === "feature" ? "Saving…" : equipment.featured ? "Unfeature" : "Feature"}
        </Button>

        <Button size="sm" variant="ghost" disabled={busy !== null} onClick={remove} className="text-brand-600">
          {busy === "delete" ? "Deleting…" : "Delete"}
        </Button>
      </div>
    </div>
  );
}
