"use client";

import { useId, useRef, useState } from "react";
import { formatPrice } from "@/lib/format";
import { getDictionary, type Locale } from "@/lib/i18n/dictionary";

const STORAGE_KEY = "edgeline-inquirer";

interface RequestVehicle {
  slug: string;
  year: number;
  make: string;
  model: string;
  price: number;
}

type Kind = "inquiry" | "report";

const ENDPOINT: Record<Kind, string> = {
  inquiry: "/api/inquiries",
  report: "/api/report-requests",
};

const inputClass =
  "mt-2 w-full border border-theme-border bg-card px-4 py-3 font-body text-base text-card-foreground placeholder:text-card-foreground/40 focus:border-edgeline-red focus:outline-none focus-visible:ring-2 focus-visible:ring-edgeline-red/30";
const labelClass = "block font-condensed text-xs uppercase tracking-wider text-card-foreground/70";

/**
 * "Inquire now" and "Request report" share this dialog. It is a native
 * <dialog> opened with showModal(), so the browser provides the focus trap,
 * Escape to close, the inert page behind it and focus return to the trigger.
 * The panel is capped to the dynamic viewport height and scrolls internally,
 * so every field and the submit button stay reachable on short phones and
 * with the on-screen keyboard open.
 */
export default function VehicleRequestDialog({
  kind,
  vehicle,
  locale,
}: {
  kind: Kind;
  vehicle: RequestVehicle;
  locale: Locale;
}) {
  const t = getDictionary(locale);
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [hpField, setHpField] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);

  const copy =
    kind === "inquiry"
      ? { trigger: t.modal.inquireNow, title: t.modal.confirmInquiry, sent: t.modal.inquirySent }
      : { trigger: t.modal.requestReport, title: t.modal.confirmReportRequest, sent: t.modal.reportSent };

  const open = () => {
    // There are no customer accounts, so details from a previous request
    // are remembered on this device to save retyping.
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { name?: string; email?: string; phone?: string };
        if (parsed.name && !name) setName(parsed.name);
        if (parsed.email && !email) setEmail(parsed.email);
        if (parsed.phone && !phone) setPhone(parsed.phone);
      }
    } catch {
      // Storage unavailable (private browsing, blocked) — skip the prefill.
    }
    dialogRef.current?.showModal();
    // Focus the panel rather than the first field: the keyboard would cover
    // the vehicle summary on phones before the visitor has read it.
    panelRef.current?.focus();
  };

  const close = () => dialogRef.current?.close();

  // Fires for the close button, Escape and backdrop clicks alike.
  const onClosed = () => {
    setError(null);
    setReference(null);
    setNotes("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch(ENDPOINT[kind], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          ...(kind === "inquiry" ? { notes } : {}),
          vehicleSlug: vehicle.slug,
          hpField,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: unknown; reference?: string };
      if (!res.ok) {
        throw new Error(typeof json.error === "string" ? json.error : t.modal.somethingWentWrong);
      }

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, email, phone }));
      } catch {
        // Not critical.
      }

      setReference(json.reference ?? "EDG-000000");
      requestAnimationFrame(() => successRef.current?.focus());
    } catch (err) {
      setError(
        err instanceof TypeError
          ? t.modal.somethingWentWrong // network failure: fetch rejects with a TypeError
          : err instanceof Error
            ? err.message
            : t.modal.somethingWentWrong,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const triggerClass =
    kind === "inquiry"
      ? "inline-block bg-edgeline-red px-8 py-4 text-center font-condensed text-sm uppercase tracking-wider text-edgeline-white transition-colors hover:bg-edgeline-red-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edgeline-red"
      : "inline-block border border-surface-foreground/30 px-8 py-4 text-center font-condensed text-sm uppercase tracking-wider text-surface-foreground transition-colors hover:border-edgeline-red hover:text-edgeline-red focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edgeline-red";

  const titleId = `${id}-title`;

  return (
    <>
      <button type="button" onClick={open} aria-haspopup="dialog" className={triggerClass}>
        {copy.trigger}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={onClosed}
        onClick={(e) => {
          // The panel fills the dialog, so a click on the dialog element
          // itself can only be on the backdrop.
          if (e.target === e.currentTarget) close();
        }}
        className="site-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-hidden border border-theme-border bg-card p-0 text-card-foreground backdrop:bg-black/70"
      >
        <div
          ref={panelRef}
          tabIndex={-1}
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain focus:outline-none"
        >
          {reference ? (
            <div className="px-6 py-10 text-center sm:px-8">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-edgeline-red">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  className="h-7 w-7 text-edgeline-red"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 id={titleId} ref={successRef} tabIndex={-1} className="mt-4 font-display text-2xl focus:outline-none">
                {copy.sent}
              </h2>
              <p className="mt-2 font-body text-sm text-card-foreground/70">{t.modal.youllHearBack}</p>
              <p className="mt-4 font-condensed text-xs uppercase tracking-wider text-card-foreground/60">
                {t.modal.reference}: <span className="text-edgeline-red">{reference}</span>
              </p>
              <button
                type="button"
                onClick={close}
                className="mt-6 min-h-[44px] border border-card-foreground/30 px-6 py-3 font-condensed text-sm uppercase tracking-wider transition-colors hover:border-edgeline-red hover:text-edgeline-red focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edgeline-red"
              >
                {t.modal.close}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-theme-border bg-card py-3 pl-6 pr-2 sm:pl-8">
                <h2 id={titleId} className="pt-2 font-display text-2xl leading-tight">
                  {copy.title}
                </h2>
                <button
                  type="button"
                  onClick={close}
                  aria-label={t.modal.close}
                  className="flex h-11 w-11 shrink-0 items-center justify-center text-card-foreground/60 transition-colors hover:text-edgeline-red focus-visible:outline focus-visible:outline-2 focus-visible:outline-edgeline-red"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden="true">
                    <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              <div className="px-6 pb-6 pt-4 sm:px-8 sm:pb-8">
                <div className="border border-theme-border p-4">
                  <p className="font-condensed text-xs uppercase tracking-wider text-card-foreground/60">{t.modal.vehicle}</p>
                  <p className="mt-1 font-body">
                    {vehicle.year} {vehicle.make} {vehicle.model}
                  </p>
                  <p className="mt-1 font-display text-lg text-edgeline-red">
                    {vehicle.price > 0 ? formatPrice(vehicle.price) : t.inventory.priceOnRequest}
                  </p>
                </div>

                {/* Honeypot: hidden from people and assistive tech, filled by bots. */}
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  value={hpField}
                  onChange={(e) => setHpField(e.target.value)}
                  className="hidden"
                />

                <div className="mt-6">
                  <label htmlFor={`${id}-name`} className={labelClass}>
                    {t.modal.fullName}
                  </label>
                  <input
                    id={`${id}-name`}
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="mt-4">
                  <label htmlFor={`${id}-email`} className={labelClass}>
                    {t.modal.email}
                  </label>
                  <input
                    id={`${id}-email`}
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="mt-4">
                  <label htmlFor={`${id}-phone`} className={labelClass}>
                    {t.modal.phone} <span className="text-card-foreground/50">{t.modal.optional}</span>
                  </label>
                  <input
                    id={`${id}-phone`}
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={inputClass}
                  />
                </div>

                {kind === "inquiry" && (
                  <div className="mt-4">
                    <label htmlFor={`${id}-notes`} className={labelClass}>
                      {t.modal.notes} <span className="text-card-foreground/50">{t.modal.optional}</span>
                    </label>
                    <textarea
                      id={`${id}-notes`}
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t.modal.notesPlaceholder}
                      className={`${inputClass} resize-none`}
                    />
                  </div>
                )}

                {error && (
                  <p role="alert" className="mt-4 text-sm text-edgeline-red">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-6 w-full bg-edgeline-red px-8 py-4 font-condensed text-sm uppercase tracking-wider text-edgeline-white transition-colors hover:bg-edgeline-red-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edgeline-red disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isSubmitting ? t.modal.sending : t.modal.confirmDetails}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
