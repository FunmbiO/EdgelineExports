"use client";

import { useCallback, useRef, useState } from "react";
import { trackEvent, type FormName } from "@/lib/track";

// One submit path for every public form: post JSON, surface the server's
// message on failure (the visitor's input stays in the form), and only
// report success once the server confirms the inquiry was saved.

export function useInquirySubmit({ endpoint, form, fallbackError }: { endpoint: string; form: FormName; fallbackError: string }) {
  const [reference, setReference] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const started = useRef(false);

  /** Call on the first interaction with the form. Fires once. */
  const markStarted = useCallback(() => {
    if (started.current) return;
    started.current = true;
    trackEvent({ name: "form_start", props: { form } });
  }, [form]);

  const submit = useCallback(
    async (data: Record<string, unknown>, meta: { category?: string; photos?: number } = {}) => {
      if (inFlight.current) return false; // a double tap or Enter press while sending
      inFlight.current = true;
      setError(null);
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || typeof json.reference !== "string") {
          trackEvent({ name: "form_error", props: { form, kind: res.status === 429 ? "rate_limit" : res.status === 400 ? "validation" : "server" } });
          setError(typeof json.error === "string" ? json.error : fallbackError);
          return false;
        }
        trackEvent({ name: "form_submit", props: { form, ...meta } });
        setReference(json.reference);
        return true;
      } catch {
        trackEvent({ name: "form_error", props: { form, kind: "network" } });
        setError(fallbackError);
        return false;
      } finally {
        inFlight.current = false;
      }
    },
    [endpoint, fallbackError, form],
  );

  return { reference, error, setError, submit, markStarted };
}
