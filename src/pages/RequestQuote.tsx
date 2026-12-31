import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ShieldCheck, Clock, MessageCircle, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useEquipmentBySlug } from "@/hooks/useEquipmentList";
import { useEquipmentTypes } from "@/hooks/useEquipmentTypes";
import {
  buildEquipmentWhatsAppMessage,
  equipmentReferenceLabel,
  equipmentTitle,
  localizeCategory,
} from "@/lib/display";
import { extractCapacity, formatCapacity } from "@/lib/equipment-specs";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { RequestQuoteForm } from "@/components/RequestQuoteForm";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Badge } from "@/components/ui/Badge";
import { Bdi } from "@/components/ui/Bdi";
import { WhatsAppCta } from "@/components/site/WhatsAppCta";
import { Reveal } from "@/components/motion/Reveal";

interface LocationState {
  equipmentId?: string;
  equipmentNeed?: string;
}

const reassurancePoints = [
  { icon: Clock, en: "Our team typically responds quickly.", ar: "يستجيب فريقنا عادةً بسرعة." },
  { icon: ShieldCheck, en: "No account or payment required to enquire.", ar: "لا حاجة لحساب أو دفع للاستفسار." },
] as const;

export default function RequestQuote() {
  const { t, locale } = useI18n();
  const routerLocation = useLocation();
  const [searchParams] = useSearchParams();
  const state = (routerLocation.state ?? {}) as LocationState;
  const inspectionIntent = searchParams.get("intent") === "inspection";

  useDocumentMeta({
    title: `${inspectionIntent ? t.requestQuote.inspectionTitle : t.requestQuote.title} | SANTRAC`,
    description: inspectionIntent ? t.requestQuote.inspectionSubtitle : t.requestQuote.subtitle,
    canonicalPath: "/request-quote",
  });

  // The ?equipment=<slug> param is what makes a quote link shareable and
  // survivable on refresh/new tab — router `state` (used when navigating
  // in-app from the detail page) is kept as a fallback for compatibility,
  // but it doesn't persist across a reload since it isn't part of the URL.
  const slug = searchParams.get("equipment");
  const { equipment, loading } = useEquipmentBySlug(slug ?? undefined);
  const { types: categoryTypes } = useEquipmentTypes();

  const resolvedCategory = equipment ? localizeCategory(equipment.category, categoryTypes, locale) : "";
  const resolvedCapacity = equipment ? extractCapacity(equipment.specifications) : null;
  const resolvedCapacityLabel =
    resolvedCapacity?.valueKg !== undefined ? formatCapacity(resolvedCapacity, locale) : undefined;
  const resolvedTitle = equipment ? equipmentTitle(equipment, resolvedCategory, resolvedCapacityLabel) : undefined;
  const referenceLabel = equipment ? equipmentReferenceLabel(equipment, locale) : null;

  const equipmentId = equipment?.id ?? state.equipmentId;
  const prefillEquipmentNeed = resolvedTitle ?? state.equipmentNeed;
  const whatsappMessage = equipment
    ? buildEquipmentWhatsAppMessage(equipment, resolvedCategory, locale, resolvedCapacityLabel)
    : undefined;

  return (
    <div className="border-t border-ink-100">
      <Container className="grid gap-12 py-12 sm:py-16 lg:grid-cols-[1fr_360px] lg:gap-16">
        <div className="max-w-xl">
          <Reveal>
            <Eyebrow>{t.nav.getInTouch}</Eyebrow>
            <h1 className="mt-2 text-display-sm font-bold text-ink-900">
              {inspectionIntent ? t.requestQuote.inspectionTitle : t.requestQuote.title}
            </h1>
            <p className="mt-2 text-[0.9375rem] text-ink-500">
              {inspectionIntent ? t.requestQuote.inspectionSubtitle : t.requestQuote.subtitle}
            </p>
          </Reveal>

          {slug && !loading && (
            <Reveal delay={0.04} className="mt-6">
              {equipment ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-ink-200 bg-ink-25 p-4">
                  <div className="flex items-center gap-3">
                    {equipment.main_image && (
                      <img
                        src={equipment.main_image}
                        alt={resolvedTitle}
                        className="h-12 w-16 shrink-0 rounded object-cover"
                      />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-ink-900">
                        <Bdi dir="ltr">{resolvedTitle}</Bdi>
                      </p>
                      {referenceLabel && (
                        <p className="text-xs text-ink-500">
                          <Bdi dir="ltr">{referenceLabel}</Bdi>
                        </p>
                      )}
                      {equipment.availability === "sold" && (
                        <Badge tone="warning" className="mt-1">
                          {t.enums.availability.sold}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <Link
                    to={inspectionIntent ? "/request-quote?intent=inspection" : "/request-quote"}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-400 hover:bg-ink-100 hover:text-ink-700"
                    aria-label={t.requestQuote.changeEquipment}
                    title={t.requestQuote.changeEquipment}
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <p className="rounded-lg border border-ink-200 bg-ink-25 p-4 text-sm text-ink-500">
                  {t.equipment.notFound}
                </p>
              )}
            </Reveal>
          )}

          <Reveal delay={0.08} className="mt-8">
            <RequestQuoteForm
              equipmentId={equipmentId}
              prefillEquipmentNeed={prefillEquipmentNeed}
              inspectionIntent={inspectionIntent}
            />
          </Reveal>
        </div>

        <Reveal delay={0.15} as="aside" className="flex flex-col gap-6">
          <div className="rounded-lg border border-ink-100 bg-ink-25 p-6">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink-900">
              <MessageCircle aria-hidden="true" className="h-4 w-4 text-brand-500" />
              {t.requestQuote.whatsappPrompt}
            </p>
            <div className="mt-4">
              <WhatsAppCta className="w-full" message={whatsappMessage} />
            </div>
          </div>

          <ul className="flex flex-col gap-4">
            {reassurancePoints.map((point, i) => {
              const Icon = point.icon;
              return (
                <li key={i} className="flex items-start gap-3 text-sm text-ink-600">
                  <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                  {point[locale]}
                </li>
              );
            })}
          </ul>
        </Reveal>
      </Container>
    </div>
  );
}
