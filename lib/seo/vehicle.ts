import type { Vehicle } from "@/types/vehicle";
import { formatMileage, formatPrice } from "@/lib/format";
import { PRICE_CURRENCY, absoluteUrl } from "@/lib/site";
import { isValidVin, normalizeVin } from "@/lib/vin";
import { ORGANIZATION_ID, type JsonLd } from "@/lib/seo/json-ld";
import { truncateDescription } from "@/lib/seo/metadata";
import { getVehicleTitle, hasPublicPrice, parseLeadingNumber } from "@/lib/vehicle-specs";

export function vehiclePath(vehicle: Pick<Vehicle, "slug">): string {
  return `/inventory/${vehicle.slug}`;
}

/** Page <title> without the site suffix (the root template adds it). */
export function buildVehiclePageTitle(vehicle: Vehicle): string {
  const title = getVehicleTitle(vehicle);
  if (vehicle.status === "sold") return `${title} – Sold`;
  if (vehicle.status === "reserved") return `${title} – Reserved`;
  return `${title} for Sale`;
}

function keySpecs(vehicle: Vehicle): string[] {
  const facts: string[] = [];
  if (vehicle.mileage > 0) facts.push(formatMileage(vehicle.mileage));
  if (vehicle.color) facts.push(vehicle.color);
  if (vehicle.specs.engine) facts.push(vehicle.specs.engine);
  else if (vehicle.specs.horsepower) facts.push(vehicle.specs.horsepower);
  if (vehicle.specs.transmission) facts.push(vehicle.specs.transmission);
  return facts;
}

export function buildVehicleMetaDescription(vehicle: Vehicle): string {
  const title = getVehicleTitle(vehicle);
  const facts = keySpecs(vehicle);
  const factText = facts.length > 0 ? ` (${facts.join(", ")})` : "";

  if (vehicle.status === "sold") {
    return truncateDescription(
      `This ${title}${factText} has been sold by Edgeline Exports. Browse similar vehicles, or let us source one for you.`,
    );
  }

  const price = hasPublicPrice(vehicle) ? ` ${formatPrice(vehicle.price)}.` : "";
  const location = vehicle.specs.location ? ` Located in ${vehicle.specs.location}.` : "";
  const availability = vehicle.status === "reserved" ? " Currently reserved." : "";
  return truncateDescription(
    `Explore this ${title} for sale at Edgeline Exports${factText}.${price}${availability}${location} Photos and specifications for buyers across Canada & the US.`,
  );
}

const GENERIC_ALT = /^(image|photo|img|picture)?\s*\d*$/i;

/** Descriptive alt text; keeps a custom alt the admin wrote, replaces generic ones. */
export function vehicleImageAlt(
  vehicle: Pick<Vehicle, "year" | "make" | "model" | "trim">,
  index: number,
  total: number,
  existingAlt?: string,
): string {
  const title = getVehicleTitle(vehicle);
  const nameOnly = `${vehicle.make} ${vehicle.model}`.trim().toLowerCase();
  const alt = existingAlt?.trim();
  if (alt && !GENERIC_ALT.test(alt) && alt.toLowerCase() !== nameOnly) return alt;
  return total > 1 ? `${title} – photo ${index + 1} of ${total}` : title;
}

const AVAILABILITY: Record<Vehicle["status"], string> = {
  available: "https://schema.org/InStock",
  reserved: "https://schema.org/LimitedAvailability",
  sold: "https://schema.org/SoldOut",
  draft: "https://schema.org/OutOfStock",
};

const CONDITION: Record<string, string> = {
  new: "https://schema.org/NewCondition",
  used: "https://schema.org/UsedCondition",
  "certified pre-owned": "https://schema.org/UsedCondition",
};

function driveWheelConfiguration(drivetrain: string | undefined): string | undefined {
  if (!drivetrain) return undefined;
  const d = drivetrain.toLowerCase();
  if (/\b(awd|all[- ]wheel)/.test(d)) return "https://schema.org/AllWheelDriveConfiguration";
  if (/\b(4wd|4x4|four[- ]wheel)/.test(d)) return "https://schema.org/FourWheelDriveConfiguration";
  if (/\b(rwd|rear[- ]wheel)/.test(d)) return "https://schema.org/RearWheelDriveConfiguration";
  if (/\b(fwd|front[- ]wheel)/.test(d)) return "https://schema.org/FrontWheelDriveConfiguration";
  return drivetrain;
}

function integerOrUndefined(value: string | undefined): number | undefined {
  const n = parseLeadingNumber(value);
  return n !== null && Number.isInteger(n) && n > 0 && n < 20 ? n : undefined;
}

/**
 * schema.org Car (a Vehicle and a Product). Only facts stored on the listing
 * are emitted — nothing is inferred — so it always matches the visible page.
 */
export function buildVehicleJsonLd(vehicle: Vehicle): JsonLd {
  const url = absoluteUrl(vehiclePath(vehicle));
  const title = getVehicleTitle(vehicle);
  const specs = vehicle.specs;
  const condition = specs.condition ? CONDITION[specs.condition.toLowerCase()] : undefined;
  const horsepower = parseLeadingNumber(specs.horsepower);

  const engine =
    specs.engine || horsepower || specs.fuelType
      ? {
          "@type": "EngineSpecification",
          name: specs.engine,
          fuelType: specs.fuelType,
          ...(horsepower
            ? { enginePower: { "@type": "QuantitativeValue", value: horsepower, unitCode: "BHP" } }
            : {}),
          ...(specs.torque
            ? { torque: { "@type": "QuantitativeValue", unitText: specs.torque } }
            : {}),
        }
      : undefined;

  const images = vehicle.images.map((img, index) => ({
    "@type": "ImageObject",
    contentUrl: img.url,
    url: img.url,
    caption: vehicleImageAlt(vehicle, index, vehicle.images.length, img.alt),
  }));

  return {
    "@context": "https://schema.org",
    "@type": "Car",
    "@id": `${url}#vehicle`,
    name: title,
    url,
    description: vehicle.description || buildVehicleMetaDescription(vehicle),
    ...(images.length > 0 ? { image: images } : {}),
    brand: { "@type": "Brand", name: vehicle.make },
    manufacturer: { "@type": "Organization", name: vehicle.make },
    model: vehicle.model,
    vehicleConfiguration: vehicle.trim ?? undefined,
    vehicleModelDate: String(vehicle.year),
    // Mileage 0 means "not recorded", so it is left out rather than claiming a new car.
    mileageFromOdometer:
      vehicle.mileage > 0
        ? {
            "@type": "QuantitativeValue",
            value: vehicle.mileage,
            unitCode: "KMT", // kilometres
          }
        : undefined,
    color: vehicle.color ?? undefined,
    vehicleIdentificationNumber: specs.vin && isValidVin(specs.vin) ? normalizeVin(specs.vin) : undefined,
    vehicleInteriorColor: specs.interiorColor,
    vehicleTransmission: specs.transmission,
    driveWheelConfiguration: driveWheelConfiguration(specs.drivetrain),
    vehicleEngine: engine,
    fuelType: specs.fuelType,
    bodyType: specs.bodyStyle,
    numberOfDoors: integerOrUndefined(specs.doors),
    seatingCapacity: integerOrUndefined(specs.seats),
    itemCondition: condition,
    ...(hasPublicPrice(vehicle)
      ? {
          offers: {
            "@type": "Offer",
            url,
            price: vehicle.price,
            priceCurrency: PRICE_CURRENCY,
            availability: AVAILABILITY[vehicle.status],
            itemCondition: condition,
            seller: { "@id": ORGANIZATION_ID },
          },
        }
      : {}),
  };
}
