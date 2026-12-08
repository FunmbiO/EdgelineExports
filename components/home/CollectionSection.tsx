import Link from "next/link";
import type { Vehicle } from "@/types/vehicle";
import CarGrid from "@/components/inventory/CarGrid";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function CollectionSection({ vehicles, total }: { vehicles: Vehicle[]; total: number }) {
  if (vehicles.length === 0) return null;

  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <section aria-labelledby="collection-heading" className="bg-paper">
      <div className="site-wrap site-section">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 sm:mb-12">
          <div>
            <p className="ui-label mb-2.5">{t.home.collectionLabel}</p>
            <h2 id="collection-heading" className="site-h2">
              {t.home.collectionTitle}
            </h2>
          </div>
          <p className="text-sm text-ink-muted">
            {t.home.showing.replace("{shown}", String(vehicles.length)).replace("{total}", String(total))}
          </p>
        </div>
        <CarGrid vehicles={vehicles} />
        <p className="mt-8 sm:mt-10">
          <Link href="/inventory" className="tlink">
            {t.home.viewAll.replace("{total}", String(total))} →
          </Link>
        </p>
      </div>
    </section>
  );
}
