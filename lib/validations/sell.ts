import { z } from "zod";
import { PROVINCE_CODES } from "@/lib/provinces";
import {
  emailField,
  honeypot,
  nameField,
  optionalChoice,
  optionalMileage,
  optionalMoney,
  optionalPhone,
  optionalText,
  optionalVin,
  optionalYear,
  requiredText,
  uploadIdField,
} from "@/lib/validations/fields";
import type { LeadSource } from "@/types/lead";

export const CONDITIONS = ["excellent", "good", "fair", "needs_work", "not_sure"] as const;
export const CIRCUMSTANCES = ["sell_outright", "dealer_offer", "buying_another", "exploring"] as const;
export const CONTACT_METHODS = ["email", "phone", "text"] as const;
export const MILEAGE_UNITS = ["km", "mi"] as const;

export type Circumstance = (typeof CIRCUMSTANCES)[number];

export const sellRequestSchema = z
  .object({
    year: optionalYear,
    make: requiredText(60, "Make is required"),
    model: requiredText(80, "Model is required"),
    trim: optionalText(80),
    mileage: optionalMileage,
    mileageUnit: z.enum(MILEAGE_UNITS).default("km"),
    condition: optionalChoice(CONDITIONS),
    location: optionalText(80),
    province: z.enum(PROVINCE_CODES, { message: "Choose a province" }),
    vin: optionalVin,
    circumstance: z.enum(CIRCUMSTANCES, { message: "Tell us where you're at" }),
    offerAmount: optionalMoney,
    dealershipName: optionalText(120),
    dealershipProvince: optionalChoice(PROVINCE_CODES),
    dealDetails: optionalText(1500),
    notes: optionalText(2000),
    name: nameField,
    email: emailField,
    phone: optionalPhone,
    preferredContact: z.enum(CONTACT_METHODS).default("email"),
    uploadId: uploadIdField,
    hpField: honeypot,
  })
  .superRefine((data, ctx) => {
    if (data.preferredContact !== "email" && !data.phone) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: "Add a phone number so we can call or text you" });
    }
  });

export type SellRequestInput = z.input<typeof sellRequestSchema>;
export type SellRequest = z.output<typeof sellRequestSchema>;

/** Someone weighing a dealership's trade-in number is a trade-in evaluation; everyone else a private sale. */
export function sellCategory(circumstance: Circumstance): LeadSource {
  return circumstance === "dealer_offer" || circumstance === "buying_another" ? "trade_in" : "private_sale";
}

/** The dealership-offer fields only apply to that circumstance; drop them otherwise. */
export function sellPayload(data: SellRequest): Record<string, string> {
  const rest: Record<string, unknown> = { ...data };
  delete rest.hpField;
  delete rest.uploadId;
  const withOffer = data.circumstance === "dealer_offer";
  const payload: Record<string, string> = {};
  for (const [key, value] of Object.entries(rest)) {
    if (!withOffer && ["offerAmount", "dealershipName", "dealershipProvince", "dealDetails"].includes(key)) continue;
    if (key === "mileageUnit" && !data.mileage) continue;
    if (typeof value === "string" && value !== "") payload[key] = value;
  }
  return payload;
}
