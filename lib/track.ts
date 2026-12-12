"use client";

import { track } from "@vercel/analytics";

// Conversion events. Deliberately coarse: which form, which button, which
// category. Never names, emails, phone numbers, VINs, free text or amounts.
// Vercel only records custom events on plans that include them; on others the
// call is dropped. Google Analytics gets the same event only once a visitor
// has accepted analytics cookies (window.gtag exists only after consent).

export type FormName = "sell" | "dealer" | "sourcing" | "contact" | "vehicle_inquiry" | "report_request";

export type TrackEvent =
  | { name: "cta_click"; props: { location: string; target: string } }
  | { name: "form_start"; props: { form: FormName } }
  | { name: "form_submit"; props: { form: FormName; category?: string; photos?: number } }
  | { name: "form_error"; props: { form: FormName; kind: "validation" | "server" | "rate_limit" | "network" } };

const SAFE_VALUE = /^[a-z0-9_\-/]{1,60}$/i;

/** Drops anything that doesn't look like a short identifier, so personal data can't slip in. */
export function safeProps(props: Record<string, string | number | undefined>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(props)) {
    if (typeof value === "number" && Number.isFinite(value) && value >= 0 && value < 1000) out[key] = value;
    else if (typeof value === "string" && SAFE_VALUE.test(value)) out[key] = value;
  }
  return out;
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackEvent(event: TrackEvent): void {
  try {
    const props = safeProps(event.props);
    track(event.name, props);
    window.gtag?.("event", event.name, props);
  } catch {
    // Analytics must never break the page.
  }
}
