import Link from "next/link";
import type { Vehicle } from "@/types/vehicle";
import PickOfTheWeek from "@/components/inventory/PickOfTheWeek";
import { INVENTORY_FILTERS } from "@/types/vehicle";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function Hero({ vehicle }: { vehicle?: Vehicle | null }) {
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <section aria-label={t.hero.eyebrow}>
      <div className="site-wrap grid items-end gap-6 pb-8 pt-12 sm:pb-12 sm:pt-20 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:gap-16 lg:pb-16 lg:pt-28">
        <div className="fade-up">
          <p className="ui-label">{t.hero.eyebrow}</p>
          <h1 className="mt-4 font-serif text-[clamp(3.2rem,8.4vw,7rem)] font-light leading-[0.96] tracking-[-0.02em] text-ink sm:mt-6">
            {t.hero.titleLine1} <em className="font-light italic text-edgeline-red">{t.hero.titleHighlight}.</em>
          </h1>
        </div>
        <div className="fade-up">
          <p className="max-w-[40ch] text-base text-ink-soft sm:text-[17px]">{t.hero.description}</p>
          <div className="mt-3.5 flex flex-wrap gap-x-8">
            <Link href="/inventory" className="tlink">
              {t.hero.viewInventory} →
            </Link>
            <Link href="/source-a-car" className="tlink">
              {t.hero.sourceACar} →
            </Link>
          </div>
        </div>
      </div>

      {vehicle && <PickOfTheWeek vehicle={vehicle} label={t.home.featured} bleed />}

      {/* A plain GET form onto the inventory page's existing filters. */}
      <div className="site-wrap">
        <form
          action="/inventory"
          method="get"
          className="grid items-end gap-5 border-b border-line py-7 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-12"
        >
          <label className="block min-w-0">
            <span className="ui-label mb-1.5 block">{t.home.browse}</span>
            <select name="filter" defaultValue="available" className="field cursor-pointer">
              {INVENTORY_FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {t.inventoryFilters[filter.value]}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-primary sm:min-w-[220px]">
            {t.home.searchInventory}
          </button>
        </form>
      </div>
    </section>
  );
}
