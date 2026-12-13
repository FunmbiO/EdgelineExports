"use client";

import { useId, useRef, useState } from "react";
import { formatPrice, formatPriceUsd } from "@/lib/format";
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

const inputClass = "field mt-1";
const labelClass = "ui-label block";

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
  usdPerCad,
  triggerClassName = "",
}: {
  kind: Kind;
  vehicle: RequestVehicle;
  locale: Locale;
  /** Shows an approximate US price beside the Canadian one. */
  usdPerCad?: number;
  /** Extra classes for the trigger button (width, visibility). */
  triggerClassName?: string;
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

  const triggerClass = `${kind === "inquiry" ? "btn btn-primary" : "btn"} ${triggerClassName}`;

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
        className="site-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-hidden border-t-2 border-edgeline-red bg-surface p-0 text-ink backdrop:bg-black/60"
      >
        <div
          ref={panelRef}
          tabIndex={-1}
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain focus:outline-none"
        >
          {reference ? (
            <div className="px-6 py-10 sm:px-8">
              <h2 id={titleId} ref={successRef} tabIndex={-1} className="font-serif text-3xl font-light leading-tight focus:outline-none">
                {copy.sent}
              </h2>
              <p className="mt-2 text-ink-soft">{t.modal.youllHearBack}</p>
              <p className="mt-6 flex items-baseline justify-between gap-4 border-t border-ink pt-3">
                <span className="ui-label">{t.modal.reference}</span>
                <span className="font-serif text-lg tabular-nums text-ink">{reference}</span>
              </p>
              <button type="button" onClick={close} className="btn mt-8 w-full">
                {t.modal.close}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-surface py-3 pl-6 pr-2 sm:pl-8">
                <h2 id={titleId} className="pt-2 font-serif text-2xl font-light leading-tight">
                  {copy.title}
                </h2>
                <button
                  type="button"
                  onClick={close}
                  aria-label={t.modal.close}
                  className="flex h-11 w-11 shrink-0 items-center justify-center text-ink-muted transition-colors hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden="true">
                    <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              <div className="px-6 pb-6 pt-4 sm:px-8 sm:pb-8">
                <div className="border-b border-line pb-4">
                  <p className="ui-label">{t.modal.vehicle}</p>
                  <p className="mt-1 font-serif text-xl leading-snug">
                    {vehicle.year} {vehicle.make} {vehicle.model}
                  </p>
                  <p className="mt-1 font-serif text-lg tabular-nums text-edgeline-red">
                    {vehicle.price > 0 ? formatPrice(vehicle.price) : t.inventory.priceOnRequest}
                    {vehicle.price > 0 && usdPerCad ? (
                      <span className="ml-2 font-sans text-sm text-ink-muted">≈ {formatPriceUsd(vehicle.price, usdPerCad)}</span>
                    ) : null}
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

                <div className="mt-7">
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

                <div className="mt-6">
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

                <div className="mt-6">
                  <label htmlFor={`${id}-phone`} className={labelClass}>
                    {t.modal.phone} <span className="font-medium normal-case tracking-normal">{t.modal.optional}</span>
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
                  <div className="mt-6">
                    <label htmlFor={`${id}-notes`} className={labelClass}>
                      {t.modal.notes} <span className="font-medium normal-case tracking-normal">{t.modal.optional}</span>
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
                  className="btn btn-primary mt-8 w-full"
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
