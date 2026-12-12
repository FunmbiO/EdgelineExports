// English labels for stored inquiry values, used by the team emails and the
// admin. (Visitors see the bilingual wording from the i18n dictionary.)

import { provinceName } from "@/lib/provinces";

export const CONDITION_LABELS: Record<string, string> = {
  excellent: "Excellent",
  good: "Good",
  fair: "Fair",
  needs_work: "Needs work",
  not_sure: "Not sure",
};

export const CIRCUMSTANCE_LABELS: Record<string, string> = {
  sell_outright: "Wants to sell outright",
  dealer_offer: "Has a dealership trade-in offer",
  buying_another: "Planning to buy another vehicle",
  exploring: "Exploring options",
};

export const CONTACT_METHOD_LABELS: Record<string, string> = {
  email: "Email",
  phone: "Phone call",
  text: "Text message",
};

export const DEALER_REQUEST_LABELS: Record<string, string> = {
  fresh_trade: "Fresh trade appraisal",
  aged_inventory: "Aged inventory",
  wholesale: "Wholesale purchasing",
  specialty: "Specialty vehicle opportunity",
  relationship: "Ongoing dealer relationship",
  general: "General dealer inquiry",
};

export function vehicleTitle(data: { year?: string; make?: string; model?: string; trim?: string }): string {
  return [data.year, data.make, data.model, data.trim].filter(Boolean).join(" ") || "vehicle";
}

export function mileageLabel(mileage?: string, unit?: string): string | undefined {
  if (!mileage) return undefined;
  return `${mileage} ${unit === "mi" ? "mi" : "km"}`;
}

export { provinceName };
