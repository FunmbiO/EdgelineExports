import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { BUSINESS_STATS } from "@/lib/site";

// 2×2 on phones, one row from md. Rules are per cell so the grid lines stay
// correct in both layouts. Figures come from the client (lib/site.ts).
const CELL = [
  "border-b md:border-b-0",
  "border-b border-l pl-5 sm:pl-7 md:border-b-0",
  "md:border-l md:pl-7",
  "border-l pl-5 sm:pl-7",
];

export default async function StatsBar() {
  const locale = await getLocale();
  const t = getDictionary(locale);

  const STATS = [
    { value: BUSINESS_STATS.vehiclesSold, label: t.stats.carsSold },
    { value: BUSINESS_STATS.volume, label: t.stats.volume },
    { value: t.stats.turnaroundValue, label: t.stats.turnaround },
    { value: t.stats.marketsValue, label: t.stats.markets },
  ];

  return (
    <section aria-label={t.stats.label} className="bg-surface">
      <div className="site-wrap">
        <dl className="grid grid-cols-2 border-b border-line md:grid-cols-4">
          {STATS.map((stat, index) => (
            <div key={stat.label} className={`flex flex-col-reverse border-line py-8 sm:py-12 lg:py-14 ${CELL[index]}`}>
              <dt className="ui-label mt-3">{stat.label}</dt>
              <dd className="font-serif text-[clamp(2rem,5vw,4rem)] font-light leading-none tabular-nums text-ink">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
