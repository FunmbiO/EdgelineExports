import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { CONTACT } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Privacy Notice",
  description:
    "What Edgeline Exports collects through its website forms, how it is used, what is stored in your browser, and how to ask to see, correct or delete your information.",
  path: "/privacy",
});

export default async function PrivacyPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <div className="bg-surface">
      <PageHeader
        label={t.pageHeaders.privacy.label}
        title={t.pageHeaders.privacy.title}
        subtitle={`${t.privacy.updatedLabel}: ${t.privacy.updated}`}
        crumbs={[
          { name: t.footer.home, path: "/" },
          { name: t.pageHeaders.privacy.label, path: "/privacy" },
        ]}
      />

      <div className="site-wrap site-section">
        {t.privacy.sections.map((section, index) => (
          <section
            key={section.title}
            className={`grid gap-4 border-t py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-24 ${
              index === 0 ? "border-ink" : "border-line"
            }`}
          >
            <h2 className="font-serif text-[clamp(1.5rem,2.4vw,2rem)] font-light leading-[1.15] text-ink">
              {section.title}
            </h2>
            <div className="max-w-[64ch] space-y-4 text-ink-soft">
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </section>
        ))}

        <section className="grid gap-4 border-b border-t border-b-line border-t-line py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-24">
          <h2 className="font-serif text-[clamp(1.5rem,2.4vw,2rem)] font-light leading-[1.15] text-ink">
            {t.privacy.contactTitle}
          </h2>
          <div className="max-w-[64ch] text-ink-soft">
            <p>{t.privacy.contactBody}</p>
            <ul className="mt-4 tabular-nums">
              <li className="border-t border-line py-3">
                <a href={`mailto:${CONTACT.email}`} className="[overflow-wrap:anywhere] text-ink hover:underline hover:underline-offset-4">
                  {CONTACT.email}
                </a>
              </li>
              {CONTACT.phones.map((phone, i) => (
                <li key={phone} className="border-t border-line py-3">
                  <a href={`tel:${CONTACT.phonesE164[i]}`} className="text-ink hover:underline hover:underline-offset-4">
                    {phone}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
