import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import ContactForm from "@/components/forms/ContactForm";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { CONTACT } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact Us",
  description:
    "Contact Edgeline Exports about a vehicle, sourcing request or selling your car. Call (506) 232-4862 or email edgelineexports@gmail.com — we reply within one business day.",
  path: "/contact",
});

export default async function ContactPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <div className="bg-surface">
      <PageHeader label={t.pageHeaders.contact.label}
        crumbs={[{ name: t.footer.home, path: "/" }, { name: t.pageHeaders.contact.label, path: "/contact" }]} title={t.pageHeaders.contact.title} />

      <div className="mx-auto max-w-6xl px-4 py-16 md:px-8">
        <div className="grid gap-10 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-6">
            <div className="border border-theme-border p-8">
              <h2 className="font-condensed text-sm uppercase tracking-wider text-edgeline-red">
                {t.contactPage.infoTitle}
              </h2>
              <ul className="mt-4 space-y-2 font-body text-surface-foreground/80">
                <li>
                  <a href={`mailto:${CONTACT.email}`} className="[overflow-wrap:anywhere] hover:text-edgeline-red">
                    {CONTACT.email.split("@")[0]}
                    <wbr />@{CONTACT.email.split("@")[1]}
                  </a>
                </li>
                {CONTACT.phones.map((phone, i) => (
                  <li key={phone}>
                    <a href={`tel:${CONTACT.phonesE164[i]}`} className="hover:text-edgeline-red">
                      {phone}
                    </a>
                  </li>
                ))}
                <li>{t.footer.nationwideDelivery}</li>
              </ul>
            </div>

            <div className="edge-accent-left border border-theme-border bg-surface p-8">
              <h2 className="font-condensed text-sm uppercase tracking-wider text-surface-foreground">
                {t.contactPage.responseTimeTitle}
              </h2>
              <p className="mt-2 font-body text-surface-foreground/60">{t.contactPage.responseTimeBody}</p>
            </div>
          </div>

          <div className="lg:col-span-3">
            <ContactForm locale={locale} />
          </div>
        </div>
      </div>
    </div>
  );
}
