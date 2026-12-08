import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function ServicesSection() {
  const locale = await getLocale();
  const t = getDictionary(locale);

  const SERVICES = [
    { title: t.services.buyTitle, description: t.services.buyDescription, href: "/inventory" },
    { title: t.services.findTitle, description: t.services.findDescription, href: "/source-a-car" },
    { title: t.services.sellTitle, description: t.services.sellDescription, href: "/sell-your-car" },
  ];

  return (
    <section aria-labelledby="services-heading" className="site-wrap site-section">
      <div className="mb-8 sm:mb-12">
        <p className="ui-label mb-2.5">{t.services.eyebrow}</p>
        <h2 id="services-heading" className="site-h2">
          {t.services.title}
        </h2>
      </div>

      <div className="grid gap-10 md:grid-cols-3 md:gap-12">
        {SERVICES.map((service) => (
          <div key={service.title} className="border-t border-ink pt-5">
            <h3 className="font-serif text-[clamp(1.6rem,2.6vw,2.2rem)] font-light leading-[1.1] text-ink">
              {service.title}
            </h3>
            <p className="mt-3 max-w-[34ch] text-ink-soft md:min-h-[3.2em]">{service.description}</p>
            <Link href={service.href} className="tlink mt-3.5" aria-label={`${t.services.learnMore}: ${service.title}`}>
              {t.services.learnMore} →
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
