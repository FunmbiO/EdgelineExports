"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="edge-accent-top flex min-h-[60vh] flex-col items-center justify-center bg-surface px-4 text-center">
      <p className="font-condensed text-sm uppercase tracking-[0.3em] text-edgeline-red">Temporarily unavailable</p>
      <h1 className="mt-4 font-display text-3xl text-surface-foreground md:text-4xl">
        We couldn&apos;t load this page.
      </h1>
      <p className="mt-3 max-w-md font-body text-surface-foreground/60">
        Something went wrong on our end. Please try again in a moment.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <button
          type="button"
          onClick={reset}
          className="bg-edgeline-red px-8 py-4 font-condensed text-sm uppercase tracking-wider text-edgeline-white transition-colors hover:bg-edgeline-red-dark"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="border border-surface-foreground/30 px-8 py-4 font-condensed text-sm uppercase tracking-wider text-surface-foreground transition-colors hover:border-edgeline-red hover:text-edgeline-red"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
