import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import ContactForm from "@/components/forms/ContactForm";
import TrackedLink from "@/components/analytics/TrackedLink";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { SUBJECT_VALUES } from "@/lib/validations/contact";
import { CONTACT } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact Us",
  description:
    "Contact Edgeline Exports about selling a vehicle, dealer wholesale appraisals, wholesale buying or a vehicle on our site. Call (506) 232-4862 or email edgelineexports@gmail.com.",
  path: "/contact",
});

export default async function ContactPage({ searchParams }: { searchParams: { topic?: string } }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const topic = SUBJECT_VALUES.find((value) => value === searchParams.topic);

  return (
    <div className="bg-surface">
      <PageHeader
        label={t.pageHeaders.contact.label}
        crumbs={[{ name: t.footer.home, path: "/" }, { name: t.pageHeaders.contact.label, path: "/contact" }]}
        title={t.pageHeaders.contact.title}
      />

      <div className="site-wrap site-section">
        <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-24">
          <div>
            <h2 className="ui-label mb-3">{t.contactPage.infoTitle}</h2>
            <ul className="border-t border-ink tabular-nums">
              <li className="border-b border-line py-3.5">
                <a href={`mailto:${CONTACT.email}`} className="[overflow-wrap:anywhere] text-ink hover:underline hover:underline-offset-4">
                  {CONTACT.email.split("@")[0]}
                  <wbr />@{CONTACT.email.split("@")[1]}
                </a>
              </li>
              {CONTACT.phones.map((phone, i) => (
                <li key={phone} className="border-b border-line py-3.5">
                  <a href={`tel:${CONTACT.phonesE164[i]}`} className="text-ink hover:underline hover:underline-offset-4">
                    {phone}
                  </a>
                </li>
              ))}
            </ul>

            <h2 className="ui-label mb-3 mt-12">{t.contactPage.workTitle}</h2>
            <p className="border-t border-ink pt-3.5 text-ink-soft">{t.contactPage.workBody}</p>

            <h2 className="ui-label mb-3 mt-12">{t.contactPage.shortcutsTitle}</h2>
            <ul className="border-t border-ink">
              <li className="border-b border-line">
                <TrackedLink location="contact_shortcuts" href="/sell-your-car#evaluate" className="flex min-h-[48px] items-center text-ink hover:underline hover:underline-offset-4">
                  {t.contactPage.shortcutSell} →
                </TrackedLink>
              </li>
              <li className="border-b border-line">
                <TrackedLink location="contact_shortcuts" href="/dealer-services#appraisal" className="flex min-h-[48px] items-center text-ink hover:underline hover:underline-offset-4">
                  {t.contactPage.shortcutDealer} →
                </TrackedLink>
              </li>
            </ul>
          </div>

          <div>
            <ContactForm locale={locale} defaultSubject={topic} />
          </div>
        </div>
      </div>
    </div>
  );
}
