import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Info } from "lucide-react";
import { leadSchema, type LeadInput } from "@/lib/catalog-schemas";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { captureUTM, trackEvent } from "@/lib/analytics";
import { useI18n } from "@/lib/i18n";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";

interface RequestQuoteFormProps {
  equipmentId?: string;
  prefillEquipmentNeed?: string;
  // A dedicated inspection request is the same lead form/table, not a
  // separate booking platform - this just shows a preferred-visit-date
  // field and a notice that the date still needs confirmation, and tags
  // the submitted lead accordingly so admins can see it's an inspection.
  inspectionIntent?: boolean;
}

export function RequestQuoteForm({ equipmentId, prefillEquipmentNeed, inspectionIntent }: RequestQuoteFormProps) {
  const { t } = useI18n();
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  // Stable for the life of this mounted form instance, so a double-click,
  // a slow network retry, or the browser resubmitting on back/forward all
  // reuse the same key — the server-side unique constraint (see migration
  // 0008) then makes a resend a safe no-op instead of a second lead. A
  // fresh key is only generated if the form actually remounts.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    getValues,
    setValue,
  } = useForm<LeadInput>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      equipment_need: prefillEquipmentNeed ?? "",
      equipment_id: equipmentId,
    },
  });

  // Tracks the last value *we* wrote into equipment_need, so a later sync
  // can tell "still exactly what we auto-filled" apart from "the customer
  // edited it" without touching any other field the customer has typed.
  const autoFilledRef = useRef<string | undefined>(prefillEquipmentNeed);

  // equipmentId/prefillEquipmentNeed can change after mount for several
  // reasons - a shared ?equipment=<slug> link resolving asynchronously,
  // the customer switching to a different machine, clearing the selection
  // entirely (the "x" button on the selected-equipment card), or simply
  // switching language (prefillEquipmentNeed is the localized title, so it
  // changes value on every locale switch even for the same equipment).
  // setValue (never reset) is used throughout so every other field the
  // customer has already typed - name, phone, location, etc. - is left
  // completely untouched no matter what equipment selection does.
  useEffect(() => {
    const currentEquipmentNeed = getValues("equipment_need");
    const customerCustomizedText =
      autoFilledRef.current !== undefined && currentEquipmentNeed !== autoFilledRef.current;

    // The hidden equipment_id always tracks the latest selection (or lack
    // of one) - this is what "switching machines must update the correct
    // equipment ID" requires, independent of whether the visible text was
    // customized.
    setValue("equipment_id", equipmentId);

    if (prefillEquipmentNeed) {
      if (!currentEquipmentNeed || !customerCustomizedText) {
        setValue("equipment_need", prefillEquipmentNeed);
        autoFilledRef.current = prefillEquipmentNeed;
      }
    } else if (!customerCustomizedText) {
      // The selection was cleared and the visible text is still exactly
      // what we auto-filled - clear it along with the id.
      setValue("equipment_need", "");
      autoFilledRef.current = undefined;
    }
  }, [equipmentId, prefillEquipmentNeed, getValues, setValue]);

  const onSubmit = async (values: LeadInput) => {
    if (values.website) return; // honeypot triggered, silently drop

    setStatus("submitting");
    const utm = captureUTM();

    if (!isSupabaseConfigured) {
      // No backend connected yet in this environment; keep the form usable
      // without crashing, and surface a clear error instead of a fake success.
      setStatus("error");
      return;
    }

    const { error } = await supabase
      .from("leads")
      .insert({
        full_name: values.full_name,
        phone: values.phone,
        equipment_need: values.equipment_need,
        location: values.location,
        company: values.company || null,
        email: values.email || null,
        brand_model_preference: values.brand_model_preference || null,
        additional_requirements: values.additional_requirements || null,
        equipment_id: values.equipment_id ?? null,
        source: typeof window !== "undefined" ? window.location.pathname : null,
        utm_source: utm.utm_source,
        utm_medium: utm.utm_medium,
        utm_campaign: utm.utm_campaign,
        utm_term: utm.utm_term,
        utm_content: utm.utm_content,
        // Sent through (not just checked client-side) so the database
        // trigger also catches a bot that posts directly to the API,
        // bypassing this form entirely.
        honeypot: values.website || null,
        idempotency_key: idempotencyKey,
        is_inspection_request: Boolean(inspectionIntent),
        preferred_visit_date: inspectionIntent ? values.preferred_visit_date || null : null,
      });

    // A resubmission with the same idempotency_key is normally caught and
    // silently no-opped by the leads_guard() trigger itself (see migration
    // 0010 - it has to be done there, not via .upsert()'s ON CONFLICT,
    // because the anon role can't see prior leads under RLS to resolve a
    // conflict at the client/PostgREST layer). The unique index is still a
    // last-resort backstop against a genuine race between two
    // near-simultaneous identical submissions, so a real 23505 (unique
    // violation) on this key is treated the same as success, not an error.
    const isBenignDuplicate = error?.code === "23505";

    if (error && !isBenignDuplicate) {
      setStatus("error");
      return;
    }

    trackEvent("Lead");
    setStatus("success");
    reset();
  };

  if (status === "success") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-5">
        <CheckCircle2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        <p className="text-sm text-emerald-800">{t.requestQuote.success}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
      {inspectionIntent && (
        <div className="flex items-start gap-2.5 rounded-lg border border-ink-200 bg-ink-25 p-4 text-sm text-ink-600">
          <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
          <p>{t.requestQuote.inspectionNotice}</p>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t.requestQuote.fullName} htmlFor="full_name" required error={errors.full_name?.message}>
          <Input id="full_name" autoComplete="name" {...register("full_name")} />
        </Field>

        <Field label={t.requestQuote.phone} htmlFor="phone" required error={errors.phone?.message}>
          <Input id="phone" type="tel" autoComplete="tel" inputMode="tel" {...register("phone")} />
        </Field>
      </div>

      <Field
        label={t.requestQuote.equipmentNeed}
        htmlFor="equipment_need"
        required
        error={errors.equipment_need?.message}
      >
        <Input id="equipment_need" {...register("equipment_need")} />
      </Field>

      <Field label={t.requestQuote.location} htmlFor="location" required error={errors.location?.message}>
        <Input id="location" {...register("location")} />
      </Field>

      {inspectionIntent && (
        <Field
          label={t.requestQuote.preferredVisitDate}
          htmlFor="preferred_visit_date"
          hint={t.requestQuote.preferredVisitDateHint}
          error={errors.preferred_visit_date?.message}
        >
          <Input id="preferred_visit_date" type="date" {...register("preferred_visit_date")} />
        </Field>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t.requestQuote.company} htmlFor="company">
          <Input id="company" autoComplete="organization" {...register("company")} />
        </Field>

        <Field label={t.requestQuote.email} htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...register("email")} />
        </Field>
      </div>

      <Field label={t.requestQuote.brandModelPreference} htmlFor="brand_model_preference">
        <Input id="brand_model_preference" {...register("brand_model_preference")} />
      </Field>

      <Field label={t.requestQuote.additionalRequirements} htmlFor="additional_requirements">
        <Textarea id="additional_requirements" rows={3} {...register("additional_requirements")} />
      </Field>

      {/* Honeypot: hidden from real users, bots tend to fill every field */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      {status === "error" && (
        <p className="text-sm font-medium text-brand-600" role="alert">
          {t.requestQuote.error}
        </p>
      )}

      <Button type="submit" size="lg" disabled={status === "submitting"} className="w-full sm:w-auto">
        {status === "submitting"
          ? t.requestQuote.submitting
          : inspectionIntent
            ? t.requestQuote.submitInspection
            : t.requestQuote.submit}
      </Button>
    </form>
  );
}
