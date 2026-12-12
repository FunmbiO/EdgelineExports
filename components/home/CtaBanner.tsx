import TrackedLink from "@/components/analytics/TrackedLink";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { CONTACT } from "@/lib/site";

/** Closing section: sourcing for buyers, then the main ask (sell to us) with direct contact details. */
export default async function CtaBanner({ showSourcing = true }: { showSourcing?: boolean }) {
  const t = getDictionary(await getLocale());
  const c = t.finalCta;

  const rows = [
    {
      label: t.forms.email,
      href: `mailto:${CONTACT.email}`,
      value: (
        <>
          {CONTACT.email.split("@")[0]}
          <wbr />@{CONTACT.email.split("@")[1]}
        </>
      ),
    },
    ...CONTACT.phones.map((phone, i) => ({ label: t.forms.phone, href: `tel:${CONTACT.phonesE164[i]}`, value: phone })),
  ];

  return (
    <>
      {showSourcing && (
        <section aria-labelledby="sourcing-heading" className="site-wrap pt-16 sm:pt-24">
          <div className="grid gap-5 border-b border-line pb-12 sm:pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end lg:gap-16">
            <div>
              <p className="ui-label">{t.sourcing.eyebrow}</p>
              <h2 id="sourcing-heading" className="mt-3 font-serif text-[clamp(1.8rem,3.6vw,2.7rem)] font-light leading-[1.08] text-ink">
                {t.sourcing.title}
              </h2>
            </div>
            <p className="max-w-[44ch] text-ink-soft">{t.sourcing.body}</p>
            <TrackedLink location="home_sourcing" href="/source-a-car" className="btn sm:min-w-[220px]">
              {t.sourcing.cta}
            </TrackedLink>
          </div>
        </section>
      )}

      <section aria-labelledby="cta-heading" className="site-wrap site-section">
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-28">
          <div>
            <p className="ui-label">{c.eyebrow}</p>
            <h2 id="cta-heading" className="site-h2 mt-3 max-w-[14ch]">
              {c.title}
            </h2>
            <p className="mt-4 max-w-[44ch] text-ink-soft">{c.body}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <TrackedLink location="final_cta" href="/sell-your-car#evaluate" className="btn btn-primary sm:min-w-[220px]">
                {c.sellButton}
              </TrackedLink>
              <TrackedLink location="final_cta" href="/dealer-services#appraisal" className="btn sm:min-w-[220px]">
                {c.dealerButton}
              </TrackedLink>
            </div>
          </div>
          <div className="lg:pt-10">
            <dl>
              {rows.map((row, index) => (
                <div
                  key={row.href}
                  className={`flex items-baseline justify-between gap-4 border-t py-4 tabular-nums ${index === 0 ? "border-ink" : "border-line"}`}
                >
                  <dt className="ui-label">{row.label}</dt>
                  <dd className="min-w-0 text-right">
                    <a href={row.href} className="[overflow-wrap:anywhere] text-ink hover:underline hover:underline-offset-4">
                      {row.value}
                    </a>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="border-t border-line pt-4 text-sm text-ink-muted">{t.footer.serving}</p>
          </div>
        </div>
      </section>
    </>
  );
}
