"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { sourcingRequestSchema, BUDGET_OPTIONS, type SourcingRequestInput } from "@/lib/validations/sourcing";
import FormField from "@/components/forms/FormField";
import FormTextarea from "@/components/forms/FormTextarea";
import FormSelect from "@/components/forms/FormSelect";
import SuccessState from "@/components/forms/SuccessState";
import { FormSection, SubmitRow } from "@/components/forms/FormParts";
import { useInquirySubmit } from "@/components/forms/useInquirySubmit";
import { getDictionary, type Locale } from "@/lib/i18n/dictionary";

export default function SourceACarForm({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const budgetOptions = BUDGET_OPTIONS.map((o) => ({ ...o, label: t.budgetOptions[o.value] }));
  const { reference, error, submit, markStarted } = useInquirySubmit({
    endpoint: "/api/sourcing-request",
    form: "sourcing",
    fallbackError: t.forms.somethingWentWrong,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SourcingRequestInput>({
    resolver: zodResolver(sourcingRequestSchema),
    mode: "onTouched",
  });

  if (reference) {
    return <SuccessState reference={reference} message={t.forms.sourceSuccessMessage} locale={locale} />;
  }

  const opt = t.forms.optional;

  return (
    <form onSubmit={handleSubmit((data) => submit(data))} onFocusCapture={markStarted} noValidate className="space-y-14">
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" {...register("hpField")} className="hidden" />

      <FormSection level={2} title={t.forms.yourDetails}>
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          <FormField label={t.forms.fullName} autoComplete="name" registration={register("name")} error={errors.name?.message} />
          <FormField label={t.forms.email} type="email" autoComplete="email" inputMode="email" registration={register("email")} error={errors.email?.message} />
          <FormField label={t.forms.phone} optional={opt} type="tel" autoComplete="tel" inputMode="tel" registration={register("phone")} error={errors.phone?.message} />
          <FormField label={t.forms.location} optional={opt} autoComplete="address-level2" registration={register("location")} error={errors.location?.message} />
        </div>
      </FormSection>

      <FormSection level={2} title={t.forms.vehicleDetails}>
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          <FormField label={t.forms.make} registration={register("make")} error={errors.make?.message} />
          <FormField label={t.forms.model} optional={opt} registration={register("model")} error={errors.model?.message} />
          <FormField label={t.forms.yearRange} optional={opt} placeholder={t.forms.yearRangePlaceholder} registration={register("yearRange")} error={errors.yearRange?.message} />
          <FormSelect label={t.forms.budget} optional={opt} options={budgetOptions} registration={register("budget")} error={errors.budget?.message} />
          <FormField label={t.forms.color} optional={opt} registration={register("color")} error={errors.color?.message} />
          <FormField label={t.forms.mileage} optional={opt} placeholder={t.forms.mileagePlaceholderSource} registration={register("mileage")} error={errors.mileage?.message} />
        </div>
        <div className="mt-8">
          <FormTextarea
            label={t.forms.mustHaveOptions}
            optional={opt}
            placeholder={t.forms.mustHaveOptionsPlaceholder}
            registration={register("options")}
            error={errors.options?.message}
          />
        </div>
        <div className="mt-8">
          <FormTextarea label={t.forms.additionalNotes} optional={opt} registration={register("notes")} error={errors.notes?.message} />
        </div>
      </FormSection>

      <SubmitRow error={error} busy={isSubmitting} label={t.forms.submitRequest} busyLabel={t.forms.submitting} />
    </form>
  );
}
