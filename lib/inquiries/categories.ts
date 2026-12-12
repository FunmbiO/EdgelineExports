// One source of truth for inquiry categories and statuses, shared by the
// forms, the API routes, the emails and the admin.

import type { LeadSource, LeadStatus } from "@/types/lead";

export type CategoryGroup = "seller" | "dealer" | "buyer" | "general";

export interface InquiryCategory {
  value: LeadSource;
  label: string;
  group: CategoryGroup;
}

// Ordered the way the admin filter lists them: buying first, it's most of the business.
export const INQUIRY_CATEGORIES: readonly InquiryCategory[] = [
  { value: "private_sale", label: "Private sale", group: "seller" },
  { value: "trade_in", label: "Trade-in evaluation", group: "seller" },
  { value: "dealer_appraisal", label: "Dealer appraisal", group: "dealer" },
  { value: "aged_inventory", label: "Aged inventory", group: "dealer" },
  { value: "wholesale", label: "Wholesale purchasing", group: "dealer" },
  { value: "dealer_relationship", label: "Dealer relationship", group: "dealer" },
  { value: "sourcing", label: "Sourcing request", group: "buyer" },
  { value: "inquiry", label: "Inventory inquiry", group: "buyer" },
  { value: "report", label: "Report request", group: "buyer" },
  { value: "contact", label: "General contact", group: "general" },
  { value: "sell", label: "Sell request (earlier form)", group: "seller" },
];

export const CATEGORY_GROUP_LABELS: Record<CategoryGroup, string> = {
  seller: "Private sellers",
  dealer: "Dealers",
  buyer: "Buyers",
  general: "General",
};

export function categoryLabel(value: string): string {
  return INQUIRY_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export function isCategory(value: unknown): value is LeadSource {
  return typeof value === "string" && INQUIRY_CATEGORIES.some((c) => c.value === value);
}

// Someone offering us a car, or asking about a specific one: reply first.
export const HIGH_INTENT_CATEGORIES = new Set<string>([
  "private_sale",
  "trade_in",
  "dealer_appraisal",
  "aged_inventory",
  "wholesale",
  "sell",
  "inquiry",
  "report",
]);

export const INQUIRY_STATUSES: readonly { value: LeadStatus; label: string; description: string }[] = [
  { value: "new", label: "New", description: "Not looked at yet" },
  { value: "under_review", label: "Under Review", description: "Being evaluated" },
  { value: "contacted", label: "Contacted", description: "Waiting on their reply" },
  { value: "offer_made", label: "Offer Made", description: "A number is with them" },
  { value: "in_progress", label: "In Progress", description: "Working through the deal" },
  { value: "completed", label: "Completed", description: "Deal done" },
  { value: "closed", label: "Closed", description: "No deal, or no longer needed" },
];

export const STATUS_VALUES = INQUIRY_STATUSES.map((s) => s.value) as [LeadStatus, ...LeadStatus[]];

export function statusLabel(value: string): string {
  return INQUIRY_STATUSES.find((s) => s.value === value)?.label ?? value;
}

export function isStatus(value: unknown): value is LeadStatus {
  return typeof value === "string" && INQUIRY_STATUSES.some((s) => s.value === value);
}

/** Older rows may still say "active" (the previous "in conversation" status). */
export function normalizeStatus(value: string): LeadStatus {
  if (value === "active") return "in_progress";
  return isStatus(value) ? value : "new";
}

/** Statuses that still need work, for the dashboard's "open" count. */
export const OPEN_STATUSES = new Set<LeadStatus>(["new", "under_review", "contacted", "offer_made", "in_progress"]);
