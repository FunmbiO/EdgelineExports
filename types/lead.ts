export type LeadStatus = "new" | "under_review" | "contacted" | "offer_made" | "in_progress" | "completed" | "closed";

export type LeadSource =
  | "private_sale"
  | "trade_in"
  | "dealer_appraisal"
  | "aged_inventory"
  | "wholesale"
  | "dealer_relationship"
  | "sourcing"
  | "inquiry"
  | "report"
  | "contact"
  // The earlier, simpler sell form. Kept so older inquiries still display.
  | "sell";

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  source: LeadSource;
  status: LeadStatus;
  notes: string | null;
  reference: string | null;
  province: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
