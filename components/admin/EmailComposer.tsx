"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RequestError, requestJson, useToast } from "@/components/admin/ui/feedback";
import { Button, Field, Section, describedBy, inputClass } from "@/components/admin/ui/ui";
import { useUnsavedChanges } from "@/components/admin/useUnsavedChanges";

export default function EmailComposer({ initialTo = "", initialName = "" }: { initialTo?: string; initialName?: string }) {
  const router = useRouter();
  const toast = useToast();
  const firstName = initialName.trim().split(/\s+/)[0] ?? "";
  const [to, setTo] = useState(initialTo);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState(firstName ? `Hi ${firstName},\n\n` : "");
  const [errors, setErrors] = useState<{ to?: string; subject?: string; message?: string; form?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dirty = Boolean(subject.trim() || message.trim().replace(/^Hi \S+,$/, ""));
  useUnsavedChanges(dirty && !isSubmitting);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim())) errs.to = "Enter a valid email address.";
    if (!subject.trim()) errs.subject = "Add a subject.";
    if (!message.trim()) errs.message = "Write a message.";
    setErrors(errs);
    const first = (["to", "subject", "message"] as const).find((k) => errs[k]);
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      await requestJson("/api/admin/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: to.trim(), subject: subject.trim(), message }),
      });
      toast({ tone: "success", title: "Email sent", description: to.trim() });
      setSubject("");
      setMessage("");
      setErrors({});
      router.refresh();
    } catch (err) {
      const fe = err instanceof RequestError ? err.fieldErrors : {};
      setErrors({
        to: fe.to?.[0],
        subject: fe.subject?.[0],
        message: fe.message?.[0],
        form: err instanceof Error ? `Not sent: ${err.message} Your message is still here.` : "Not sent.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      <Section>
        <div className="space-y-5">
          <Field id="to" label="To" required error={errors.to}>
            <input
              id="to"
              type="email"
              inputMode="email"
              autoComplete="off"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="client@example.com"
              className={inputClass}
              {...describedBy("to", { error: errors.to })}
            />
          </Field>
          <Field id="subject" label="Subject" required error={errors.subject}>
            <input id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={inputClass} {...describedBy("subject", { error: errors.subject })} />
          </Field>
          <Field id="message" label="Message" required error={errors.message} hint="Sent in the Edgeline Exports email template with your signature.">
            <textarea
              id="message"
              rows={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={`${inputClass} resize-y leading-relaxed`}
              {...describedBy("message", { error: errors.message, hint: true })}
            />
          </Field>
          {errors.form && (
            <p role="alert" className="font-body text-sm text-red-300">
              {errors.form}
            </p>
          )}
          <div className="flex justify-end">
            <Button type="submit" variant="primary" loading={isSubmitting} className="w-full sm:w-auto">
              {isSubmitting ? "Sending…" : "Send email"}
            </Button>
          </div>
        </div>
      </Section>
    </form>
  );
}
