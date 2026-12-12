import { z } from "zod";
import { PROVINCE_CODES } from "@/lib/provinces";
import {
  emailField,
  honeypot,
  nameField,
  optionalMileage,
  optionalText,
  optionalVin,
  optionalYear,
  requiredPhone,
  requiredText,
  uploadIdField,
} from "@/lib/validations/fields";
import { MILEAGE_UNITS } from "@/lib/validations/sell";
import type { LeadSource } from "@/types/lead";

export const DEALER_REQUESTS = ["fresh_trade", "aged_inventory", "wholesale", "specialty", "relationship", "general"] as const;
export type DealerRequest = (typeof DEALER_REQUESTS)[number];

/** Requests about one specific vehicle show the vehicle fields. */
export const VEHICLE_REQUESTS = new Set<DealerRequest>(["fresh_trade", "specialty"]);
/** Requests that can cover several units show a unit count. */
export const MULTI_UNIT_REQUESTS = new Set<DealerRequest>(["aged_inventory", "wholesale"]);

export const dealerRequestSchema = z.object({
  dealershipName: requiredText(120, "Dealership name is required"),
  name: nameField,
  position: optionalText(80),
  email: emailField,
  phone: requiredPhone,
  location: optionalText(80),
  province: z.enum(PROVINCE_CODES, { message: "Choose a province" }),
  request: z.enum(DEALER_REQUESTS, { message: "Choose what you need" }),
  year: optionalYear,
  make: optionalText(60),
  model: optionalText(80),
  trim: optionalText(80),
  mileage: optionalMileage,
  mileageUnit: z.enum(MILEAGE_UNITS).default("km"),
  vin: optionalVin,
  unitCount: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{1,4}$/.test(v), "Enter a number")
    .optional(),
  details: optionalText(2000),
  uploadId: uploadIdField,
  hpField: honeypot,
});

export type DealerRequestInput = z.input<typeof dealerRequestSchema>;
export type DealerRequestData = z.output<typeof dealerRequestSchema>;

export function dealerCategory(request: DealerRequest): LeadSource {
  switch (request) {
    case "fresh_trade":
    case "specialty":
      return "dealer_appraisal";
    case "aged_inventory":
      return "aged_inventory";
    case "wholesale":
      return "wholesale";
    default:
      return "dealer_relationship";
  }
}

export function dealerPayload(data: DealerRequestData): Record<string, string> {
  const rest: Record<string, unknown> = { ...data };
  delete rest.hpField;
  delete rest.uploadId;
  const vehicle = VEHICLE_REQUESTS.has(data.request);
  const units = MULTI_UNIT_REQUESTS.has(data.request);
  const payload: Record<string, string> = {};
  for (const [key, value] of Object.entries(rest)) {
    if (!vehicle && ["year", "make", "model", "trim", "mileage", "mileageUnit", "vin"].includes(key)) continue;
    if (!units && key === "unitCount") continue;
    if (key === "mileageUnit" && !data.mileage) continue;
    if (typeof value === "string" && value !== "") payload[key] = value;
  }
  return payload;
}
