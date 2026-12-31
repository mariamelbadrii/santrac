import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useI18n } from "@/lib/i18n";
import { useEquipmentBySlug, useEquipmentList } from "@/hooks/useEquipmentList";
import { useEquipmentTypes } from "@/hooks/useEquipmentTypes";
import {
  displayOrDash,
  equipmentTitle,
  equipmentReferenceLabel,
  buildEquipmentWhatsAppMessage,
  formatPrice,
  localizeCategory,
  localizeLocation,
} from "@/lib/display";
import {
  extractCapacity,
  extractLiftHeight,
  formatCapacity,
  formatLiftHeight,
  findRelatedEquipment,
} from "@/lib/equipment-specs";
import { localizeSpecKey, localizeSpecValue } from "@/lib/i18n/spec-keys";
import { WhatsAppCta } from "@/components/site/WhatsAppCta";
import { EquipmentCard } from "@/components/EquipmentCard";
import { Container } from "@/components/ui/Container";
import { Badge } from "@/components/ui/Badge";
import { Bdi } from "@/components/ui/Bdi";
import { Reveal } from "@/components/motion/Reveal";
import { Stagger, StaggerItem } from "@/components/motion/Stagger";
import { trackEvent } from "@/lib/analytics";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { cn } from "@/lib/utils";

// `uppercase` + letterspacing is a Latin-typography convention — Arabic
// script has no case and the extra tracking breaks letterform joins, so
// these eyebrow/section labels drop it in RTL instead of mirroring the
// English styling as-is.
const sectionLabelClass = (dir: "ltr" | "rtl", className: string) =>
  cn(className, dir === "ltr" ? "uppercase tracking-widest2" : "tracking-normal");

export default function EquipmentDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { t, locale, dir } = useI18n();
  const { equipment, loading } = useEquipmentBySlug(slug);
  const { equipment: allEquipment } = useEquipmentList();
  const { types: categoryTypes } = useEquipmentTypes();
  const [activeImage, setActiveImage] = useState(0);
  const BackIcon = dir === "rtl" ? ArrowRight : ArrowLeft;

  useEffect(() => {
    if (equipment) trackEvent("ViewContent", { equipment_id: equipment.id });
  }, [equipment]);

  // Called unconditionally (before the loading/not-found early returns
  // below) per the rules of hooks — structured data/description fall back
  // to generic catalogue copy until the listing itself has loaded.
  useDocumentMeta({
    title: equipment
      ? `${equipmentTitle(equipment, localizeCategory(equipment.category, categoryTypes, locale))} | SANTRAC`
      : t.equipment.title,
    description:
      (equipment && (locale === "ar" ? equipment.description_ar : equipment.description_en)) ||
      t.equipment.subtitle,
    canonicalPath: slug ? `/equipment/${slug}` : "/equipment",
    structuredData: equipment
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: equipmentTitle(equipment, localizeCategory(equipment.category, categoryTypes, locale)),
          brand: { "@type": "Brand", name: equipment.brand },
          category: equipment.category,
          ...(equipment.main_image ? { image: equipment.main_image } : {}),
          offers: {
            "@type": "Offer",
            priceCurrency: "EGP",
            availability:
              equipment.availability === "sold"
                ? "https://schema.org/SoldOut"
                : "https://schema.org/InStock",
            ...(equipment.price_mode === "fixed" && equipment.price !== null
              ? { price: equipment.price }
              : {}),
          },
        }
      : undefined,
  });

  if (loading) {
    return (
      <Container className="py-16">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="aspect-[4/3] animate-pulse rounded-lg bg-ink-50" />
          <div className="space-y-4">
            <div className="h-4 w-24 animate-pulse rounded bg-ink-50" />
            <div className="h-9 w-2/3 animate-pulse rounded bg-ink-50" />
            <div className="h-24 w-full animate-pulse rounded bg-ink-50" />
          </div>
        </div>
      </Container>
    );
  }

  if (!equipment) {
    return (
      <Container className="py-20 text-center">
        <p className="text-sm text-ink-500">{t.equipment.notFound}</p>
        <Link to="/equipment" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600">
          <BackIcon aria-hidden="true" className="h-4 w-4" />
          {t.equipmentDetail.backToEquipment}
        </Link>
      </Container>
    );
  }

  const specEntries = Object.entries(equipment.specifications ?? {});
  const gallery = [equipment.main_image, ...(equipment.additional_images ?? [])].filter(
    (src): src is string => Boolean(src),
  );
  const description = locale === "ar" ? equipment.description_ar : equipment.description_en;
  const bestSuitedFor = locale === "ar" ? equipment.best_suited_for_ar : equipment.best_suited_for_en;
  const category = localizeCategory(equipment.category, categoryTypes, locale);
  const location = localizeLocation(equipment.location, locale);
  const capacity = extractCapacity(equipment.specifications);
  const liftHeight = extractLiftHeight(equipment.specifications);
  const capacityLabel = capacity?.valueKg !== undefined ? formatCapacity(capacity, locale) : undefined;
  const title = equipmentTitle(equipment, category, capacityLabel);
  const referenceLabel = equipmentReferenceLabel(equipment, locale);
  const whatsappMessage = buildEquipmentWhatsAppMessage(equipment, category, locale, capacityLabel);
  // Capacity/lift height are pulled out as distinct fields above, so they
  // aren't repeated in the generic specifications table below.
  const otherSpecEntries = specEntries.filter(
    ([key]) => key !== capacity?.key && key !== liftHeight?.key,
  );
  const related = findRelatedEquipment(equipment, allEquipment, 3);

  return (
    <Container className="py-8 sm:py-12">
      <Link
        to="/equipment"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-900"
      >
        <BackIcon aria-hidden="true" className="h-4 w-4" />
        {t.equipmentDetail.backToEquipment}
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-14">
        <Reveal>
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-ink-50">
            {gallery.length > 0 ? (
              <AnimatePresence mode="wait">
                <motion.img
                  key={gallery[activeImage]}
                  src={gallery[activeImage]}
                  alt={title}
                  initial={{ opacity: 0, scale: 1.02 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35 }}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </AnimatePresence>
            ) : (
              <div className="flex h-full w-full items-center justify-center font-medium text-ink-300">
                {title}
              </div>
            )}
          </div>
          {gallery.length > 1 && (
            <div className="mt-3 flex gap-3 overflow-x-auto">
              {gallery.map((src, i) => (
                <button
                  key={src + i}
                  onClick={() => setActiveImage(i)}
                  aria-label={`${title} — image ${i + 1}`}
                  aria-current={activeImage === i}
                  className={cn(
                    "h-16 w-20 shrink-0 overflow-hidden rounded border-2 transition-colors",
                    activeImage === i ? "border-brand-500" : "border-transparent",
                  )}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </Reveal>

        <Reveal delay={0.1}>
          <span className={sectionLabelClass(dir, "text-xs font-semibold text-brand-500")}>
            {category}
          </span>
          <h1 className="mt-2 text-display-sm font-bold text-ink-900">
            <Bdi dir="ltr">{title}</Bdi>
          </h1>
          {referenceLabel && (
            <p className="mt-1 text-sm text-ink-500">
              <Bdi dir="ltr">{referenceLabel}</Bdi>
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Badge tone="neutral">{t.enums.condition[equipment.condition]}</Badge>
            {equipment.year && (
              <Badge tone="neutral">
                <Bdi dir="ltr">{equipment.year}</Bdi>
              </Badge>
            )}
            <Badge tone={equipment.availability === "sold" ? "warning" : "success"}>
              {t.enums.availability[equipment.availability]}
            </Badge>
          </div>

          <p className="mt-5 text-2xl font-bold text-ink-900">{formatPrice(equipment, locale)}</p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to={`/request-quote?equipment=${encodeURIComponent(equipment.slug)}`}
              state={{ equipmentId: equipment.id, equipmentNeed: title }}
              className="inline-flex h-12 items-center justify-center rounded bg-brand-500 px-7 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-600"
            >
              {t.equipmentDetail.requestQuote}
            </Link>
            {equipment.availability !== "sold" && (
              <Link
                to={`/request-quote?equipment=${encodeURIComponent(equipment.slug)}&intent=inspection`}
                state={{ equipmentId: equipment.id, equipmentNeed: title }}
                className="inline-flex h-12 items-center justify-center rounded border border-ink-200 px-7 text-sm font-semibold text-ink-900 transition-colors duration-150 hover:bg-ink-50"
              >
                {t.equipmentDetail.requestInspection}
              </Link>
            )}
            <WhatsAppCta message={whatsappMessage} />
          </div>

          <dl className="mt-9 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-ink-100 pt-6 text-sm sm:grid-cols-3">
            {capacity && (
              <div>
                <dt className="text-ink-400">{t.equipmentDetail.capacity}</dt>
                <dd className="mt-0.5 font-medium text-ink-900">
                  <Bdi dir="ltr">{formatCapacity(capacity, locale)}</Bdi>
                </dd>
              </div>
            )}
            {liftHeight && (
              <div>
                <dt className="text-ink-400">{t.equipmentDetail.liftHeight}</dt>
                <dd className="mt-0.5 font-medium text-ink-900">
                  <Bdi dir="ltr">{formatLiftHeight(liftHeight, locale)}</Bdi>
                </dd>
              </div>
            )}
            <div>
              <dt className="text-ink-400">{t.equipmentDetail.year}</dt>
              <dd className="mt-0.5 font-medium text-ink-900">
                {equipment.year ? <Bdi dir="ltr">{equipment.year}</Bdi> : displayOrDash(null)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-400">{t.equipmentDetail.location}</dt>
              <dd className="mt-0.5 font-medium text-ink-900">{displayOrDash(location)}</dd>
            </div>
          </dl>

          {otherSpecEntries.length > 0 && (
            <div className="mt-8 border-t border-ink-100 pt-6">
              <h2 className={sectionLabelClass(dir, "text-sm font-semibold text-ink-500")}>
                {t.equipmentDetail.specifications}
              </h2>
              <dl className="mt-4 divide-y divide-ink-100">
                {otherSpecEntries.map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <dt className="text-ink-500">{localizeSpecKey(key, locale)}</dt>
                    <dd className="font-medium text-ink-900">
                      <Bdi>{localizeSpecValue(String(value), locale)}</Bdi>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {description && (
            <div className="mt-8 border-t border-ink-100 pt-6">
              <h2 className={sectionLabelClass(dir, "text-sm font-semibold text-ink-500")}>
                {t.equipmentDetail.description}
              </h2>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-600">{description}</p>
            </div>
          )}

          {bestSuitedFor && (
            <div className="mt-8 border-t border-ink-100 pt-6">
              <h2 className={sectionLabelClass(dir, "text-sm font-semibold text-ink-500")}>
                {t.equipmentDetail.bestSuitedFor}
              </h2>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-600">{bestSuitedFor}</p>
            </div>
          )}
        </Reveal>
      </div>

      {related.length > 0 && (
        <Reveal delay={0.2}>
          <div className="mt-16 border-t border-ink-100 pt-10">
            <h2 className={sectionLabelClass(dir, "text-sm font-semibold text-ink-500")}>
              {t.equipmentDetail.relatedTitle}
            </h2>
            <Stagger className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <StaggerItem key={item.id}>
                  <EquipmentCard equipment={item} />
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </Reveal>
      )}
    </Container>
  );
}
