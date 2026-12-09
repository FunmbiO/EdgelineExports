"use client";

import { CONSENT_REOPEN_EVENT } from "@/lib/consent";

/** Footer control that reopens the analytics prompt. Only rendered when analytics is configured. */
export default function CookieSettingsButton({ label, className }: { label: string; className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(CONSENT_REOPEN_EVENT))} className={className}>
      {label}
    </button>
  );
}
