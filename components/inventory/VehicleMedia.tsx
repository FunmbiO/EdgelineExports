import Image from "next/image";
import type { Vehicle } from "@/types/vehicle";
import { vehicleImageAlt } from "@/lib/seo/vehicle";
import { getVehicleTitle } from "@/lib/vehicle-specs";

export default function VehicleMedia({
  vehicle,
  className = "",
  sizes = "(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw",
  priority = false,
}: {
  vehicle: Pick<Vehicle, "make" | "model" | "year" | "trim" | "images">;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const primaryImage = vehicle.images[0];

  if (primaryImage) {
    return (
      <div className={`overflow-hidden bg-placeholder ${className}`}>
        <Image
          src={primaryImage.url}
          alt={vehicleImageAlt(vehicle, 0, 1, primaryImage.alt)}
          fill
          sizes={sizes}
          priority={priority}
          className="zoom-img object-cover"
        />
      </div>
    );
  }

  // No photograph yet: a quiet frame with the car's name as a caption.
  return (
    <div className={`overflow-hidden bg-placeholder ${className}`}>
      <p className="absolute bottom-0 left-0 px-4 py-3.5 text-[11px] font-medium uppercase tracking-[0.14em] text-ink-soft">
        {getVehicleTitle(vehicle)}
      </p>
    </div>
  );
}
