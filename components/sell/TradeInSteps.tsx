import TrackedLink from "@/components/analytics/TrackedLink";
import type { Dictionary } from "@/lib/i18n/dictionary";

/**
 * The client's four-step trade-in explanation, with the tax qualification
 * always beside it. Used in short form on the home page and in full on the
 * Sell Your Car page.
 */
export default function TradeInSteps({
  t,
  compact = false,
  headingId,
  extra,
}: {
  t: Dictionary;
  compact?: boolean;
  headingId: string;
  extra?: React.ReactNode;
}) {
  const s = t.tradeIn;
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-24">
      <div>
        <p className="ui-label">{s.eyebrow}</p>
        <h2 id={headingId} className="site-h2 mt-3 max-w-[16ch]">
          {s.title}
        </h2>
        <p className="mt-5 max-w-[40ch] text-ink-soft">{s.intro}</p>
        {extra}
      </div>
      <div>
        <ol className="border-t border-ink">
          {s.steps.map((step, index) => (
            <li key={step.title} className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-4 border-b border-line py-6 sm:grid-cols-[4rem_minmax(0,1fr)]">
              <span aria-hidden="true" className="font-serif text-[2rem] font-light leading-none tabular-nums text-edgeline-red sm:text-[2.5rem]">
                {index + 1}
              </span>
              <div>
                <h3 className="text-[15px] font-semibold text-ink">{step.title}</h3>
                {!compact && <p className="mt-1.5 max-w-[56ch] text-ink-soft">{step.body}</p>}
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-6 font-serif text-[1.35rem] font-light italic leading-snug text-ink">{s.closing}</p>
        <p className="mt-5 max-w-[70ch] border-l-2 border-line pl-4 text-xs leading-relaxed text-ink-muted">{s.disclaimer}</p>
        {compact && (
          <TrackedLink location="home_trade_in" href="/sell-your-car" className="tlink mt-6">
            {s.learnMore} →
          </TrackedLink>
        )}
      </div>
    </div>
  );
}
