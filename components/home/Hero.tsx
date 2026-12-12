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
      <div className="site-wrap grid items-end gap-6 pb-10 pt-12 sm:pb-14 sm:pt-20 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:gap-16 lg:pb-20 lg:pt-28">
        <div className="fade-up">
          <p className="ui-label">{t.hero.eyebrow}</p>
          <h1
            id="hero-heading"
            className="mt-4 font-serif text-[clamp(3.2rem,8.4vw,7rem)] font-light leading-[0.96] tracking-[-0.02em] text-ink sm:mt-6"
          >
            {t.hero.titleLine1} <em className="font-light italic text-edgeline-red">{t.hero.titleHighlight}.</em>
          </h1>
        </div>
        <div className="fade-up">
          <p className="max-w-[40ch] text-base text-ink-soft sm:text-[17px]">{t.hero.description}</p>
          {/* Same order at every width: View Inventory, Sell Your Car, Source a Car. */}
          <div className="hero-links mt-3.5 flex flex-wrap gap-x-8">
            <TrackedLink location="hero" href="/inventory" className="tlink">
              {t.hero.viewInventory} →
            </TrackedLink>
            <TrackedLink location="hero" href="/sell-your-car" className="tlink">
              {t.hero.sellYourCar} →
            </TrackedLink>
            <TrackedLink location="hero" href="/source-a-car" className="tlink">
              {t.hero.sourceACar} →
            </TrackedLink>
          </div>
        </div>
      </div>

      {vehicle && <PickOfTheWeek vehicle={vehicle} label={t.home.featured} bleed />}
    </section>
  );
}
