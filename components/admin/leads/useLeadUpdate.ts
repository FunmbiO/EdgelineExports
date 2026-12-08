"use client";

import { useRouter } from "next/navigation";
import { requestJson, useToast } from "@/components/admin/ui/feedback";
import type { LeadStatus } from "@/types/lead";

export function useLeadUpdate() {
  const router = useRouter();
  const toast = useToast();

  return async function updateLead(id: string, patch: Partial<{ status: LeadStatus; notes: string }>, successTitle?: string) {
    try {
      await requestJson(`/api/admin/leads/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (successTitle) toast({ tone: "success", title: successTitle });
      router.refresh();
      return true;
    } catch (err) {
      toast({ tone: "error", title: "Change not saved", description: err instanceof Error ? err.message : undefined });
      return false;
    }
  };
}
