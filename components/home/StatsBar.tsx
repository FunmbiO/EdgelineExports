import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

// 2×2 on phones, one row from md. Rules are per cell so the grid lines stay
// correct in both layouts.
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
    { value: "340+", label: t.stats.carsSold },
    { value: "98%", label: t.stats.satisfaction },
    { value: t.stats.avgTurnaroundValue, label: t.stats.avgTurnaround },
    { value: "$52M", label: t.stats.volume },
  ];

  return (
    <section className="bg-surface">
      <div className="site-wrap">
        <div className="grid grid-cols-2 border-b border-line md:grid-cols-4">
          {STATS.map((stat, index) => (
            <div
              key={stat.label}
              className={`border-line py-8 sm:py-12 lg:py-14 ${CELL[index]}`}
            >
              <p className="font-serif text-[clamp(2.2rem,5vw,4rem)] font-light leading-none tabular-nums text-ink">
                {stat.value}
              </p>
              <p className="ui-label mt-3">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
