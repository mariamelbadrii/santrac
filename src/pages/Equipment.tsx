import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SlidersHorizontal, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useEquipmentList } from "@/hooks/useEquipmentList";
import { useEquipmentTypes } from "@/hooks/useEquipmentTypes";
import { localizeCategory, localizeLocation } from "@/lib/display";
import { extractCapacity, extractLiftHeight, extractPowerType } from "@/lib/equipment-specs";
import { EquipmentCard } from "@/components/EquipmentCard";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { trackEvent } from "@/lib/analytics";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/Reveal";
import { Stagger, StaggerItem } from "@/components/motion/Stagger";
import { TiltCard } from "@/components/motion/TiltCard";

type SortKey = "newest" | "featured";

// Common capacity/lift-height thresholds offered as filter options — only
// the ones at or below the highest value actually present in the current
// inventory are shown, so the filter never offers a dead-end choice.
const CAPACITY_THRESHOLDS_T = [1, 1.5, 2, 2.5, 3, 4, 5, 7, 10, 15, 20];
const LIFT_HEIGHT_THRESHOLDS_M = [2, 3, 4, 5, 6, 7, 8, 10, 12, 15];

// A bare number (optionally with a t/m unit) in the search box should match
// against capacity/lift height, not just be ignored as an unmatched brand
// substring — this is what lets "4.5" or "4.5t" find a 4.5-tonne machine
// even if "4.5" never appears in its brand/model text.
function parseNumericSearch(query: string): { capacityT?: number; liftHeightM?: number; bare?: number } | null {
  const trimmed = query.trim().toLowerCase().replace(/,/g, "");
  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*(t|ton|tons|tonne|tonnes|m|meter|meters|metre|metres)?$/);
  if (!match) return null;
  const num = parseFloat(match[1]);
  if (!Number.isFinite(num)) return null;
  const unit = match[2];
  if (unit?.startsWith("t")) return { capacityT: num };
  if (unit?.startsWith("m")) return { liftHeightM: num };
  return { bare: num };
}

export default function Equipment() {
  const { t, locale, dir } = useI18n();
  const { equipment, loading, error, refetch } = useEquipmentList();
  const { types: categoryTypes } = useEquipmentTypes();
  const [searchParams, setSearchParams] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const search = searchParams.get("q") ?? "";
  const category = searchParams.get("category") ?? "";
  const brand = searchParams.get("brand") ?? "";
  const condition = searchParams.get("condition") ?? "";
  const location = searchParams.get("location") ?? "";
  const availability = searchParams.get("availability") ?? "";
  const year = searchParams.get("year") ?? "";
  const powerType = searchParams.get("power") ?? "";
  const minCapacity = searchParams.get("minCap") ?? "";
  const minLiftHeight = searchParams.get("minLift") ?? "";
  const sort = (searchParams.get("sort") as SortKey) || "newest";

  // Every setter replaces just its own key, so filters compose, survive
  // refresh/back, and stay in the URL when switching language (the
  // language toggle doesn't touch search params).
  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: false });
  };

  useDocumentMeta({
    title: `${t.equipment.title} | SANTRAC`,
    description: t.equipment.subtitle,
    canonicalPath: "/equipment",
  });

  useEffect(() => {
    trackEvent("PageView", { page: "equipment" });
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const categories = useMemo(
    () => Array.from(new Set(equipment.map((e) => e.category))).sort(),
    [equipment],
  );
  const brands = useMemo(() => Array.from(new Set(equipment.map((e) => e.brand))).sort(), [equipment]);
  const locations = useMemo(
    () => Array.from(new Set(equipment.map((e) => e.location).filter((v): v is string => Boolean(v)))).sort(),
    [equipment],
  );
  const years = useMemo(
    () =>
      Array.from(new Set(equipment.map((e) => e.year).filter((v): v is number => Boolean(v)))).sort(
        (a, b) => b - a,
      ),
    [equipment],
  );
  const powerTypes = useMemo(
    () =>
      Array.from(
        new Set(equipment.map((e) => extractPowerType(e.specifications)).filter((v): v is string => Boolean(v))),
      ).sort(),
    [equipment],
  );
  const maxCapacityT = useMemo(
    () => Math.max(0, ...equipment.map((e) => (extractCapacity(e.specifications)?.valueKg ?? 0) / 1000)),
    [equipment],
  );
  const maxLiftHeightM = useMemo(
    () => Math.max(0, ...equipment.map((e) => (extractLiftHeight(e.specifications)?.valueMm ?? 0) / 1000)),
    [equipment],
  );
  const capacityOptions = CAPACITY_THRESHOLDS_T.filter((v) => v <= maxCapacityT);
  const liftHeightOptions = LIFT_HEIGHT_THRESHOLDS_M.filter((v) => v <= maxLiftHeightM);

  const filtered = useMemo(() => {
    const numericSearch = search ? parseNumericSearch(search) : null;
    const q = search.trim().toLowerCase();
    const minCapKg = minCapacity ? parseFloat(minCapacity) * 1000 : null;
    const minLiftMm = minLiftHeight ? parseFloat(minLiftHeight) * 1000 : null;

    const list = equipment.filter((item) => {
      let matchesSearch = !q;
      if (!matchesSearch) {
        matchesSearch = item.brand.toLowerCase().includes(q) || item.model.toLowerCase().includes(q);
        if (!matchesSearch && numericSearch) {
          const itemCapacityT = (extractCapacity(item.specifications)?.valueKg ?? null) ?? null;
          const itemLiftM = (extractLiftHeight(item.specifications)?.valueMm ?? null) ?? null;
          if (numericSearch.capacityT !== undefined && itemCapacityT !== null) {
            matchesSearch = Math.abs(itemCapacityT / 1000 - numericSearch.capacityT) < 0.3;
          } else if (numericSearch.liftHeightM !== undefined && itemLiftM !== null) {
            matchesSearch = Math.abs(itemLiftM / 1000 - numericSearch.liftHeightM) < 0.3;
          } else if (numericSearch.bare !== undefined) {
            const matchesCap = itemCapacityT !== null && Math.abs(itemCapacityT / 1000 - numericSearch.bare) < 0.3;
            const matchesLift = itemLiftM !== null && Math.abs(itemLiftM / 1000 - numericSearch.bare) < 0.3;
            matchesSearch = matchesCap || matchesLift;
          }
        }
      }

      const matchesCategory = !category || item.category === category;
      const matchesBrand = !brand || item.brand === brand;
      const matchesCondition = !condition || item.condition === condition;
      const matchesLocation = !location || item.location === location;
      const matchesAvailability = !availability || item.availability === availability;
      const matchesYear = !year || String(item.year) === year;
      const matchesPower = !powerType || extractPowerType(item.specifications) === powerType;

      // Unknown capacity/lift height never matches a numeric minimum — it's
      // excluded as "unknown", not treated as failing to meet it (which
      // would read as a false claim about the machine).
      const itemCapacityKg = extractCapacity(item.specifications)?.valueKg;
      const matchesMinCapacity = minCapKg === null || (itemCapacityKg !== undefined && itemCapacityKg >= minCapKg);
      const itemLiftMm = extractLiftHeight(item.specifications)?.valueMm;
      const matchesMinLift = minLiftMm === null || (itemLiftMm !== undefined && itemLiftMm >= minLiftMm);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesBrand &&
        matchesCondition &&
        matchesLocation &&
        matchesAvailability &&
        matchesYear &&
        matchesPower &&
        matchesMinCapacity &&
        matchesMinLift
      );
    });

    return [...list].sort((a, b) => {
      if (sort === "featured") {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [
    equipment,
    search,
    category,
    brand,
    condition,
    location,
    availability,
    year,
    powerType,
    minCapacity,
    minLiftHeight,
    sort,
  ]);

  const activeFilters: { key: string; label: string }[] = [
    search && { key: "q", label: `"${search}"` },
    category && { key: "category", label: localizeCategory(category, categoryTypes, locale) },
    brand && { key: "brand", label: brand },
    condition && { key: "condition", label: t.enums.condition[condition as keyof typeof t.enums.condition] },
    location && { key: "location", label: localizeLocation(location, locale) ?? location },
    availability &&
      { key: "availability", label: t.enums.availability[availability as keyof typeof t.enums.availability] },
    year && { key: "year", label: year },
    powerType && { key: "power", label: powerType },
    minCapacity && { key: "minCap", label: `${minCapacity}t+` },
    minLiftHeight && { key: "minLift", label: `${minLiftHeight}m+` },
  ].filter((v): v is { key: string; label: string } => Boolean(v));

  const hasActiveFilters = activeFilters.length > 0;

  const clearFilters = () => setSearchParams(new URLSearchParams(), { replace: false });

  const filterFields = (
    <div className="flex flex-col gap-5">
      <div>
        <label htmlFor="equipment-search" className="mb-1.5 block text-sm font-medium text-ink-800">
          {t.equipment.searchPlaceholder}
        </label>
        <Input
          id="equipment-search"
          placeholder={t.equipment.searchPlaceholder}
          value={search}
          onChange={(e) => setParam("q", e.target.value)}
        />
      </div>
      <div>
        <label htmlFor="equipment-category" className="mb-1.5 block text-sm font-medium text-ink-800">
          {t.equipment.category}
        </label>
        <Select id="equipment-category" value={category} onChange={(e) => setParam("category", e.target.value)}>
          <option value="">{t.equipment.all}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {localizeCategory(c, categoryTypes, locale)}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor="equipment-brand" className="mb-1.5 block text-sm font-medium text-ink-800">
          {t.equipment.brand}
        </label>
        <Select id="equipment-brand" value={brand} onChange={(e) => setParam("brand", e.target.value)}>
          <option value="">{t.equipment.all}</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor="equipment-condition" className="mb-1.5 block text-sm font-medium text-ink-800">
          {t.equipment.condition}
        </label>
        <Select id="equipment-condition" value={condition} onChange={(e) => setParam("condition", e.target.value)}>
          <option value="">{t.equipment.all}</option>
          <option value="new">{t.enums.condition.new}</option>
          <option value="used">{t.enums.condition.used}</option>
          <option value="refurbished">{t.enums.condition.refurbished}</option>
        </Select>
      </div>
      {locations.length > 0 && (
        <div>
          <label htmlFor="equipment-location" className="mb-1.5 block text-sm font-medium text-ink-800">
            {t.equipment.location}
          </label>
          <Select id="equipment-location" value={location} onChange={(e) => setParam("location", e.target.value)}>
            <option value="">{t.equipment.all}</option>
            {locations.map((l) => (
              <option key={l} value={l}>
                {localizeLocation(l, locale)}
              </option>
            ))}
          </Select>
        </div>
      )}
      <div>
        <label htmlFor="equipment-availability" className="mb-1.5 block text-sm font-medium text-ink-800">
          {t.equipment.availability}
        </label>
        <Select
          id="equipment-availability"
          value={availability}
          onChange={(e) => setParam("availability", e.target.value)}
        >
          <option value="">{t.equipment.all}</option>
          <option value="in_stock">{t.enums.availability.in_stock}</option>
          <option value="incoming">{t.enums.availability.incoming}</option>
          <option value="sold">{t.enums.availability.sold}</option>
        </Select>
      </div>
      {years.length > 0 && (
        <div>
          <label htmlFor="equipment-year" className="mb-1.5 block text-sm font-medium text-ink-800">
            {t.equipment.year}
          </label>
          <Select id="equipment-year" value={year} onChange={(e) => setParam("year", e.target.value)}>
            <option value="">{t.equipment.all}</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        </div>
      )}
      {powerTypes.length > 0 && (
        <div>
          <label htmlFor="equipment-power" className="mb-1.5 block text-sm font-medium text-ink-800">
            {t.equipment.powerType}
          </label>
          <Select id="equipment-power" value={powerType} onChange={(e) => setParam("power", e.target.value)}>
            <option value="">{t.equipment.all}</option>
            {powerTypes.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </div>
      )}
      {capacityOptions.length > 0 && (
        <div>
          <label htmlFor="equipment-min-capacity" className="mb-1.5 block text-sm font-medium text-ink-800">
            {t.equipment.minCapacity}
          </label>
          <Select
            id="equipment-min-capacity"
            value={minCapacity}
            onChange={(e) => setParam("minCap", e.target.value)}
          >
            <option value="">{t.equipment.all}</option>
            {capacityOptions.map((v) => (
              <option key={v} value={v}>
                {v} t+
              </option>
            ))}
          </Select>
        </div>
      )}
      {liftHeightOptions.length > 0 && (
        <div>
          <label htmlFor="equipment-min-lift" className="mb-1.5 block text-sm font-medium text-ink-800">
            {t.equipment.minLiftHeight}
          </label>
          <Select
            id="equipment-min-lift"
            value={minLiftHeight}
            onChange={(e) => setParam("minLift", e.target.value)}
          >
            <option value="">{t.equipment.all}</option>
            {liftHeightOptions.map((v) => (
              <option key={v} value={v}>
                {v} m+
              </option>
            ))}
          </Select>
        </div>
      )}
      {hasActiveFilters && (
        <button
          onClick={clearFilters}
          className="self-start text-sm font-semibold text-brand-600 hover:text-brand-700"
        >
          {t.equipment.clearFilters}
        </button>
      )}
    </div>
  );

  return (
    <div>
      <div className="border-b border-ink-100 bg-ink-25">
        <Container className="py-10 sm:py-12">
          <Reveal>
            <Eyebrow>{t.equipment.eyebrow}</Eyebrow>
            <h1 className="mt-2 text-display-sm font-bold text-ink-900">{t.equipment.title}</h1>
            <p className="mt-2 max-w-xl text-[0.9375rem] text-ink-500">{t.equipment.subtitle}</p>
          </Reveal>
        </Container>
      </div>

      <Container className="grid gap-10 py-10 lg:grid-cols-[260px_1fr] lg:py-12">
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <h2
              className={cn(
                "mb-5 text-xs font-semibold text-ink-500",
                dir === "ltr" ? "uppercase tracking-widest2" : "tracking-normal",
              )}
            >
              {t.equipment.filters}
            </h2>
            {filterFields}
          </div>
        </aside>

        <div>
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-ink-500">
              {loading ? "…" : `${filtered.length} ${t.equipment.resultsCount}`}
            </p>
            <div className="flex items-center gap-3">
              <Select
                aria-label={t.equipment.sortBy}
                value={sort}
                onChange={(e) => setParam("sort", e.target.value)}
                className="w-auto min-w-[9.5rem]"
              >
                <option value="newest">{t.equipment.sortNewest}</option>
                <option value="featured">{t.equipment.sortFeatured}</option>
              </Select>
              <Button
                variant="outline"
                size="sm"
                className="lg:hidden"
                onClick={() => setDrawerOpen(true)}
              >
                <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
                {t.equipment.filters}
              </Button>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="mb-6 flex flex-wrap items-center gap-2">
              {activeFilters.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setParam(f.key, "")}
                  className="inline-flex items-center gap-1 rounded-full bg-ink-50 px-3 py-1 text-xs font-medium text-ink-700 hover:bg-ink-100"
                >
                  {f.label}
                  <X aria-hidden="true" className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-[4/3] animate-pulse rounded-lg bg-ink-50" />
              ))}
            </div>
          ) : error ? (
            <div className="py-16 text-center">
              <p className="text-sm text-brand-600">{t.equipment.loadError}</p>
              <Button type="button" variant="outline" size="sm" className="mt-4" onClick={refetch}>
                {t.equipment.retry}
              </Button>
            </div>
          ) : equipment.length === 0 ? (
            <p className="py-16 text-center text-sm text-ink-500">{t.equipment.noInventory}</p>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm text-ink-500">{t.equipment.noResults}</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-4">
                <button
                  onClick={clearFilters}
                  className="text-sm font-semibold text-brand-600 hover:text-brand-700"
                >
                  {t.equipment.clearFilters}
                </button>
                <Link
                  to="/request-quote"
                  state={{ equipmentNeed: search || [category, brand, condition].filter(Boolean).join(" · ") }}
                  className="text-sm font-semibold text-brand-600 hover:text-brand-700"
                >
                  {t.equipment.tellUsWhatYouNeed}
                </Link>
              </div>
            </div>
          ) : (
            <>
              <p className="mb-4 text-xs text-ink-400">{t.equipment.candidatesNotice}</p>
              <Stagger className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.map((item) => (
                  <StaggerItem key={item.id}>
                    <TiltCard className="h-full">
                      <EquipmentCard equipment={item} />
                    </TiltCard>
                  </StaggerItem>
                ))}
              </Stagger>
            </>
          )}
        </div>
      </Container>

      {/* Mobile filter drawer */}
      <div
        className={cn(
          "fixed inset-0 z-50 lg:hidden",
          drawerOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        aria-hidden={!drawerOpen}
      >
        <div
          className={cn(
            "absolute inset-0 bg-ink-900/40 transition-opacity duration-200",
            drawerOpen ? "opacity-100" : "opacity-0",
          )}
          onClick={() => setDrawerOpen(false)}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.equipment.filters}
          className={cn(
            "absolute inset-y-0 end-0 flex w-full max-w-sm flex-col bg-white shadow-panel transition-transform duration-200 ease-swift",
            drawerOpen ? "translate-x-0" : "translate-x-full rtl:-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
            <h2
              className={cn(
                "text-sm font-semibold text-ink-500",
                dir === "ltr" ? "uppercase tracking-widest2" : "tracking-normal",
              )}
            >
              {t.equipment.filters}
            </h2>
            <button
              onClick={() => setDrawerOpen(false)}
              aria-label={t.equipment.closeFilters}
              className="flex h-10 w-10 items-center justify-center text-ink-900"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5">{filterFields}</div>
          <div className="border-t border-ink-100 px-5 py-4">
            <Button className="w-full" onClick={() => setDrawerOpen(false)}>
              {t.equipment.showResults} ({filtered.length})
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
