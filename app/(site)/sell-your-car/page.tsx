import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import SellYourCarForm from "@/components/forms/SellYourCarForm";
import TradeInSteps from "@/components/sell/TradeInSteps";
import Faq from "@/components/sell/Faq";
import TrackedLink from "@/components/analytics/TrackedLink";
import JsonLd from "@/components/seo/JsonLd";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { faqJsonLd, serviceJsonLd } from "@/lib/seo/json-ld";

export const metadata: Metadata = buildPageMetadata({
  title: "Sell Your Car in Canada | Edgeline Exports",
  absoluteTitle: true,
  description:
    "Sell your car to Edgeline Exports. We buy all makes and models across Canada. Get your vehicle evaluated before you accept a dealership's trade-in offer.",
  path: "/sell-your-car",
});

export default async function SellYourCarPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const p = t.sellPage;

  return (
    <div className="bg-surface">
      <JsonLd
        data={[
          serviceJsonLd({
            name: "Vehicle purchasing from private owners",
            serviceType: "Vehicle acquisition",
            description: "Edgeline Exports buys vehicles of all makes and models from private owners across Canada, including vehicles being considered for a dealership trade-in.",
            path: "/sell-your-car",
          }),
          faqJsonLd(p.faq),
        ]}
      />
      <PageHeader
        label={p.label}
        crumbs={[{ name: t.footer.home, path: "/" }, { name: p.label, path: "/sell-your-car" }]}
        title={p.title}
        subtitle={p.subtitle}
        actions={
          <TrackedLink location="sell_hero" href="#evaluate" className="btn btn-primary sm:min-w-[260px]">
            {p.cta}
          </TrackedLink>
        }
      />

      <section aria-labelledby="who-heading" className="site-wrap site-section">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-24">
          <div>
            <p className="ui-label">{p.whoEyebrow}</p>
            <h2 id="who-heading" className="site-h2 mt-3 max-w-[14ch]">
              {p.whoTitle}
            </h2>
            <p className="mt-5 max-w-[40ch] text-ink-soft">{p.whoIntro}</p>
          </div>
          <ul className="grid border-t border-ink sm:grid-cols-2 sm:gap-x-10">
            {p.who.map((item) => (
              <li key={item} className="flex items-baseline gap-4 border-b border-line py-4 text-[17px] text-ink">
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 -translate-y-0.5 rounded-full bg-edgeline-red" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="process-heading" className="bg-paper">
        <div className="site-wrap site-section">
          <p className="ui-label">{p.processEyebrow}</p>
          <h2 id="process-heading" className="site-h2 mt-3">
            {p.processTitle}
          </h2>
          <ol className="mt-10 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {p.process.map((step, index) => (
              <li key={step.title} className="border-t border-ink pt-5">
                <span aria-hidden="true" className="font-serif text-[2.6rem] font-light leading-none tabular-nums text-edgeline-red">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-4 font-serif text-[1.5rem] font-light leading-tight text-ink">{step.title}</h3>
                <p className="mt-2 text-ink-soft">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="trade-in-heading" className="site-wrap site-section">
        <TradeInSteps
          t={t}
          headingId="trade-in-heading"
          extra={
            <div className="mt-10 border-t border-line pt-6">
              <h3 className="text-[15px] font-semibold text-ink">{p.taxTitle}</h3>
              <p className="mt-2 max-w-[48ch] text-ink-soft">{p.taxBody}</p>
            </div>
          }
        />
      </section>

      <section id="evaluate" aria-labelledby="evaluate-heading" className="scroll-mt-24 border-t border-line bg-surface">
        <div className="site-wrap site-section">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] lg:gap-24">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="ui-label">{p.formEyebrow}</p>
              <h2 id="evaluate-heading" className="site-h2 mt-3 max-w-[12ch]">
                {p.formTitle}
              </h2>
              <p className="mt-5 max-w-[36ch] text-ink-soft">{p.formIntro}</p>
            </div>
            <SellYourCarForm locale={locale} />
          </div>
        </div>
      </section>

      <section aria-labelledby="faq-heading" className="bg-paper">
        <div className="site-wrap site-section">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] lg:gap-24">
            <div>
              <p className="ui-label">{p.faqEyebrow}</p>
              <h2 id="faq-heading" className="site-h2 mt-3 max-w-[12ch]">
                {p.faqTitle}
              </h2>
            </div>
            <Faq items={p.faq} />
          </div>
        </div>
      </section>
    </div>
  );
}
