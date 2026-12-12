import TrackedLink from "@/components/analytics/TrackedLink";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

/** Company overview, then the wholesale and export side of the business. Client wording. */
export default async function OverviewSection() {
  const t = getDictionary(await getLocale());
  const o = t.overview;
  const x = t.exports;

  return (
    <section aria-labelledby="overview-heading" className="site-wrap site-section">
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-24">
        <div>
          <p className="ui-label">{o.eyebrow}</p>
          <h2 id="overview-heading" className="site-h2 mt-3 max-w-[14ch]">
            {o.title}
          </h2>
        </div>
        <div className="space-y-5 text-ink-soft sm:text-[17px]">
          <p>{o.paragraph1}</p>
          <p>{o.paragraph2}</p>
          <TrackedLink location="home_overview" href="/about" className="tlink">
            {o.cta} →
          </TrackedLink>
        </div>
      </div>

      <div className="mt-16 grid gap-6 border-t border-ink pt-8 sm:mt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-24">
        <div>
          <p className="ui-label">{x.eyebrow}</p>
          <h3 className="mt-3 max-w-[22ch] font-serif text-[clamp(1.7rem,3.4vw,2.6rem)] font-light leading-[1.08] text-ink">{x.title}</h3>
        </div>
        <div>
          <p className="max-w-[52ch] text-ink-soft sm:text-[17px]">{x.body}</p>
          <TrackedLink location="home_exports" href="/wholesale-and-exports" className="tlink mt-5">
            {x.cta} →
          </TrackedLink>
        </div>
      </div>
    </section>
  );
}
