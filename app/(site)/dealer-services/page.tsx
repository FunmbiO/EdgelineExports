import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import DealerRequestForm from "@/components/forms/DealerRequestForm";
import TrackedLink from "@/components/analytics/TrackedLink";
import JsonLd from "@/components/seo/JsonLd";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { serviceJsonLd } from "@/lib/seo/json-ld";

export const metadata: Metadata = buildPageMetadata({
  title: "Automotive Wholesale & Dealer Services | Edgeline Exports",
  absoluteTitle: true,
  description:
    "Wholesale purchasing for Canadian dealerships: complimentary, no-obligation fresh trade appraisals, aged inventory solutions and ongoing wholesale buying relationships.",
  path: "/dealer-services",
});

function ServiceBlock({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="grid gap-6 border-t border-ink py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-24">
      <div>
        <p className="ui-label">{eyebrow}</p>
        <h2 id={id} className="mt-3 max-w-[18ch] font-serif text-[clamp(1.8rem,3.6vw,2.8rem)] font-light leading-[1.06] text-ink">
          {title}
        </h2>
      </div>
      <div className="space-y-5 text-ink-soft sm:text-[17px]">{children}</div>
    </section>
  );
}

export default async function DealerServicesPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const d = t.dealerPage;

  return (
    <div className="bg-surface">
      <JsonLd
        data={serviceJsonLd({
          name: "Dealer wholesale purchasing and appraisals",
          serviceType: "Automotive wholesale",
          description:
            "Complimentary, no-obligation wholesale appraisals on fresh trades, aged inventory purchasing and ongoing wholesale buying for dealerships across Canada.",
          path: "/dealer-services",
        })}
      />
      <PageHeader
        label={d.label}
        crumbs={[{ name: t.footer.home, path: "/" }, { name: d.label, path: "/dealer-services" }]}
        title={d.title}
        subtitle={d.subtitle}
        actions={
          <TrackedLink location="dealer_hero" href="#appraisal" className="btn btn-primary sm:min-w-[280px]">
            {d.cta}
          </TrackedLink>
        }
      />

      <div className="site-wrap pt-4 sm:pt-8">
        <ServiceBlock id="fresh-heading" eyebrow={d.freshEyebrow} title={d.freshTitle}>
          {d.freshBody.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <ul className="flex flex-wrap gap-2 pt-2">
            {d.freshHelps.map((item) => (
              <li key={item} className="border border-line px-3 py-1.5 text-sm text-ink">
                {item}
              </li>
            ))}
          </ul>
        </ServiceBlock>

        <ServiceBlock id="aged-heading" eyebrow={d.agedEyebrow} title={d.agedTitle}>
          {d.agedBody.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </ServiceBlock>

        <ServiceBlock id="ongoing-heading" eyebrow={d.ongoingEyebrow} title={d.ongoingTitle}>
          <p>{d.ongoingBody}</p>
          <ul className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
            {d.ongoingTypes.map((type) => (
              <li key={type} className="border-b border-line py-3 pr-3 font-serif text-[1.15rem] font-light text-ink">
                {type}
              </li>
            ))}
          </ul>
        </ServiceBlock>
      </div>

      <section aria-labelledby="support-heading" className="mt-8 bg-ink text-white dark:bg-paper">
        <div className="site-wrap site-section">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-24">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70 dark:text-ink-muted">{d.supportEyebrow}</p>
              <h2 id="support-heading" className="mt-3 max-w-[16ch] font-serif text-[clamp(2rem,4.4vw,3.4rem)] font-light leading-[1.04] text-white dark:text-ink">
                {d.supportTitle}
              </h2>
              <p className="mt-5 max-w-[40ch] text-white/80 dark:text-ink-soft">{d.supportIntro}</p>
            </div>
            <div>
              <ol className="border-t border-white/60 dark:border-ink">
                {d.support.map((item, index) => (
                  <li key={item} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-baseline gap-x-3 border-b border-white/15 py-4 dark:border-line">
                    <span aria-hidden="true" className="font-serif text-lg tabular-nums text-white/55 dark:text-ink-muted">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="font-serif text-[1.3rem] font-light leading-snug text-white dark:text-ink">{item}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-8 font-serif text-[1.5rem] font-light italic text-white dark:text-ink">{d.supportClosing}</p>
              <p className="mt-3 max-w-[56ch] text-white/80 dark:text-ink-soft">{d.goal}</p>
            </div>
          </div>
        </div>
      </section>

      <section id="appraisal" aria-labelledby="request-heading" className="scroll-mt-24">
        <div className="site-wrap site-section">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] lg:gap-24">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="ui-label">{d.formEyebrow}</p>
              <h2 id="request-heading" className="site-h2 mt-3 max-w-[12ch]">
                {d.formTitle}
              </h2>
              <p className="mt-5 max-w-[36ch] text-ink-soft">{d.formIntro}</p>
            </div>
            <DealerRequestForm locale={locale} />
          </div>
        </div>
      </section>
    </div>
  );
}
