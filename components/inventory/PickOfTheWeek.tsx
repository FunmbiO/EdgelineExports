import Link from "next/link";
import type { Vehicle } from "@/types/vehicle";
import VehicleMedia from "@/components/inventory/VehicleMedia";
import { formatPrice, formatMileageBoth, formatPriceUsd } from "@/lib/format";
import { getUsdPerCad } from "@/lib/fx";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { getVehicleTitle, hasPublicPrice } from "@/lib/vehicle-specs";

/**
 * A single highlighted vehicle: a wide photograph with a ruled row beneath
 * (name, key facts, price, link). Used for Pick of the Week on the
 * inventory page and the featured car on the home page.
 */
export default async function PickOfTheWeek({
  vehicle,
  label,
  priority = true,
  bleed = false,
}: {
  vehicle: Vehicle;
  /** Defaults to "Pick of the Week". */
  label?: string;
  priority?: boolean;
  /** Photo spans the full page width instead of the content column. */
  bleed?: boolean;
}) {
  const [locale, usdPerCad] = await Promise.all([getLocale(), getUsdPerCad()]);
  const t = getDictionary(locale);
  const href = `/inventory/${vehicle.slug}`;
  const facts = [
    formatMileageBoth(vehicle.mileage),
    vehicle.color,
    vehicle.specs.engine,
    vehicle.specs.transmission,
  ].filter((fact): fact is string => typeof fact === "string" && fact.trim() !== "");

  return (
    <div>
      {vehicle.images.length > 0 && (
        <div className={bleed ? "mx-auto max-w-[1600px]" : ""}>
          <Link href={href} tabIndex={-1} aria-hidden="true" className="group relative block aspect-[4/3] overflow-hidden md:aspect-[21/9]">
            <VehicleMedia
              vehicle={vehicle}
              className="absolute inset-0"
              sizes={bleed ? "(min-width: 1600px) 1600px, 100vw" : "(min-width: 1320px) 1320px, 100vw"}
              priority={priority}
            />
          </Link>
        </div>
      )}

      <div className={bleed ? "site-wrap" : ""}>
        <div className="grid grid-cols-2 items-end gap-x-6 gap-y-4 border-b border-line py-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.6fr)_auto_auto] md:gap-x-12">
          <div className="col-span-2 md:col-span-1">
            <p className="ui-label">{label ?? t.inventory.pickOfWeek}</p>
            <h2 className="mt-1.5 font-serif text-[clamp(1.5rem,2.6vw,2.1rem)] font-light leading-[1.12] text-ink">
              <Link href={href} className="hover:underline hover:decoration-1 hover:underline-offset-4">
                {getVehicleTitle(vehicle)}
              </Link>
            </h2>
          </div>
          <div className="col-span-2 text-sm text-ink-muted md:col-span-1">
            <p>{facts.join(" · ")}</p>
            {vehicle.description && <p className="mt-1 line-clamp-2">{vehicle.description}</p>}
          </div>
          <div>
            <p className="whitespace-nowrap font-serif text-[clamp(1.5rem,2.6vw,2.1rem)] font-normal leading-none tabular-nums text-edgeline-red">
              {hasPublicPrice(vehicle) ? formatPrice(vehicle.price) : t.inventory.priceOnRequest}
            </p>
            {hasPublicPrice(vehicle) && (
              <p className="mt-1.5 text-xs tabular-nums text-ink-muted">≈ {formatPriceUsd(vehicle.price, usdPerCad)}</p>
            )}
          </div>
          <Link href={href} className="tlink justify-self-end md:justify-self-auto">
            {t.home.discover} →
          </Link>
        </div>
      </div>
    </div>
  );
}
