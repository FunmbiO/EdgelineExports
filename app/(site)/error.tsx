"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="bg-surface">
      <div className="site-wrap flex min-h-[60vh] flex-col justify-center py-20">
        <p className="ui-label">Temporarily unavailable</p>
        <h1 className="mt-4 max-w-[18ch] font-serif text-[clamp(2.4rem,6vw,4.6rem)] font-light leading-[1] tracking-[-0.02em] text-ink">
          We couldn&apos;t load this page.
        </h1>
        <p className="mt-6 max-w-[44ch] text-ink-soft">Something went wrong on our end. Please try again in a moment.</p>
        <div className="mt-10 flex flex-wrap gap-4">
          <button type="button" onClick={reset} className="btn btn-primary">
            Try Again
          </button>
          <Link href="/" className="btn">
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
