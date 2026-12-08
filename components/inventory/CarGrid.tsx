import Link from "next/link";
import type { Vehicle } from "@/types/vehicle";
import CarCard from "@/components/inventory/CarCard";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function CarGrid({ vehicles, filtered = false }: { vehicles: Vehicle[]; filtered?: boolean }) {
  if (vehicles.length === 0) {
    const locale = await getLocale();
    const t = getDictionary(locale);
    return (
      <div className="border border-dashed border-theme-border px-6 py-16 text-center">
        <p className="font-body text-surface-foreground/80">{t.inventory.noResults}</p>
        <p className="mx-auto mt-2 max-w-md font-body text-sm text-surface-foreground/60">{t.inventory.noResultsSource}</p>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {filtered && (
            <Link
              href="/inventory"
              className="inline-flex min-h-[44px] items-center border border-surface-foreground/30 px-6 font-condensed text-sm uppercase tracking-wider text-surface-foreground transition-colors hover:border-edgeline-red hover:text-edgeline-red"
            >
              {t.inventory.showAll}
            </Link>
          )}
          <Link
            href="/source-a-car"
            className="inline-flex min-h-[44px] items-center bg-edgeline-red px-6 font-condensed text-sm uppercase tracking-wider text-edgeline-white transition-colors hover:bg-edgeline-red-dark"
          >
            {t.nav.sourceACar}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="grid gap-5"
      style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(300px, 100%), 1fr))" }}
    >
      {vehicles.map((vehicle) => (
        <CarCard key={vehicle.id} vehicle={vehicle} />
      ))}
    </div>
  );
}
