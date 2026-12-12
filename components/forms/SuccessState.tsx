"use client";

import { useEffect, useRef } from "react";
import { getDictionary, type Locale } from "@/lib/i18n/dictionary";

export default function SuccessState({
  reference,
  message,
  locale,
  title,
}: {
  reference: string;
  message: string;
  locale: Locale;
  title?: string;
}) {
  const t = getDictionary(locale);
  const ref = useRef<HTMLDivElement>(null);

  // The form it replaces may have been long; bring the confirmation into view
  // and give screen readers the news.
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);

  return (
    <div ref={ref} tabIndex={-1} role="status" className="fade-up border-b border-t border-b-line border-t-ink py-10 outline-none">
      <h3 className="font-serif text-[2.2rem] font-light leading-tight text-ink">{title ?? t.forms.requestReceived}</h3>
      <p className="mt-3 max-w-md text-ink-soft">{message}</p>
      <p className="mt-8 flex max-w-sm items-baseline justify-between gap-4 border-t border-line pt-3">
        <span className="ui-label">{t.forms.reference}</span>
        <span className="font-serif text-lg tabular-nums text-ink">{reference}</span>
      </p>
    </div>
  );
}
