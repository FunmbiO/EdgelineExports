import Link from "next/link";
import type { Vehicle } from "@/types/vehicle";
import VehicleMedia from "@/components/inventory/VehicleMedia";
import StatusTag from "@/components/inventory/StatusTag";
import { formatPrice, formatMileageBoth, formatPriceUsd } from "@/lib/format";
import { getUsdPerCad } from "@/lib/fx";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { hasPublicPrice } from "@/lib/vehicle-specs";

export default async function CarCard({ vehicle }: { vehicle: Vehicle }) {
  const isSold = vehicle.status === "sold";
  const [locale, usdPerCad] = await Promise.all([getLocale(), getUsdPerCad()]);
  const t = getDictionary(locale);
  const name = [vehicle.model, vehicle.trim].filter(Boolean).join(" ");
  const status = isSold
    ? t.inventoryFilters.sold
    : vehicle.status === "reserved"
      ? t.inventory.reserved
      : t.inventoryFilters.available;

  return (
    <Link href={`/inventory/${vehicle.slug}`} className="group block text-ink">
      <div className="relative aspect-[4/3] overflow-hidden">
        <VehicleMedia vehicle={vehicle} className="absolute inset-0" />
        <StatusTag vehicle={vehicle} />
      </div>

      <div className="pt-4">
        <h3>
          <span className="ui-label block">
            {vehicle.year} · {vehicle.make}
          </span>{" "}
          <span className="grow-underline mt-1.5 inline pb-0.5 font-serif text-[clamp(1.35rem,2vw,1.7rem)] font-normal leading-[1.2]">
            {name}
          </span>
        </h3>
        <p className="mt-2 text-sm text-ink-muted">
          {formatMileageBoth(vehicle.mileage)}
          {vehicle.color ? ` · ${vehicle.color}` : ""}
        </p>

        <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-line pt-3">
          <div>
            <p
              className={`font-serif text-[1.3rem] font-normal tabular-nums ${
                isSold ? "text-ink-muted line-through" : "text-edgeline-red"
              }`}
            >
              {hasPublicPrice(vehicle) ? formatPrice(vehicle.price) : t.inventory.priceOnRequest}
            </p>
            {hasPublicPrice(vehicle) && !isSold && (
              <p className="mt-0.5 text-xs tabular-nums text-ink-muted">≈ {formatPriceUsd(vehicle.price, usdPerCad)}</p>
            )}
          </div>
          <span className="text-[11px] uppercase tracking-[0.18em] text-ink-muted">{status}</span>
        </div>
      </div>
    </Link>
  );
}
