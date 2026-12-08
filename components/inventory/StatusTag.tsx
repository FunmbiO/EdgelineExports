import type { Vehicle } from "@/types/vehicle";

export function getStatusTag(vehicle: Pick<Vehicle, "status" | "badge">) {
  if (vehicle.status === "sold") return { label: "Sold", tone: "muted" as const };
  if (vehicle.status === "reserved") return { label: "Reserved", tone: "muted" as const };
  if (vehicle.badge) return { label: vehicle.badge, tone: "accent" as const };
  return null;
}

export default function StatusTag({ vehicle }: { vehicle: Pick<Vehicle, "status" | "badge"> }) {
  const tag = getStatusTag(vehicle);
  if (!tag) return null;

  return (
    <span
      className={`absolute left-0 top-0 z-[1] bg-surface px-3.5 py-[7px] text-[11px] font-semibold uppercase leading-none tracking-[0.18em] ${
        tag.tone === "accent" ? "text-edgeline-red" : "text-ink"
      }`}
    >
      {tag.label}
    </span>
  );
}
