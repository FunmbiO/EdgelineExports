import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

// Only statements the business has confirmed. (The earlier inspection,
// verified-history and delivery claims were removed: none were confirmed.)
export default async function TrustSignals({ layout = "columns" }: { layout?: "columns" | "list" }) {
  const locale = await getLocale();
  const t = getDictionary(locale);

  const SIGNALS = [
    { title: t.trustSignals.askTitle, description: t.trustSignals.askDescription },
    { title: t.trustSignals.sellTitle, description: t.trustSignals.sellDescription, href: "/sell-your-car" },
    { title: t.trustSignals.marketsTitle, description: t.trustSignals.marketsDescription },
  ];

  return (
    <dl className={layout === "list" ? "" : "grid gap-x-10 gap-y-8 sm:grid-cols-3 lg:gap-x-14"}>
      {SIGNALS.map((signal, index) => (
        <div
          key={signal.title}
          className={layout === "list" ? `border-t py-[22px] ${index === 0 ? "border-ink" : "border-line"}` : "border-t border-ink pt-5"}
        >
          <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-ink">
            {signal.href ? (
              <Link href={signal.href} className="hover:underline hover:underline-offset-4">
                {signal.title}
              </Link>
            ) : (
              signal.title
            )}
          </dt>
          <dd className="mt-2 max-w-[46ch] text-ink-soft">{signal.description}</dd>
        </div>
      ))}
    </dl>
  );
}
