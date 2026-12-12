import { z } from "zod";

// Control characters (other than tab and newlines) have no business in a
// form field and can confuse email clients or logs.
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export const cleanText = (s: string) => s.replace(CONTROL_CHARS, "").trim();

/** Optional free text, trimmed and capped. "" is allowed (an untouched field). */
export const optionalText = (max: number) =>
  z.string().max(max, `Keep this under ${max} characters`).transform(cleanText).optional();

export const requiredText = (max: number, message: string) =>
  z.string().transform(cleanText).pipe(z.string().min(1, message).max(max, `Keep this under ${max} characters`));

export const nameField = z
  .string()
  .transform(cleanText)
  .pipe(z.string().min(2, "Please enter your name").max(120, "Keep this under 120 characters"));

export const emailField = z
  .string()
  .trim()
  .max(200, "Keep this under 200 characters")
  .pipe(z.email("Enter a valid email address"));

const PHONE = /^[+()\d\s.-]{7,25}$/;
export const optionalPhone = z
  .string()
  .trim()
  .refine((v) => v === "" || PHONE.test(v), "Enter a valid phone number")
  .optional();

export const requiredPhone = z.string().trim().regex(PHONE, "Enter a valid phone number");

/** An optional <select>: "" means nothing chosen. */
export const optionalChoice = <T extends readonly [string, ...string[]]>(values: T) =>
  z.union([z.enum(values), z.literal("")]).optional();

const thisYear = new Date().getFullYear();
export const optionalYear = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^\d{4}$/.test(v) && Number(v) >= 1900 && Number(v) <= thisYear + 2), "Enter a 4-digit year")
  .optional();

export const optionalMileage = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d[\d,.\s]{0,11}$/.test(v), "Numbers only, e.g. 85,000")
  .optional();

// 17 characters, no I, O or Q (ISO 3779).
export const optionalVin = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => v === "" || /^[A-HJ-NPR-Z0-9]{17}$/.test(v), "A VIN is 17 letters and numbers (no I, O or Q)")
  .optional();

export const optionalMoney = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\$?\s?\d[\d,.\s]{0,12}$/.test(v), "Enter an amount, e.g. 18,500")
  .optional();

export const uploadIdField = z.uuid().optional().or(z.literal(""));

export const honeypot = z.string().max(0).optional();
