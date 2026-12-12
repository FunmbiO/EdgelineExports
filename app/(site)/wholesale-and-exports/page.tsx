import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import TrackedLink from "@/components/analytics/TrackedLink";
import JsonLd from "@/components/seo/JsonLd";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { serviceJsonLd } from "@/lib/seo/json-ld";

export const metadata: Metadata = buildPageMetadata({
  title: "Automotive Wholesale & Vehicle Exports | Edgeline Exports",
  absoluteTitle: true,
  description:
    "Edgeline Exports buys vehicles across Canada and moves them through established wholesale and export channels to buyers throughout Canada and the United States.",
  path: "/wholesale-and-exports",
});

// Built only from the client's own description. No destinations, logistics,
// customs or timelines: none are confirmed.
export default async function WholesaleExportsPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const w = t.wholesalePage;

  return (
    <div className="bg-surface">
      <JsonLd
        data={serviceJsonLd({
          name: "Automotive wholesale and vehicle exports",
          serviceType: "Automotive wholesale",
          description:
            "Vehicles acquired from private sellers and dealerships across Canada, moved through wholesale and export channels to buyers in Canada and the United States.",
          path: "/wholesale-and-exports",
        })}
      />
      <PageHeader
        label={w.label}
        crumbs={[{ name: t.footer.home, path: "/" }, { name: w.label, path: "/wholesale-and-exports" }]}
        title={w.title}
        subtitle={w.subtitle}
        actions={
          <TrackedLink location="wholesale_hero" href="/contact?topic=wholesale_buyer" className="btn btn-primary sm:min-w-[240px]">
            {w.partnersCta}
          </TrackedLink>
        }
      />

      <section aria-labelledby="flow-heading" className="site-wrap site-section">
        <p className="ui-label">{w.flowEyebrow}</p>
        <h2 id="flow-heading" className="site-h2 mt-3 max-w-[18ch]">
          {w.flowTitle}
        </h2>
        <ol className="mt-10 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {w.flow.map((step, index) => (
            <li key={step.title} className="relative border-t border-ink pt-5">
              <span aria-hidden="true" className="font-serif text-[2.6rem] font-light leading-none tabular-nums text-edgeline-red">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-4 font-serif text-[1.5rem] font-light leading-tight text-ink">{step.title}</h3>
              <p className="mt-2 text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="partners-heading" className="bg-paper">
        <div className="site-wrap site-section">
          <div className="grid gap-8 lg:grid-cols-2 lg:gap-24">
            <div>
              <p className="ui-label">{w.partnersEyebrow}</p>
              <h2 id="partners-heading" className="site-h2 mt-3 max-w-[16ch]">
                {w.partnersTitle}
              </h2>
            </div>
            <div>
              <p className="max-w-[52ch] text-ink-soft sm:text-[17px]">{w.partnersBody}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <TrackedLink location="wholesale_partners" href="/contact?topic=wholesale_buyer" className="btn btn-primary sm:min-w-[220px]">
                  {w.partnersCta}
                </TrackedLink>
                <TrackedLink location="wholesale_partners" href="/sell-your-car" className="btn sm:min-w-[220px]">
                  {w.sellCta}
                </TrackedLink>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="values-heading" className="site-wrap site-section">
        <h2 id="values-heading" className="ui-label">
          {w.valuesEyebrow}
        </h2>
        <dl className="mt-6 grid gap-x-10 gap-y-8 sm:grid-cols-3">
          {w.values.map((value) => (
            <div key={value.title} className="border-t border-ink pt-5">
              <dt className="font-serif text-[1.6rem] font-light text-ink">{value.title}</dt>
              <dd className="mt-2 text-ink-soft">{value.body}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
