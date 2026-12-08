import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

// 2×2 on phones, one row from md. Borders are per cell so the grid lines
// stay correct in both layouts (divide-x would draw a stray line at the
// start of the second row on phones).
const CELL_BORDERS = [
  "border-b border-r md:border-b-0",
  "border-b md:border-b-0 md:border-r",
  "border-r",
  "",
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
    <section className="border-b border-theme-border bg-surface">
      <div className="mx-auto grid max-w-7xl grid-cols-2 px-4 md:grid-cols-4 md:px-8">
        {STATS.map((stat, index) => (
          <div key={stat.label} className={`px-2 py-10 text-center border-theme-border ${CELL_BORDERS[index]}`}>
            <p className="font-display text-4xl text-surface-foreground md:text-5xl">
              <span className="text-edgeline-red">{stat.value.slice(0, 1)}</span>
              {stat.value.slice(1)}
            </p>
            <p className="mt-2 font-condensed text-xs uppercase tracking-wider text-surface-foreground/60">
              {stat.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
