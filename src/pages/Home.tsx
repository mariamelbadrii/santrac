import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowLeft, Gauge, MapPin, PackageCheck, ShieldCheck, UserCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useEquipmentList } from "@/hooks/useEquipmentList";
import { useSiteSettings } from "@/lib/settings/SiteSettingsContext";
import { EquipmentCard } from "@/components/EquipmentCard";
import { WhatsAppCta } from "@/components/site/WhatsAppCta";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { CinematicHero } from "@/components/home/CinematicHero";
import { ScrollRevealStatement } from "@/components/home/ScrollRevealStatement";
import { Reveal } from "@/components/motion/Reveal";
import { Stagger, StaggerItem } from "@/components/motion/Stagger";
import { TiltCard } from "@/components/motion/TiltCard";
import { trackEvent } from "@/lib/analytics";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";

const whySantracPoints = [
  { icon: ShieldCheck, en: "We select equipment for quality, not just availability.", ar: "نختار المعدات بناءً على الجودة وليس فقط التوفر." },
  { icon: PackageCheck, en: "Every machine is reviewed and inspected before it is listed.", ar: "تتم مراجعة كل معدة وفحصها قبل إدراجها." },
  { icon: UserCheck, en: "Our team helps you choose the right equipment for your operation.", ar: "يساعدك فريقنا في اختيار المعدة المناسبة لعملك." },
  { icon: Gauge, en: "Support continues after the sale.", ar: "الدعم مستمر بعد البيع." },
] as const;

const serviceThemes = [
  { en: "Equipment Sales", ar: "بيع المعدات" },
  { en: "Sourcing & Guidance", ar: "التوريد والمساعدة" },
  { en: "Inspection Before Sale", ar: "الفحص قبل البيع" },
  { en: "After-Sales Support", ar: "دعم ما بعد البيع" },
] as const;

const statementWords = {
  en: [
    { text: "Every" },
    { text: "machine" },
    { text: "is" },
    { text: "inspected,", emphasis: true },
    { text: "sourced" },
    { text: "with" },
    { text: "care," },
    { text: "and" },
    { text: "backed" },
    { text: "by" },
    { text: "a" },
    { text: "team" },
    { text: "you" },
    { text: "can" },
    { text: "trust.", emphasis: true },
  ],
  ar: [
    { text: "يتم" },
    { text: "فحص", emphasis: true },
    { text: "كل" },
    { text: "معدة،" },
    { text: "وتوريدها" },
    { text: "بعناية،" },
    { text: "ويقف" },
    { text: "خلفها" },
    { text: "فريق" },
    { text: "يمكنك" },
    { text: "الثقة", emphasis: true },
    { text: "به." },
  ],
} as const;

export default function Home() {
  const { t, locale, dir } = useI18n();
  const { equipment, loading } = useEquipmentList();
  const settings = useSiteSettings();
  const featured = equipment.filter((item) => item.featured).slice(0, 6);
  const categories = Array.from(new Set(equipment.map((item) => item.category))).slice(0, 6);
  const ArrowIcon = dir === "rtl" ? ArrowLeft : ArrowRight;
  const heroImage = featured[0]?.main_image ?? equipment.find((item) => item.main_image)?.main_image ?? null;
  const address = locale === "ar" ? settings.addressAr : settings.addressEn;
  const hours = locale === "ar" ? settings.hoursAr : settings.hoursEn;
  const directionsUrl = address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
    : null;

  useDocumentMeta({
    title: t.home.title,
    description: t.home.subtitle,
    canonicalPath: "/",
  });

  useEffect(() => {
    trackEvent("PageView", { page: "home" });
  }, []);

  return (
    <div>
      <CinematicHero heroImage={heroImage} />

      <ScrollRevealStatement words={[...statementWords[locale]]} />

      {/* Featured equipment */}
      {!loading && featured.length > 0 && (
        <section className="relative overflow-hidden py-16 sm:py-20">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-6 text-[8rem] font-display font-extrabold leading-none text-ink-50 sm:text-[10rem] -start-4"
          >
            01
          </span>
          <Container className="relative">
            <Reveal>
              <SectionHeader
                title={t.home.featured}
                action={
                  <Link
                    to="/equipment"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-900 hover:text-brand-500"
                  >
                    {t.home.viewAll}
                    <ArrowIcon aria-hidden="true" className="h-4 w-4" />
                  </Link>
                }
              />
            </Reveal>
            <Stagger className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((item) => (
                <StaggerItem key={item.id}>
                  <TiltCard className="h-full">
                    <EquipmentCard equipment={item} />
                  </TiltCard>
                </StaggerItem>
              ))}
            </Stagger>
          </Container>
        </section>
      )}

      {/* Categories */}
      {!loading && categories.length > 0 && (
        <section className="relative overflow-hidden border-t border-ink-100 py-16 sm:py-20">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-6 text-[8rem] font-display font-extrabold leading-none text-ink-50 sm:text-[10rem] -start-4"
          >
            02
          </span>
          <Container className="relative">
            <Reveal>
              <SectionHeader title={t.home.categories} />
            </Reveal>
            <Stagger className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {categories.map((category) => (
                <StaggerItem key={category}>
                  <Link
                    to={`/equipment?category=${encodeURIComponent(category)}`}
                    className="flex h-full items-center justify-center rounded border border-ink-100 bg-white px-4 py-6 text-center text-sm font-semibold text-ink-800 transition-colors duration-150 hover:border-ink-900"
                  >
                    {category}
                  </Link>
                </StaggerItem>
              ))}
            </Stagger>
          </Container>
        </section>
      )}

      {/* Why SANTRAC */}
      <section className="relative overflow-hidden border-t border-ink-100 bg-ink-25 py-16 sm:py-20">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 text-[8rem] font-display font-extrabold leading-none text-ink-100/60 sm:text-[10rem]"
        >
          03
        </span>
        <Container className="relative">
          <Reveal>
            <SectionHeader title={t.home.whySantrac} align="center" />
          </Reveal>
          <Stagger className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {whySantracPoints.map((point, i) => {
              const Icon = point.icon;
              return (
                <StaggerItem key={i} className="flex flex-col items-start gap-4 text-start">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white ring-1 ring-ink-100">
                    <Icon aria-hidden="true" className="h-5 w-5 text-brand-500" strokeWidth={1.75} />
                  </span>
                  <p className="text-sm leading-relaxed text-ink-600">{point[locale]}</p>
                </StaggerItem>
              );
            })}
          </Stagger>
        </Container>
      </section>

      {/* Services preview */}
      <section className="relative overflow-hidden border-t border-ink-100 py-16 sm:py-20">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 text-[8rem] font-display font-extrabold leading-none text-ink-50 sm:text-[10rem] -start-4"
        >
          04
        </span>
        <Container className="relative">
          <Reveal>
            <SectionHeader
              title={t.home.services}
              action={
                <Link
                  to="/services"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-900 hover:text-brand-500"
                >
                  {t.home.servicesCta}
                  <ArrowIcon aria-hidden="true" className="h-4 w-4" />
                </Link>
              }
            />
          </Reveal>
          <Stagger className="mt-8 grid gap-px overflow-hidden rounded-lg border border-ink-100 bg-ink-100 sm:grid-cols-2 lg:grid-cols-4">
            {serviceThemes.map((service) => (
              <StaggerItem key={service.en} className="bg-white p-6">
                <p className="text-[0.9375rem] font-semibold text-ink-900">{service[locale]}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </Container>
      </section>

      {/* About preview */}
      <section className="border-t border-ink-100 bg-ink-25 py-16 sm:py-20">
        <Container className="max-w-3xl text-center">
          <Reveal>
            <Eyebrow className="text-center">{t.home.aboutPreview}</Eyebrow>
            <p className="mt-4 text-display-sm font-semibold leading-snug text-ink-900">
              {locale === "ar"
                ? "شركة مصرية متخصصة في المعدات الثقيلة والصناعية المستعملة، تركز على الجودة والثقة."
                : "An Egyptian company specializing in used heavy and industrial equipment — built on quality and trust."}
            </p>
            <Link
              to="/about"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-900 hover:text-brand-500"
            >
              {t.home.aboutCta}
              <ArrowIcon aria-hidden="true" className="h-4 w-4" />
            </Link>
          </Reveal>
        </Container>
      </section>

      {/* Showroom */}
      {(address || settings.phone) && (
        <section className="border-t border-ink-100 py-16 sm:py-20">
          <Container className="grid gap-10 lg:grid-cols-[1fr_auto] lg:items-center">
            <Reveal>
              <Eyebrow>{t.home.showroomEyebrow}</Eyebrow>
              <p className="mt-2 text-display-sm font-semibold leading-snug text-ink-900">
                {t.home.showroomTitle}
              </p>
              {address && (
                <p className="mt-4 flex items-start gap-2.5 text-[0.9375rem] text-ink-600">
                  <MapPin aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" />
                  <span>
                    {address}
                    {hours && <span className="mt-1 block text-sm text-ink-400">{hours}</span>}
                  </span>
                </p>
              )}
            </Reveal>
            {directionsUrl && (
              <Reveal delay={0.1}>
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 items-center justify-center rounded border border-ink-200 px-7 text-sm font-semibold text-ink-900 transition-colors duration-150 hover:border-ink-900"
                >
                  {t.home.getDirections}
                </a>
              </Reveal>
            )}
          </Container>
        </section>
      )}

      {/* WhatsApp assistance band */}
      <section className="border-t border-ink-100 bg-ink-900 py-14">
        <Container className="flex flex-col items-center gap-5 text-center sm:flex-row sm:justify-between sm:text-start">
          <Reveal>
            <p className="text-lg font-semibold text-white">{t.home.assistanceTitle}</p>
            <p className="mt-1 text-sm text-ink-400">{t.home.assistanceBody}</p>
          </Reveal>
          <Reveal delay={0.1}>
            <WhatsAppCta className="shrink-0 border-white/20 text-white hover:border-white" />
          </Reveal>
        </Container>
      </section>
    </div>
  );
}
