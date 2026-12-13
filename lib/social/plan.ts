import type { Vehicle } from "@/types/vehicle";
import { formatMileageBoth, formatPrice } from "@/lib/format";
import { slugify } from "@/lib/slug-utils";
import { CONTACT, SITE_DISPLAY_DOMAIN } from "@/lib/site";
import { hasPublicPrice } from "@/lib/vehicle-specs";
import {
  MAX_SLIDES,
  MIN_RECOMMENDED_SLIDES,
  type ImageTransform,
  type PostContent,
  type PostType,
  type Slide,
  type SlideKind,
  type SpecRow,
} from "@/lib/social/types";

export type PlanVehicle = Pick<
  Vehicle,
  "slug" | "year" | "make" | "model" | "trim" | "price" | "mileage" | "color" | "status" | "specs" | "images"
>;

export const DEFAULT_TRANSFORM: ImageTransform = { fit: "fill", zoom: 1, offsetX: 0, offsetY: 0 };

let slideCounter = 0;
export function newSlideId(): string {
  slideCounter += 1;
  return `slide-${Date.now().toString(36)}-${slideCounter}`;
}

export function buildSpecRows(vehicle: PlanVehicle): SpecRow[] {
  const s = vehicle.specs;
  const rows: [string, string | undefined | null][] = [
    ["Engine", s.engine],
    ["Power", s.horsepower],
    ["Torque", s.torque],
    ["Transmission", s.transmission],
    ["Drivetrain", s.drivetrain],
    ["0–60 mph", s["0-60"]],
    ["Mileage", vehicle.mileage > 0 ? formatMileageBoth(vehicle.mileage) : null],
    ["Exterior", vehicle.color],
  ];
  return rows
    .filter(([, value]) => value && value.trim())
    .map(([label, value]) => ({ label, value: value!.trim() }))
    .slice(0, 8);
}

export function defaultContent(vehicle: PlanVehicle, postType: PostType): PostContent {
  const sold = postType === "sold";
  return {
    postType,
    headline: sold ? "SOLD" : "FOR SALE",
    year: String(vehicle.year),
    make: vehicle.make,
    model: vehicle.model,
    trim: vehicle.trim ?? "",
    priceText: hasPublicPrice(vehicle) ? formatPrice(vehicle.price) : "",
    showPrice: !sold && hasPublicPrice(vehicle),
    showSlideNumbers: true,
    showModelOnPhotos: true,
    logoPosition: "top-left",
    backdrop: "brand",
    specRows: buildSpecRows(vehicle),
    closingEyebrow: sold ? "Sold" : "Available Now",
    closingHeadline: sold ? "Searching for your next exceptional vehicle?" : "Make it yours.",
    closingBody: sold
      ? "Tell us what you're after and we'll source it for you."
      : "Contact us for further information and availability.",
    website: SITE_DISPLAY_DOMAIN,
    contactLines: [CONTACT.phones[0], CONTACT.email],
  };
}

function photoSlide(kind: SlideKind, url: string): Slide {
  return { id: newSlideId(), kind, imageUrl: url, transform: { ...DEFAULT_TRANSFORM } };
}

/**
 * Cover (first photo) + one slide per further photo, in listing order. With
 * fewer than five photos, a specifications slide and a closing slide are
 * added so the carousel still reaches five — never by repeating a photo.
 */
export function buildDefaultSlides(
  vehicle: PlanVehicle,
  { includeSpecs, includeClosing }: { includeSpecs?: boolean; includeClosing?: boolean } = {},
): Slide[] {
  const urls = vehicle.images.map((img) => img.url).filter(Boolean);
  const slides: Slide[] = [];

  slides.push(
    urls[0]
      ? photoSlide("cover", urls[0])
      : { id: newSlideId(), kind: "cover", transform: { ...DEFAULT_TRANSFORM } },
  );
  for (const url of urls.slice(1)) {
    if (slides.length >= MAX_SLIDES - 2) break;
    slides.push(photoSlide("photo", url));
  }

  const hasSpecs = buildSpecRows(vehicle).length >= 2;
  const short = slides.length < MIN_RECOMMENDED_SLIDES;
  if (hasSpecs && (includeSpecs ?? short)) slides.push({ id: newSlideId(), kind: "specs", transform: { ...DEFAULT_TRANSFORM } });
  if (includeClosing ?? true) slides.push({ id: newSlideId(), kind: "closing", transform: { ...DEFAULT_TRANSFORM } });

  return slides.slice(0, MAX_SLIDES);
}

export function postFolderName(vehicle: Pick<Vehicle, "slug">, postType: PostType): string {
  return `${slugify(vehicle.slug) || "vehicle"}-${postType}`;
}

const KIND_FILE_LABEL: Record<SlideKind, string> = {
  cover: "cover",
  photo: "photo",
  specs: "specifications",
  closing: "contact",
};

export function slideFileName(slide: Slide, index: number): string {
  return `${String(index + 1).padStart(2, "0")}-${KIND_FILE_LABEL[slide.kind]}.jpg`;
}

// ------------------------------------------------------------------
// Photo placement
// ------------------------------------------------------------------

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Placement {
  /** Where the photo is drawn (may extend beyond the box; draw clipped to it). */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Scales the image to cover (fill) or fit inside the box, applies zoom, and
 * pans by offset within the overflow. Never distorts: one scale for both axes.
 */
export function placeImage(
  image: { width: number; height: number },
  box: Box,
  transform: ImageTransform,
): Placement {
  const scaleX = box.width / image.width;
  const scaleY = box.height / image.height;
  const base = transform.fit === "fill" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
  const zoom = Math.min(Math.max(transform.zoom, 1), 3);
  const width = image.width * base * zoom;
  const height = image.height * base * zoom;

  const overflowX = Math.max(0, width - box.width);
  const overflowY = Math.max(0, height - box.height);
  const clamp = (v: number) => Math.min(Math.max(v, -1), 1);

  return {
    x: box.x + (box.width - width) / 2 - (clamp(transform.offsetX) * overflowX) / 2,
    y: box.y + (box.height - height) / 2 - (clamp(transform.offsetY) * overflowY) / 2,
    width,
    height,
  };
}

/** Landscape photos default to "fit" (whole car visible); others fill the frame. */
export function suggestedFit(image: { width: number; height: number }, canvas: { width: number; height: number }): "fill" | "fit" {
  const imageRatio = image.width / image.height;
  const canvasRatio = canvas.width / canvas.height;
  return imageRatio / canvasRatio > 1.25 ? "fit" : "fill";
}
