import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { CONTACT } from "@/lib/site";

export default async function CtaBanner() {
  const locale = await getLocale();
  const t = getDictionary(locale);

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
    <section aria-labelledby="cta-heading" className="site-wrap site-section">
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-28">
        <div>
          <p className="ui-label">{t.nav.sourceACar}</p>
          <h2 id="cta-heading" className="site-h2 mt-3">
            {t.cta.title}
          </h2>
          <p className="mt-4 max-w-[40ch] text-ink-soft">{t.cta.description}</p>
          <Link href="/source-a-car" className="btn btn-primary mt-8 w-full sm:w-auto sm:min-w-[240px]">
            {t.cta.button}
          </Link>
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
        <p className="border-t border-line pt-4 text-sm text-ink-muted">{t.footer.nationwideDelivery}</p>
        </div>
      </div>
    </section>
  );
}
