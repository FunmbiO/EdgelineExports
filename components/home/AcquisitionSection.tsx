import TrackedLink from "@/components/analytics/TrackedLink";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

// The first thing after the hero: buying vehicles from people is most of the business.
export default async function AcquisitionSection() {
  const t = getDictionary(await getLocale());
  const a = t.acquisition;

  return (
    <section aria-labelledby="acquisition-heading" className="site-wrap site-section">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-24">
        <div>
          <p className="ui-label">{a.eyebrow}</p>
          <h2 id="acquisition-heading" className="site-h2 mt-3 max-w-[16ch]">
            {a.title}
          </h2>
          <p className="mt-6 max-w-[52ch] text-ink-soft sm:text-[17px]">{a.body}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-8">
            <TrackedLink location="home_acquisition" href="/sell-your-car#evaluate" className="btn btn-primary sm:min-w-[260px]">
              {a.cta}
            </TrackedLink>
            <TrackedLink location="home_acquisition" href="/sell-your-car" className="tlink self-start sm:self-auto">
              {a.howItWorks} →
            </TrackedLink>
          </div>
        </div>
        <div className="lg:pt-3">
          <h3 className="ui-label mb-3">{a.whoTitle}</h3>
          <ul className="border-t border-ink">
            {a.who.map((item) => (
              <li key={item} className="flex items-baseline gap-4 border-b border-line py-3.5 font-serif text-[1.3rem] font-light leading-snug text-ink sm:text-[1.45rem]">
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 -translate-y-1 rounded-full bg-edgeline-red" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
