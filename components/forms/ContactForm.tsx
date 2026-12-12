"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { contactSchema, SUBJECT_OPTIONS, type ContactInput } from "@/lib/validations/contact";
import FormField from "@/components/forms/FormField";
import FormTextarea from "@/components/forms/FormTextarea";
import FormSelect from "@/components/forms/FormSelect";
import SuccessState from "@/components/forms/SuccessState";
import { SubmitRow } from "@/components/forms/FormParts";
import { useInquirySubmit } from "@/components/forms/useInquirySubmit";
import { getDictionary, type Locale } from "@/lib/i18n/dictionary";

export default function ContactForm({ locale, defaultSubject }: { locale: Locale; defaultSubject?: ContactInput["subject"] }) {
  const t = getDictionary(locale);
  const subjectOptions = SUBJECT_OPTIONS.map((o) => ({ ...o, label: t.subjectOptions[o.value] }));
  const { reference, error, submit, markStarted } = useInquirySubmit({
    endpoint: "/api/contact",
    form: "contact",
    fallbackError: t.forms.somethingWentWrong,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    mode: "onTouched",
    defaultValues: { subject: defaultSubject ?? "general" },
  });

  if (reference) {
    return <SuccessState reference={reference} message={t.forms.contactSuccessMessage} locale={locale} />;
  }

  return (
    <form
      onSubmit={handleSubmit((data) => submit(data, { category: data.subject }))}
      onFocusCapture={markStarted}
      noValidate
      className="space-y-8"
    >
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" {...register("hpField")} className="hidden" />

      <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
        <FormField label={t.forms.fullName} autoComplete="name" registration={register("name")} error={errors.name?.message} />
        <FormField label={t.forms.email} type="email" autoComplete="email" inputMode="email" registration={register("email")} error={errors.email?.message} />
        <FormField
          label={t.forms.phone}
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          optional={t.forms.optional}
          registration={register("phone")}
          error={errors.phone?.message}
        />
        <FormSelect label={t.forms.subject} options={subjectOptions} registration={register("subject")} error={errors.subject?.message} />
      </div>

      <FormTextarea label={t.forms.message} rows={5} registration={register("message")} error={errors.message?.message} />

      <SubmitRow error={error} busy={isSubmitting} label={t.forms.sendMessage} busyLabel={t.forms.sending} />
    </form>
  );
}
