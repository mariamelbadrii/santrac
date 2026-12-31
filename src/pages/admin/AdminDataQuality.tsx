import { Link } from "react-router-dom";
import { useAdminEquipmentList } from "@/hooks/useAdminEquipment";
import { auditEquipment, type DataQualityReason } from "@/lib/data-quality";
import { equipmentTitle } from "@/lib/display";
import { Badge } from "@/components/ui/Badge";

const reasonLabels: Record<DataQualityReason, string> = {
  model_review: "Model looks like a stock reference, not a verified model number",
  ambiguous_spec: "Capacity/lift height has no explicit unit — can't be confirmed",
  missing_photo: "No main photo uploaded",
};

const reasonTone: Record<DataQualityReason, "warning" | "neutral"> = {
  model_review: "warning",
  ambiguous_spec: "warning",
  missing_photo: "neutral",
};

export default function AdminDataQuality() {
  const { equipment, loading } = useAdminEquipmentList();
  const flags = auditEquipment(equipment);

  return (
    <div>
      <h1 className="text-2xl font-bold text-ink-900">Data Quality</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink-500">
        Suggestions only — nothing here is applied automatically. Each listing below has something
        worth a human look: a model that might be an internal stock label rather than a verified
        manufacturer model number, a capacity/lift height with no explicit unit (so it can't be
        shown or filtered with confidence), or a missing photo.
      </p>

      {loading ? (
        <p className="mt-6 text-sm text-ink-500">Loading…</p>
      ) : flags.length === 0 ? (
        <p className="mt-6 text-sm text-ink-500">
          {equipment.length === 0 ? "No equipment yet." : "No data quality issues found."}
        </p>
      ) : (
        <div className="mt-6 overflow-hidden rounded-lg border border-ink-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-left text-ink-500">
              <tr>
                <th className="px-4 py-3 font-medium">Equipment</th>
                <th className="px-4 py-3 font-medium">Findings</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {flags.map(({ equipment: item, reasons }) => (
                <tr key={item.id} className="border-t border-ink-100 align-top">
                  <td className="px-4 py-3 font-medium text-ink-900">{equipmentTitle(item)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1.5">
                      {reasons.map((reason) => (
                        <div key={reason} className="flex items-center gap-2">
                          <Badge tone={reasonTone[reason]}>{reason.replace("_", " ")}</Badge>
                          <span className="text-xs text-ink-500">{reasonLabels[reason]}</span>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <Link to={`/admin/inventory/${item.id}/edit`} className="text-brand-600">
                      Review
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
