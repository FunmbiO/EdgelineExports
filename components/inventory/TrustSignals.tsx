import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function TrustSignals({ layout = "columns" }: { layout?: "columns" | "list" }) {
  const locale = await getLocale();
  const t = getDictionary(locale);

  const SIGNALS = [
    { title: t.trustSignals.inspectionTitle, description: t.trustSignals.inspectionDescription },
    { title: t.trustSignals.historyTitle, description: t.trustSignals.historyDescription },
    { title: t.trustSignals.deliveryTitle, description: t.trustSignals.deliveryDescription },
  ];

  return (
    <dl className={layout === "list" ? "" : "grid gap-x-10 gap-y-8 sm:grid-cols-3 lg:gap-x-14"}>
      {SIGNALS.map((signal, index) => (
        <div
          key={signal.title}
          className={
            layout === "list"
              ? `border-t py-[22px] ${index === 0 ? "border-ink" : "border-line"}`
              : "border-t border-ink pt-5"
          }
        >
          <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-ink">{signal.title}</dt>
          <dd className="mt-2 max-w-[46ch] text-ink-soft">{signal.description}</dd>
        </div>
      ))}
    </dl>
  );
}
