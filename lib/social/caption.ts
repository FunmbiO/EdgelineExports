import type { Vehicle } from "@/types/vehicle";
import { formatMileageBoth, formatPrice, formatPriceBoth } from "@/lib/format";
import { getVehicleTitle, hasPublicPrice } from "@/lib/vehicle-specs";
import { INSTAGRAM_CAPTION_LIMIT, type PostType } from "@/lib/social/types";

export type CaptionVehicle = Pick<
  Vehicle,
  "slug" | "year" | "make" | "model" | "trim" | "price" | "mileage" | "color" | "description" | "specs"
>;

export interface CaptionOptions {
  showPrice: boolean;
  website: string;
  phone?: string;
  /** When set, the price line also gives an approximate US figure. */
  usdPerCad?: number;
}

const MAX_HASHTAGS = 10;

function hashtagWord(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "");
}

export function buildHashtags(vehicle: CaptionVehicle, postType: PostType): string[] {
  const make = hashtagWord(vehicle.make);
  const model = hashtagWord(vehicle.model);
  const trim = vehicle.trim ? hashtagWord(vehicle.trim) : "";

  const tags = [
    "EdgelineExports",
    postType === "sold" ? "Sold" : "ForSale",
    make,
    make && model && `${make}${model}`.length <= 24 ? `${make}${model}` : "",
    trim.length >= 2 && trim.length <= 16 ? trim : "",
    "LuxuryCars",
    "PerformanceCars",
    postType === "sold" ? "JustSold" : "CarsForSale",
  ].filter((tag): tag is string => Boolean(tag) && /[A-Za-z]/.test(tag));

  const seen = new Set<string>();
  return tags
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_HASHTAGS)
    .map((tag) => `#${tag}`);
}

/** First sentence of the listing description, if it reads as a clean opener. */
function openingFromDescription(description: string | null): string | null {
  if (!description) return null;
  const match = description.trim().match(/^[\s\S]*?[.!?](?=\s|$)/);
  const first = (match ? match[0] : description.trim()).trim();
  if (!first || first.length < 30 || first.length > 220) return null;
  return /[.!?]$/.test(first) ? first : `${first}.`;
}

const FOR_SALE_OPENERS = [
  "Now available at Edgeline Exports.",
  "Ready for its next owner.",
  "Presented by Edgeline Exports.",
  "A standout addition to our inventory.",
];

function pickOpener(slug: string): string {
  let hash = 0;
  for (const char of slug) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return FOR_SALE_OPENERS[hash % FOR_SALE_OPENERS.length];
}

export function captionSpecLines(vehicle: CaptionVehicle): string[] {
  const s = vehicle.specs;
  const lines: [string, string | undefined][] = [
    ["Engine", s.engine],
    ["Power", s.horsepower],
    ["Torque", s.torque],
    ["Transmission", s.transmission],
    ["Drivetrain", s.drivetrain],
    ["0–60 mph", s["0-60"]],
    ["Mileage", vehicle.mileage > 0 ? formatMileageBoth(vehicle.mileage) : undefined],
    ["Exterior", vehicle.color ?? undefined],
    ["Interior", s.interiorColor],
  ];
  return lines.filter(([, value]) => value && value.trim()).map(([label, value]) => `• ${label}: ${value!.trim()}`);
}

function limit(text: string): string {
  if (text.length <= INSTAGRAM_CAPTION_LIMIT) return text;
  return `${text.slice(0, INSTAGRAM_CAPTION_LIMIT - 1).trimEnd()}…`;
}

export function buildCaption(vehicle: CaptionVehicle, postType: PostType, options: CaptionOptions): string {
  const title = getVehicleTitle(vehicle);
  const hashtags = buildHashtags(vehicle, postType).join(" ");
  const contact = [options.website, options.phone].filter(Boolean).join(" · ");

  if (postType === "sold") {
    const summary = [vehicle.specs.engine, vehicle.specs.horsepower, vehicle.mileage > 0 ? formatMileageBoth(vehicle.mileage) : null]
      .filter(Boolean)
      .join(" · ");
    return limit(
      [
        `SOLD | ${title}`,
        "",
        "Another exceptional vehicle, successfully sold.",
        summary || null,
        "",
        "Congratulations to its new owner, and thank you for choosing Edgeline Exports.",
        "Searching for your next vehicle? Tell us what you're after and we'll source it for you.",
        contact,
        "",
        hashtags,
      ]
        .filter((line) => line !== null)
        .join("\n"),
    );
  }

  const specLines = captionSpecLines(vehicle);
  const price = options.showPrice && hasPublicPrice(vehicle) ? `Price: ${options.usdPerCad ? formatPriceBoth(vehicle.price, options.usdPerCad) : formatPrice(vehicle.price)}` : null;

  return limit(
    [
      `FOR SALE | ${title}`,
      "",
      openingFromDescription(vehicle.description) ?? pickOpener(vehicle.slug),
      ...(specLines.length > 0 ? ["", ...specLines] : []),
      ...(price ? ["", price] : []),
      "",
      "Available through Edgeline Exports, serving buyers across Canada and the US.",
      "Contact us for further information and availability.",
      contact,
      "",
      hashtags,
    ].join("\n"),
  );
}

export function countHashtags(caption: string): number {
  return (caption.match(new RegExp("(^|\\s)#[\\p{L}\\p{N}_]+", "gu")) ?? []).length;
}
