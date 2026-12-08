import type { Vehicle, VehicleSpecs } from "@/types/vehicle";

export type SpecKey =
  | "engine"
  | "horsepower"
  | "torque"
  | "transmission"
  | "drivetrain"
  | "0-60"
  | "topSpeed"
  | "fuelType"
  | "bodyStyle"
  | "doors"
  | "seats"
  | "interiorColor"
  | "condition"
  | "location";

export interface SpecField {
  key: SpecKey;
  label: string;
  placeholder?: string;
  // Facts about this individual car (never inferred from the model name,
  // never filled by AI).
  vehicleSpecific: boolean;
}

export const SPEC_FIELDS: SpecField[] = [
  { key: "engine", label: "Engine", placeholder: "4.0L Naturally Aspirated Flat-Six", vehicleSpecific: false },
  { key: "horsepower", label: "Horsepower", placeholder: "518 hp", vehicleSpecific: false },
  { key: "torque", label: "Torque", placeholder: "342 lb-ft", vehicleSpecific: false },
  { key: "transmission", label: "Transmission", placeholder: "7-Speed PDK", vehicleSpecific: false },
  { key: "drivetrain", label: "Drivetrain", placeholder: "RWD", vehicleSpecific: false },
  { key: "0-60", label: "0–60 mph", placeholder: "3.0 sec", vehicleSpecific: false },
  { key: "topSpeed", label: "Top Speed", placeholder: "184 mph", vehicleSpecific: false },
  { key: "fuelType", label: "Fuel Type", placeholder: "Gasoline", vehicleSpecific: false },
  { key: "bodyStyle", label: "Body Style", placeholder: "Coupe", vehicleSpecific: false },
  { key: "doors", label: "Doors", placeholder: "2", vehicleSpecific: false },
  { key: "seats", label: "Seats", placeholder: "2", vehicleSpecific: false },
  { key: "interiorColor", label: "Interior Colour", placeholder: "Black / Guards Red", vehicleSpecific: true },
  { key: "condition", label: "Condition", vehicleSpecific: true },
  { key: "location", label: "Vehicle Location", placeholder: "Moncton, NB", vehicleSpecific: true },
];

export const MANUFACTURER_SPEC_KEYS = SPEC_FIELDS.filter((f) => !f.vehicleSpecific).map((f) => f.key);

export const CONDITION_OPTIONS = [
  { value: "", label: "Not specified" },
  { value: "Used", label: "Used" },
  { value: "Certified Pre-Owned", label: "Certified Pre-Owned" },
  { value: "New", label: "New" },
] as const;

const SPEC_ORDER = new Map(SPEC_FIELDS.map((f, i) => [f.key as string, i]));

export function getOrderedSpecEntries(specs: VehicleSpecs): [string, string][] {
  return Object.entries(specs)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].trim() !== "")
    .sort(([a], [b]) => (SPEC_ORDER.get(a) ?? 99) - (SPEC_ORDER.get(b) ?? 99));
}

export function getVehicleTitle(vehicle: Pick<Vehicle, "year" | "make" | "model" | "trim">): string {
  return [vehicle.year, vehicle.make, vehicle.model, vehicle.trim]
    .filter((part) => part !== null && part !== undefined && String(part).trim() !== "")
    .join(" ");
}

export function getVehicleName(vehicle: Pick<Vehicle, "make" | "model" | "trim">): string {
  return [vehicle.make, vehicle.model, vehicle.trim].filter((part) => part && part.trim()).join(" ");
}

export function hasPublicPrice(vehicle: Pick<Vehicle, "price">): boolean {
  return Number.isFinite(vehicle.price) && vehicle.price > 0;
}

// Returns e.g. 518 from "518 hp" / "518HP" / "518 bhp"; null when the text
// doesn't contain a single clear number.
export function parseLeadingNumber(value: string | undefined): number | null {
  if (!value) return null;
  const match = value.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : null;
}
