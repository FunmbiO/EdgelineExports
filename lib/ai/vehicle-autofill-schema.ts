import { z } from "zod";
import type { SpecKey } from "@/lib/vehicle-specs";
import { KM_PER_MILE } from "@/lib/format";

// ------------------------------------------------------------------
// Public result shape (shared with the admin form)
// ------------------------------------------------------------------

export type Confidence = "high" | "medium" | "low";

export interface SourceLink {
  url: string;
  title: string;
}

export interface SpecSuggestion {
  key: SpecKey;
  value: string;
  confidence: Confidence;
  /** True only when at least one supporting URL came from a live search result. */
  verified: boolean;
  sources: SourceLink[];
}

export interface VehicleIdentification {
  year: number;
  make: string;
  model: string;
  trim: string | null;
  generation: string | null;
}

export interface AutofillResult {
  status: "identified" | "ambiguous" | "invalid" | "unknown";
  message: string | null;
  identification: VehicleIdentification | null;
  alternatives: { label: string; vehicleName: string; reason: string }[];
  specs: SpecSuggestion[];
  description: string | null;
  standardFeatures: string[];
  warnings: string[];
  conflicts: { field: string; values: string[]; note: string }[];
  sources: SourceLink[];
  /** Live web research ran; false means everything is an unverified suggestion. */
  researched: boolean;
  cached: boolean;
  model: string;
  generatedAt: string;
}

// ------------------------------------------------------------------
// Model output contract
// ------------------------------------------------------------------

export const AI_SPEC_FIELDS = [
  "engine",
  "horsepower",
  "torque",
  "transmission",
  "drivetrain",
  "zeroToSixty",
  "topSpeed",
  "fuelType",
  "bodyStyle",
  "doors",
  "seats",
] as const;
export type AiSpecField = (typeof AI_SPEC_FIELDS)[number];

export const AI_FIELD_TO_SPEC_KEY: Record<AiSpecField, SpecKey> = {
  engine: "engine",
  horsepower: "horsepower",
  torque: "torque",
  transmission: "transmission",
  drivetrain: "drivetrain",
  zeroToSixty: "0-60",
  topSpeed: "topSpeed",
  fuelType: "fuelType",
  bodyStyle: "bodyStyle",
  doors: "doors",
  seats: "seats",
};

const nullable = (schema: Record<string, unknown>) => ({ anyOf: [{ type: "null" }, schema] });
const stringArray = { type: "array", items: { type: "string" } };

// One repeated item (field name + value) rather than a separate nullable object
// per specification: eleven distinct unions made Anthropic reject the schema
// ("compiled grammar is too large"). A specification the model can't state is
// simply left out of the list.
const fieldItemJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["field", "value", "confidence", "sourceUrls"],
  properties: {
    field: { type: "string", enum: [...AI_SPEC_FIELDS] },
    value: { type: "string" },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
    sourceUrls: stringArray,
  },
};

/** JSON schema for structured output (only features the API supports). */
export const AUTOFILL_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: [
    "status",
    "message",
    "identification",
    "alternatives",
    "fields",
    "description",
    "standardFeatures",
    "warnings",
    "conflicts",
  ],
  properties: {
    status: { type: "string", enum: ["identified", "ambiguous", "invalid", "unknown"] },
    message: nullable({ type: "string" }),
    identification: nullable({
      type: "object",
      additionalProperties: false,
      required: ["year", "make", "model", "trim", "generation"],
      properties: {
        year: { type: "integer" },
        make: { type: "string" },
        model: { type: "string" },
        trim: nullable({ type: "string" }),
        generation: nullable({ type: "string" }),
      },
    }),
    alternatives: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["label", "vehicleName", "reason"],
        properties: {
          label: { type: "string" },
          vehicleName: { type: "string" },
          reason: { type: "string" },
        },
      },
    },
    fields: { type: "array", items: fieldItemJsonSchema },
    description: nullable({ type: "string" }),
    standardFeatures: stringArray,
    warnings: stringArray,
    conflicts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["field", "values", "note"],
        properties: {
          field: { type: "string" },
          values: stringArray,
          note: { type: "string" },
        },
      },
    },
  },
};

const fieldSchema = z.object({
  field: z.enum(AI_SPEC_FIELDS),
  value: z.string(),
  confidence: z.enum(["high", "medium", "low"]),
  sourceUrls: z.array(z.string()).max(20),
});

export const autofillModelOutputSchema = z.object({
  status: z.enum(["identified", "ambiguous", "invalid", "unknown"]),
  message: z.string().nullable(),
  identification: z
    .object({
      year: z.number().int(),
      make: z.string(),
      model: z.string(),
      trim: z.string().nullable(),
      generation: z.string().nullable(),
    })
    .nullable(),
  alternatives: z
    .array(z.object({ label: z.string(), vehicleName: z.string(), reason: z.string() }))
    .max(12),
  fields: z.array(fieldSchema).max(AI_SPEC_FIELDS.length * 3),
  description: z.string().nullable(),
  standardFeatures: z.array(z.string()).max(40),
  warnings: z.array(z.string()).max(20),
  conflicts: z.array(z.object({ field: z.string(), values: z.array(z.string()), note: z.string() })).max(20),
});

export type AutofillModelOutput = z.infer<typeof autofillModelOutputSchema>;

// ------------------------------------------------------------------
// Input validation
// ------------------------------------------------------------------

// Letters (any script, incl. accents), digits and basic punctuation.
const ALLOWED_NAME = new RegExp("^[\\p{L}\\p{N} .,'&+/()\\-]+$", "u");

export const vehicleNameSchema = z
  .string()
  .transform((value) => value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
  .pipe(
    z
      .string()
      .min(3, "Enter a vehicle name, e.g. 2023 Porsche 911 GT3 RS.")
      .max(100, "Keep the vehicle name under 100 characters.")
      .regex(ALLOWED_NAME, "Use letters, numbers and basic punctuation only."),
  );

/** Model year typed at the start of the name, if any (e.g. "2023 Porsche…"). */
export function parseLeadingYear(name: string): number | null {
  const match = name.match(/^\s*((?:18|19|20|21)\d{2})\b/);
  return match ? Number(match[1]) : null;
}

export function isPlausibleModelYear(year: number, now = new Date()): boolean {
  return Number.isInteger(year) && year >= 1886 && year <= now.getFullYear() + 2;
}

export function cacheKeyForVehicleName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// ------------------------------------------------------------------
// Normalisation
// ------------------------------------------------------------------

const clean = (value: string, max = 120) =>
  value
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

function firstNumber(value: string): string | null {
  const match = value.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  return match ? match[0] : null;
}

function numberBefore(value: string, unit: RegExp): string | null {
  const match = value.replace(/,/g, "").match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:${unit.source})`, "i"));
  return match ? match[1] : null;
}

const isBareNumber = (value: string) => /^\s*\d+(?:[.,]\d+)?\s*$/.test(value);

/** Puts values into the units/format the site uses (km/h with mph, lb-ft, "3.2s"). */
export function normalizeSpecValue(field: AiSpecField, raw: string): string | null {
  const value = clean(raw);
  if (!value || /^(n\/?a|unknown|none|null|-)$/i.test(value)) return null;

  switch (field) {
    case "horsepower": {
      const n = numberBefore(value, /hp|bhp|horsepower/) ?? (isBareNumber(value) ? firstNumber(value) : null);
      return n ? `${Math.round(Number(n))} hp` : value;
    }
    case "torque": {
      const n = numberBefore(value, /lb[-·. ]?ft|pound[- ]feet/) ?? (isBareNumber(value) ? firstNumber(value) : null);
      return n ? `${Math.round(Number(n))} lb-ft` : value;
    }
    case "topSpeed": {
      // Stored as "296 km/h (184 mph)": the site is Canadian-first and shows miles too.
      const kmhText = numberBefore(value, /km\/?h|kph/);
      const mphText = numberBefore(value, /mph/) ?? (!kmhText && isBareNumber(value) ? firstNumber(value) : null);
      if (!kmhText && !mphText) return value;
      const kmh = kmhText ? Number(kmhText) : Number(mphText) * KM_PER_MILE;
      const mph = mphText ? Number(mphText) : Number(kmhText) / KM_PER_MILE;
      return `${Math.round(kmh)} km/h (${Math.round(mph)} mph)`;
    }
    case "zeroToSixty": {
      const n = numberBefore(value, /s\b|sec|seconds/) ?? (isBareNumber(value) ? firstNumber(value) : null);
      return n ? `${Number(n).toFixed(Number(n) < 10 ? 1 : 0)}s` : value;
    }
    case "doors":
    case "seats": {
      const n = firstNumber(value);
      return n && Number(n) > 0 && Number(n) < 20 ? String(Math.round(Number(n))) : null;
    }
    case "drivetrain": {
      const d = value.toLowerCase();
      if (/\b(awd|all[- ]wheel)/.test(d)) return "AWD";
      if (/\b(4wd|4x4|four[- ]wheel)/.test(d)) return "4WD";
      if (/\b(rwd|rear[- ]wheel)/.test(d)) return "RWD";
      if (/\b(fwd|front[- ]wheel)/.test(d)) return "FWD";
      return value;
    }
    default:
      return value;
  }
}

export function sanitizeDescription(raw: string | null): string | null {
  if (!raw) return null;
  const text = raw
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 2000);
  return text || null;
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Validates the model output and turns it into what the admin form shows.
 * Any source URL that wasn't returned by the live search tool is dropped,
 * and a field with no remaining sources is marked unverified.
 */
export function buildAutofillResult(
  output: AutofillModelOutput,
  context: {
    verifiedSources: SourceLink[];
    researched: boolean;
    model: string;
    /** Quick fill: nothing was looked up, so say so rather than blaming a failed search. */
    quick?: boolean;
    now?: Date;
  },
): AutofillResult {
  const verifiedByUrl = new Map(context.verifiedSources.map((s) => [s.url, s]));
  const warnings = output.warnings.map((w) => clean(w, 300)).filter(Boolean);
  let status = output.status;
  let identification: VehicleIdentification | null = output.identification
    ? {
        year: output.identification.year,
        make: clean(output.identification.make, 60),
        model: clean(output.identification.model, 80),
        trim: output.identification.trim ? clean(output.identification.trim, 80) || null : null,
        generation: output.identification.generation ? clean(output.identification.generation, 80) || null : null,
      }
    : null;

  if (identification && !isPlausibleModelYear(identification.year, context.now)) {
    warnings.push(`${identification.year} isn't a valid model year.`);
    identification = null;
    status = "invalid";
  }
  if (identification && (!identification.make || !identification.model)) {
    identification = null;
    status = status === "identified" ? "unknown" : status;
  }

  const usedSources = new Map<string, SourceLink>();
  const specs: SpecSuggestion[] = [];

  // Only an identified vehicle gets specifications; for an invalid or
  // ambiguous name the admin must pick a variant first.
  if (status === "identified") {
    for (const field of AI_SPEC_FIELDS) {
      // First entry per field wins; a field the model left out is skipped.
      const suggestion = output.fields.find((entry) => entry.field === field);
      if (!suggestion) continue;
      const value = normalizeSpecValue(field, suggestion.value);
      if (!value) continue;

      const sources = suggestion.sourceUrls
        .map((url) => verifiedByUrl.get(url.trim()))
        .filter((s): s is SourceLink => Boolean(s));
      sources.forEach((s) => usedSources.set(s.url, s));

      specs.push({
        key: AI_FIELD_TO_SPEC_KEY[field],
        value,
        confidence: suggestion.confidence,
        verified: context.researched && sources.length > 0,
        sources,
      });
    }
  }

  const description = status === "identified" ? sanitizeDescription(output.description) : null;
  if (description) {
    const words = countWords(description);
    if (words < 60 || words > 260) {
      warnings.push(`The generated description is ${words} words; review its length before publishing.`);
    }
  }

  if (!context.researched && status === "identified") {
    warnings.unshift(
      context.quick
        ? "Quick fill: these values come from the AI's general knowledge and are unverified. Use Verify with sources, or check each one before publishing."
        : "Live source research wasn't available, so every value below is an unverified suggestion. Check each one against a reliable source.",
    );
  }

  return {
    status,
    message: output.message ? clean(output.message, 400) : null,
    identification,
    alternatives: output.alternatives
      .map((alt) => ({
        label: clean(alt.label, 80),
        vehicleName: clean(alt.vehicleName, 100),
        reason: clean(alt.reason, 200),
      }))
      .filter((alt) => alt.vehicleName.length >= 3),
    specs,
    description,
    standardFeatures:
      status === "identified"
        ? output.standardFeatures.map((f) => clean(f, 120)).filter(Boolean).slice(0, 20)
        : [],
    warnings,
    conflicts: output.conflicts.map((c) => ({
      field: clean(c.field, 40),
      values: c.values.map((v) => clean(v, 80)).filter(Boolean).slice(0, 6),
      note: clean(c.note, 240),
    })),
    sources: Array.from(usedSources.values()),
    researched: context.researched,
    cached: false,
    model: context.model,
    generatedAt: (context.now ?? new Date()).toISOString(),
  };
}
