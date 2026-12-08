"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RequestError, requestJson, useToast } from "@/components/admin/ui/feedback";
import { Button, Field, LinkButton, Section, checkboxClass, describedBy, inputClass } from "@/components/admin/ui/ui";
import { useUnsavedChanges } from "@/components/admin/useUnsavedChanges";
import type { AdminTestimonial } from "@/types/testimonial";

export default function TestimonialForm({ testimonial }: { testimonial?: AdminTestimonial }) {
  const router = useRouter();
  const toast = useToast();
  const isEditing = Boolean(testimonial);
  const initial = {
    name: testimonial?.name ?? "",
    quote: testimonial?.quote ?? "",
    location: testimonial?.location ?? "",
    featured: testimonial?.featured ?? true,
  };
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<{ name?: string; quote?: string; form?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  useUnsavedChanges(dirty && !isSubmitting);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!values.name.trim()) errs.name = "Add the client's name.";
    if (!values.quote.trim()) errs.quote = "Add what they said.";
    setErrors(errs);
    if (errs.name || errs.quote) {
      document.getElementById(errs.name ? "name" : "quote")?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      await requestJson(isEditing ? `/api/admin/testimonials/${testimonial!.id}` : "/api/admin/testimonials", {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name.trim(),
          quote: values.quote.trim(),
          location: values.location.trim() || null,
          featured: values.featured,
        }),
      });
      toast({ tone: "success", title: isEditing ? "Testimonial saved" : "Testimonial added" });
      router.push("/admin/testimonials");
      router.refresh();
    } catch (err) {
      const fe = err instanceof RequestError ? err.fieldErrors : {};
      setErrors({ name: fe.name?.[0], quote: fe.quote?.[0], form: err instanceof Error ? err.message : "Something went wrong." });
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-2xl">
      <Section>
        <div className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="name" label="Client name" required error={errors.name}>
              <input
                id="name"
                autoComplete="off"
                value={values.name}
                onChange={(e) => setValues({ ...values, name: e.target.value })}
                placeholder="Alex P."
                className={inputClass}
                {...describedBy("name", { error: errors.name })}
              />
            </Field>
            <Field id="location" label="Location" optional>
              <input
                id="location"
                value={values.location}
                onChange={(e) => setValues({ ...values, location: e.target.value })}
                placeholder="Halifax, NS"
                className={inputClass}
              />
            </Field>
          </div>
          <Field id="quote" label="Quote" required error={errors.quote}>
            <textarea
              id="quote"
              rows={5}
              value={values.quote}
              onChange={(e) => setValues({ ...values, quote: e.target.value })}
              className={`${inputClass} resize-y`}
              {...describedBy("quote", { error: errors.quote })}
            />
          </Field>
          <label className="flex min-h-[32px] cursor-pointer items-center gap-3 font-body text-sm text-white/85">
            <input type="checkbox" checked={values.featured} onChange={(e) => setValues({ ...values, featured: e.target.checked })} className={checkboxClass} />
            Show on the homepage and About page
          </label>
        </div>
      </Section>

      {errors.form && (
        <p role="alert" className="mt-4 font-body text-sm text-red-300">
          {errors.form}
        </p>
      )}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <LinkButton href="/admin/testimonials" variant="ghost">
          Cancel
        </LinkButton>
        <Button type="submit" variant="primary" loading={isSubmitting} disabled={isEditing && !dirty}>
          {isEditing ? "Save changes" : "Add testimonial"}
        </Button>
      </div>
    </form>
  );
}
