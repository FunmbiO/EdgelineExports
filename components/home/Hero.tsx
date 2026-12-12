import type { Vehicle } from "@/types/vehicle";
import PickOfTheWeek from "@/components/inventory/PickOfTheWeek";
import TrackedLink from "@/components/analytics/TrackedLink";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function Hero({ vehicle }: { vehicle?: Vehicle | null }) {
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <section aria-labelledby="hero-heading">
      <div className="site-wrap grid items-end gap-8 pb-10 pt-12 sm:pb-14 sm:pt-20 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-16 lg:pb-20 lg:pt-28">
        <div className="fade-up">
          <p className="ui-label">{t.hero.eyebrow}</p>
          <h1
            id="hero-heading"
            className="mt-4 font-serif text-[clamp(2.9rem,7.6vw,6.4rem)] font-light leading-[0.98] tracking-[-0.02em] text-ink sm:mt-6"
          >
            {t.hero.titleLine1} <em className="font-light italic text-edgeline-red">{t.hero.titleHighlight}.</em>
          </h1>
        </div>
        <div className="fade-up">
          <p className="max-w-[42ch] text-base text-ink-soft sm:text-[17px]">{t.hero.description}</p>
        </div>
      </div>

      {/* Order is fixed at every width: View Inventory, Sell Your Car, Source a Car. Selling is the business, so it's the filled button. */}
      <div className="site-wrap">
        <div className="grid grid-cols-1 gap-3 border-b border-line pb-10 sm:grid-cols-3 sm:gap-4 sm:pb-14 lg:max-w-[880px]">
          <TrackedLink location="hero" href="/inventory" className="btn min-h-[52px]">
            {t.hero.viewInventory}
          </TrackedLink>
          <TrackedLink location="hero" href="/sell-your-car" className="btn btn-primary min-h-[52px]">
            {t.hero.sellYourCar}
          </TrackedLink>
          <TrackedLink location="hero" href="/source-a-car" className="btn min-h-[52px]">
            {t.hero.sourceACar}
          </TrackedLink>
        </div>
      </div>

      {vehicle && <PickOfTheWeek vehicle={vehicle} label={t.home.featured} bleed />}
    </section>
  );
}
