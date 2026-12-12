import TrackedLink from "@/components/analytics/TrackedLink";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function DealerTeaser() {
  const t = getDictionary(await getLocale());
  const d = t.dealerTeaser;

  return (
    <section aria-labelledby="dealer-heading" className="bg-ink text-white dark:bg-paper">
      <div className="site-wrap site-section">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-24">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70 dark:text-ink-muted">{d.eyebrow}</p>
            <h2 id="dealer-heading" className="mt-3 max-w-[14ch] font-serif text-[clamp(2.2rem,5vw,3.8rem)] font-light leading-[1.02] tracking-[-0.01em] text-white dark:text-ink">
              {d.title}
            </h2>
            <p className="mt-6 max-w-[46ch] text-white/80 dark:text-ink-soft">{d.body}</p>
            <TrackedLink
              location="home_dealer"
              href="/dealer-services"
              className="btn mt-8 border-white text-white hover:bg-white hover:text-ink dark:border-ink dark:text-ink dark:hover:bg-ink dark:hover:text-surface"
            >
              {d.cta}
            </TrackedLink>
          </div>
          <ul className="border-t border-white/60 dark:border-ink">
            {d.points.map((point) => (
              <li key={point.title} className="border-b border-white/15 py-6 dark:border-line">
                <h3 className="font-serif text-[1.55rem] font-light leading-tight text-white dark:text-ink">{point.title}</h3>
                <p className="mt-2 max-w-[48ch] text-white/75 dark:text-ink-soft">{point.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
