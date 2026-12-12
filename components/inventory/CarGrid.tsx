import Link from "next/link";
import type { Vehicle } from "@/types/vehicle";
import CarCard from "@/components/inventory/CarCard";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function CarGrid({ vehicles, filtered = false }: { vehicles: Vehicle[]; filtered?: boolean }) {
  if (vehicles.length === 0) {
    const locale = await getLocale();
    const t = getDictionary(locale);
    // Nothing listed at all is normal for a business that mostly buys and
    // exports: say so, and point to the two things visitors can do instead.
    if (!filtered) {
      return (
        <div className="border-b border-t border-b-line border-t-ink py-10">
          <p className="font-serif text-[1.7rem] font-light leading-tight text-ink">{t.inventory.emptyTitle}</p>
          <p className="mt-2 max-w-[60ch] text-ink-muted">{t.inventory.emptyBody}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href="/source-a-car" className="btn">
              {t.inventory.emptySource}
            </Link>
            <Link href="/sell-your-car" className="btn btn-primary">
              {t.inventory.emptySell}
            </Link>
          </div>
        </div>
      );
    }
    return (
      <div className="border-b border-t border-b-line border-t-ink py-10">
        <p className="font-serif text-[1.7rem] font-light leading-tight text-ink">{t.inventory.noResults}</p>
        <p className="mt-2 max-w-[52ch] text-ink-muted">{t.inventory.noResultsSource}</p>
        <div className="mt-6 flex flex-wrap gap-4">
          <Link href="/source-a-car" className="btn btn-primary">
            {t.nav.sourceACar}
          </Link>
          <Link href="/inventory" className="btn">
            {t.inventory.showAll}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-14">
      {vehicles.map((vehicle) => (
        <CarCard key={vehicle.id} vehicle={vehicle} />
      ))}
    </div>
  );
}
