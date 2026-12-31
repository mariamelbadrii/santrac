import { Link } from "react-router-dom";
import { ArrowRight, ArrowLeft, MapPin } from "lucide-react";
import type { EquipmentRow } from "@/lib/database.types";
import {
  displayOrDash,
  equipmentTitle,
  equipmentReferenceLabel,
  formatPrice,
  localizeCategory,
  localizeLocation,
} from "@/lib/display";
import { extractCapacity, extractLiftHeight, formatCapacity, formatLiftHeight } from "@/lib/equipment-specs";
import { useI18n } from "@/lib/i18n";
import { useEquipmentTypes } from "@/hooks/useEquipmentTypes";
import { Badge } from "@/components/ui/Badge";
import { Bdi } from "@/components/ui/Bdi";
import { cn } from "@/lib/utils";

const conditionTone: Record<EquipmentRow["condition"], "brand" | "neutral" | "success"> = {
  new: "success",
  used: "neutral",
  refurbished: "brand",
};

export function EquipmentCard({ equipment }: { equipment: EquipmentRow }) {
  const { t, locale, dir } = useI18n();
  const { types: categoryTypes } = useEquipmentTypes();
  const ArrowIcon = dir === "rtl" ? ArrowLeft : ArrowRight;
  const category = localizeCategory(equipment.category, categoryTypes, locale);
  const location = localizeLocation(equipment.location, locale);
  const capacity = extractCapacity(equipment.specifications);
  const liftHeight = extractLiftHeight(equipment.specifications);
  const capacityLabel = capacity?.valueKg !== undefined ? formatCapacity(capacity, locale) : undefined;
  const title = equipmentTitle(equipment, category, capacityLabel);
  const referenceLabel = equipmentReferenceLabel(equipment, locale);

  return (
    <Link
      to={`/equipment/${equipment.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-ink-100 bg-white transition-shadow duration-200 hover:shadow-card-hover"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-ink-50">
        {equipment.main_image ? (
          <img
            src={equipment.main_image}
            alt={title}
            className="h-full w-full object-cover transition-transform duration-300 ease-swift group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm font-medium text-ink-300">
            {title}
          </div>
        )}
        {equipment.featured && (
          <span className="absolute start-3 top-3 rounded bg-brand-500 px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wide text-white">
            {t.equipment.featuredBadge}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <span
          className={cn(
            "text-[0.6875rem] font-semibold text-brand-500",
            dir === "ltr" ? "uppercase tracking-widest2" : "tracking-normal",
          )}
        >
          {category}
        </span>
        <h3 className="text-lg font-semibold leading-snug text-ink-900">
          <Bdi dir="ltr">{title}</Bdi>
        </h3>
        {referenceLabel && (
          <p className="-mt-1.5 text-xs text-ink-400">
            <Bdi dir="ltr">{referenceLabel}</Bdi>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={conditionTone[equipment.condition]}>{t.enums.condition[equipment.condition]}</Badge>
          {equipment.year && (
            <Badge>
              <Bdi dir="ltr">{equipment.year}</Bdi>
            </Badge>
          )}
          <Badge tone={equipment.availability === "sold" ? "warning" : "success"}>
            {t.enums.availability[equipment.availability]}
          </Badge>
        </div>

        {(capacity || liftHeight) && (
          <p className="text-sm text-ink-600">
            <Bdi dir="ltr">
              {[
                capacity && formatCapacity(capacity, locale),
                liftHeight && formatLiftHeight(liftHeight, locale),
              ]
                .filter(Boolean)
                .join(" · ")}
            </Bdi>
          </p>
        )}

        {location && (
          <p className="flex items-center gap-1.5 text-sm text-ink-500">
            <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            {displayOrDash(location)}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between border-t border-ink-100 pt-4">
          <span className="text-[0.9375rem] font-semibold text-ink-900">
            {formatPrice(equipment, locale)}
          </span>
          <span className="flex items-center gap-1 text-sm font-semibold text-ink-700 transition-colors group-hover:text-brand-500">
            {t.equipment.viewDetails}
            <ArrowIcon aria-hidden="true" className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
