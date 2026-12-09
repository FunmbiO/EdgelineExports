"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useState } from "react";
import { CONSENT_REOPEN_EVENT, readConsent, writeConsent, type ConsentChoice } from "@/lib/consent";

interface Labels {
  region: string;
  message: string;
  accept: string;
  decline: string;
  learnMore: string;
}

/**
 * Google Analytics sets cookies, so it loads only after an explicit Accept.
 * Nothing is fetched from Google before that, and a Decline keeps it off on
 * later visits. The answer is stored on the visitor's own device; "Cookie
 * settings" in the footer reopens the prompt.
 */
export default function AnalyticsConsent({ measurementId, labels }: { measurementId: string; labels: Labels }) {
  // undefined until the browser has been read, so the server and first client
  // render match and the banner never flashes for someone who already chose.
  const [choice, setChoice] = useState<ConsentChoice | null | undefined>(undefined);
  const [reopened, setReopened] = useState(false);

  useEffect(() => {
    setChoice(readConsent());
    const reopen = () => setReopened(true);
    window.addEventListener(CONSENT_REOPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_REOPEN_EVENT, reopen);
  }, []);

  const answer = (next: ConsentChoice) => {
    const wasGranted = choice === "granted";
    writeConsent(next);
    setChoice(next);
    setReopened(false);
    // Analytics already running on this page can only be stopped by reloading.
    if (wasGranted && next === "denied") window.location.reload();
  };

  const showBanner = choice === null || (choice !== undefined && reopened);

  return (
    <>
      {choice === "granted" && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`} strategy="afterInteractive" />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${measurementId}',{anonymize_ip:true});`}
          </Script>
        </>
      )}

      {showBanner && (
        <div
          role="region"
          aria-label={labels.region}
          className="fixed inset-x-0 bottom-0 z-[60] border-t border-ink bg-surface pb-[env(safe-area-inset-bottom,0px)]"
        >
          <div className="site-wrap flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
            <p className="max-w-[60ch] text-sm text-ink-soft">
              {labels.message}{" "}
              <Link href="/privacy" className="text-ink underline underline-offset-4">
                {labels.learnMore}
              </Link>
            </p>
            <div className="flex shrink-0 gap-3">
              <button type="button" onClick={() => answer("denied")} className="btn min-h-[44px] flex-1 px-6 sm:flex-none">
                {labels.decline}
              </button>
              <button
                type="button"
                onClick={() => answer("granted")}
                className="btn btn-primary min-h-[44px] flex-1 px-6 sm:flex-none"
              >
                {labels.accept}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
