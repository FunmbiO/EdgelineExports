import type { LeadStatus } from "@/types/lead";

export const STATUS_OPTIONS: { value: LeadStatus; label: string; description: string }[] = [
  { value: "new", label: "New", description: "Not contacted yet" },
  { value: "contacted", label: "Contacted", description: "Waiting on their reply" },
  { value: "active", label: "Active", description: "In conversation" },
  { value: "closed", label: "Closed", description: "Done — won or lost" },
];

/** Badge tone per status — "new" stands out, "closed" recedes. */
export const STATUS_TONE: Record<LeadStatus, "brand" | "info" | "success" | "neutral"> = {
  new: "brand",
  contacted: "info",
  active: "success",
  closed: "neutral",
};
