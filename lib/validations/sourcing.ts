import { z } from "zod";
import { emailField, honeypot, nameField, optionalPhone, optionalText, requiredText } from "@/lib/validations/fields";

export const BUDGET_OPTIONS = [
  { value: "", label: "Select a budget" },
  { value: "under-50k", label: "Under $50k" },
  { value: "50k-100k", label: "$50k – $100k" },
  { value: "100k-150k", label: "$100k – $150k" },
  { value: "150k-250k", label: "$150k – $250k" },
  { value: "250k-plus", label: "$250k+" },
] as const;

export const sourcingRequestSchema = z.object({
  name: nameField,
  email: emailField,
  phone: optionalPhone,
  location: optionalText(80),
  make: requiredText(60, "Make is required"),
  model: optionalText(80),
  yearRange: optionalText(40),
  budget: optionalText(20),
  color: optionalText(60),
  mileage: optionalText(40),
  options: optionalText(1000),
  notes: optionalText(2000),
  hpField: honeypot,
});

export type SourcingRequestInput = z.input<typeof sourcingRequestSchema>;
