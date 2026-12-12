import Link from "next/link";
import type { Vehicle } from "@/types/vehicle";
import CarGrid from "@/components/inventory/CarGrid";
import TrackedLink from "@/components/analytics/TrackedLink";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

// Inventory is the secondary side of the business, so it sits lower on the
// page. With nothing listed it says so plainly instead of hiding.
export default async function CollectionSection({ vehicles, total }: { vehicles: Vehicle[]; total: number }) {
  const t = getDictionary(await getLocale());
  const h = t.homeInventory;

  return (
    <section aria-labelledby="collection-heading" className="bg-paper">
      <div className="site-wrap site-section">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 sm:mb-12">
          <div>
            <p className="ui-label mb-2.5">{h.label}</p>
            <h2 id="collection-heading" className="site-h2">
              {vehicles.length ? h.title : h.emptyTitle}
            </h2>
          </div>
          {vehicles.length > 0 && (
            <p className="text-sm text-ink-muted">
              {t.home.showing.replace("{shown}", String(vehicles.length)).replace("{total}", String(total))}
            </p>
          )}
        </div>

        {vehicles.length ? (
          <>
            <CarGrid vehicles={vehicles} />
            <p className="mt-8 sm:mt-10">
              <Link href="/inventory" className="tlink">
                {t.home.viewAll.replace("{total}", String(total))} →
              </Link>
            </p>
          </>
        ) : (
          <div className="grid gap-6 border-t border-ink pt-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end lg:gap-24">
            <p className="max-w-[56ch] text-ink-soft sm:text-[17px]">{h.emptyBody}</p>
            <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
              <TrackedLink location="home_inventory_empty" href="/source-a-car" className="btn">
                {h.emptyCta}
              </TrackedLink>
              <TrackedLink location="home_inventory_empty" href="/sell-your-car" className="btn btn-primary">
                {t.nav.sellYourCar}
              </TrackedLink>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
