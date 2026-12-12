import { z } from "zod";
import { emailField, honeypot, nameField, optionalPhone } from "@/lib/validations/fields";

export const SUBJECT_VALUES = ["general", "selling", "dealer", "wholesale_buyer", "sourcing"] as const;

export const SUBJECT_OPTIONS = [
  { value: "general", label: "General Inquiry" },
  { value: "selling", label: "Selling My Vehicle" },
  { value: "dealer", label: "Dealer Inquiry" },
  { value: "wholesale_buyer", label: "Wholesale Buyer or Industry Partner" },
  { value: "sourcing", label: "Sourcing a Vehicle" },
] as const;

export const contactSchema = z.object({
  name: nameField,
  email: emailField,
  phone: optionalPhone,
  subject: z.enum(SUBJECT_VALUES, { message: "Please select a subject" }),
  message: z
    .string()
    .trim()
    .min(10, "Tell us a bit more (at least 10 characters)")
    .max(4000, "Keep this under 4,000 characters"),
  hpField: honeypot,
});

export type ContactInput = z.input<typeof contactSchema>;
