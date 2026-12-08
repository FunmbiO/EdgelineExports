"use client";

import { useEffect } from "react";
import { Button, LinkButton } from "@/components/admin/ui/ui";
import { AlertIcon } from "@/components/admin/ui/icons";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.08] px-6 py-16 text-center">
      <AlertIcon className="h-8 w-8 text-amber-300" />
      <h1 className="mt-4 font-body text-lg font-semibold text-white">This page didn&apos;t load</h1>
      <p className="mt-1 max-w-sm font-body text-sm text-white/60">
        The database or network didn&apos;t respond in time. Nothing was changed — try again.
      </p>
      <div className="mt-6 flex gap-2">
        <Button variant="primary" onClick={reset}>
          Try again
        </Button>
        <LinkButton href="/admin/inventory">Go to inventory</LinkButton>
      </div>
    </div>
  );
}
