"use client";

import { useState } from "react";
import { Button, Section } from "@/components/admin/ui/ui";
import { requestJson, useConfirm, useToast } from "@/components/admin/ui/feedback";

interface CleanupResult {
  vehiclePhotos: number;
  pendingUploads: number;
}

/** Deletes photos nothing uses: listing photos no vehicle references, and customer uploads from forms never sent. */
export default function StorageCleanupCard() {
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<CleanupResult | null>(null);
  const confirm = useConfirm();
  const toast = useToast();

  const run = async () => {
    const ok = await confirm({
      title: "Remove unused photos?",
      description:
        "This deletes listing photos that no vehicle uses (older than a day) and customer photos from forms that were never sent. Photos on vehicles and on inquiries are kept.",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const result = await requestJson<CleanupResult>("/api/admin/maintenance/storage-cleanup", { method: "POST" });
      setLast(result);
      const total = result.vehiclePhotos + result.pendingUploads;
      toast({ tone: "success", title: total ? `Removed ${total} unused ${total === 1 ? "photo" : "photos"}` : "Nothing to remove" });
    } catch (err) {
      toast({ tone: "error", title: "Cleanup failed", description: err instanceof Error ? err.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Storage" description="Frees space taken by photos nothing uses.">
      <Button onClick={run} loading={busy} variant="secondary">
        Remove unused photos
      </Button>
      {last && (
        <p className="mt-3 font-body text-sm text-white/60" aria-live="polite">
          Removed {last.vehiclePhotos} listing {last.vehiclePhotos === 1 ? "photo" : "photos"} and {last.pendingUploads} unsent customer{" "}
          {last.pendingUploads === 1 ? "upload" : "uploads"}.
        </p>
      )}
    </Section>
  );
}
