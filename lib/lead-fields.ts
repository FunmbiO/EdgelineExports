import { formatPrice } from "@/lib/format";
import { HIGH_INTENT_CATEGORIES, INQUIRY_CATEGORIES } from "@/lib/inquiries/categories";
import {
  CIRCUMSTANCE_LABELS,
  CONDITION_LABELS,
  CONTACT_METHOD_LABELS,
  DEALER_REQUEST_LABELS,
  provinceName,
} from "@/lib/inquiries/labels";

export const SOURCE_LABELS: Record<string, string> = Object.fromEntries(INQUIRY_CATEGORIES.map((c) => [c.value, c.label]));

export const HIGH_INTENT_SOURCES = HIGH_INTENT_CATEGORIES;

const LEAD_FIELD_LABELS: Record<string, string> = {
  dealershipName: "Dealership",
  position: "Position",
  request: "Request",
  year: "Year",
  make: "Make",
  model: "Model",
  trim: "Trim",
  makeModel: "Make & Model",
  mileage: "Mileage",
  condition: "Condition",
  vin: "VIN",
  unitCount: "Units",
  location: "Location",
  province: "Province",
  circumstance: "Situation",
  offerAmount: "Dealership offer",
  dealershipProvince: "Dealership province",
  dealDetails: "About the deal",
  preferredContact: "Prefers",
  yearRange: "Year Range",
  budget: "Budget",
  color: "Colour",
  options: "Must-Have Options",
  notes: "Notes",
  interest: "Interested In",
  details: "Details",
  subject: "Subject",
  message: "Message",
  vehicleMake: "Vehicle Make",
  vehicleModel: "Vehicle Model",
  vehicleYear: "Vehicle Year",
  vehiclePrice: "Vehicle Price",
};

// Shown elsewhere on the page (contact card, listing link) or not useful.
// vehicleSlug becomes a "View vehicle" link, mileageUnit joins the mileage.
const HIDDEN_FIELDS = new Set(["name", "email", "phone", "hpField", "vehicleSlug", "mileageUnit", "uploadId"]);
const MULTILINE_FIELDS = new Set(["options", "notes", "details", "message", "dealDetails"]);

const VALUE_LABELS: Record<string, Record<string, string>> = {
  condition: CONDITION_LABELS,
  circumstance: CIRCUMSTANCE_LABELS,
  preferredContact: CONTACT_METHOD_LABELS,
  request: DEALER_REQUEST_LABELS,
};

function humanizeKey(key: string): string {
  const spaced = key.replace(/([A-Z])/g, " $1").toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function formatFieldValue(key: string, value: unknown, payload: Record<string, unknown>): string {
  if (key === "vehiclePrice" && typeof value === "number") return value > 0 ? formatPrice(value) : "Price on request";
  if (key === "mileage" && typeof payload.mileageUnit === "string") return `${String(value)} ${payload.mileageUnit}`;
  if ((key === "province" || key === "dealershipProvince") && typeof value === "string") return provinceName(value);
  const labels = VALUE_LABELS[key];
  if (labels && typeof value === "string") return labels[value] ?? value;
  return String(value);
}

export function getDisplayableSubmissionFields(
  payload: Record<string, unknown>,
): { label: string; value: string; multiline: boolean }[] {
  return Object.entries(payload)
    .filter(([key, value]) => !HIDDEN_FIELDS.has(key) && value !== undefined && value !== null && value !== "")
    .map(([key, value]) => ({
      label: LEAD_FIELD_LABELS[key] ?? humanizeKey(key),
      value: formatFieldValue(key, value, payload),
      multiline: MULTILINE_FIELDS.has(key),
    }));
}
