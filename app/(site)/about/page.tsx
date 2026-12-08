import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import StatsBar from "@/components/home/StatsBar";
import TestimonialsSection from "@/components/home/TestimonialsSection";
import TrustSignals from "@/components/inventory/TrustSignals";
import { getFeaturedTestimonials } from "@/lib/testimonials";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const revalidate = 60;

export const metadata: Metadata = buildPageMetadata({
  title: "About Us – Online Luxury & Performance Car Dealer",
  description:
    "Meet Edgeline Exports: an online-only dealership buying, selling and sourcing luxury and performance cars across Canada and the US, with inspected, history-verified inventory.",
  path: "/about",
});

export default async function AboutPage() {
  const testimonials = await getFeaturedTestimonials();
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <div className="bg-surface">
      <PageHeader label={t.pageHeaders.about.label}
        crumbs={[{ name: t.footer.home, path: "/" }, { name: t.pageHeaders.about.label, path: "/about" }]} title={t.pageHeaders.about.title} />

      <div className="site-wrap site-section">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-24">
          <div>
            <p className="ui-label">{t.about.eyebrow}</p>
            <h2 className="site-h2 mt-3">{t.about.title}</h2>
          </div>
          <div className="space-y-5 text-ink-soft sm:text-[17px]">
            <p>{t.about.paragraph1}</p>
            <p>{t.about.paragraph2}</p>
          </div>
        </div>
      </div>

      <StatsBar />

      <div className="site-wrap site-section">
        <TrustSignals />
      </div>

      <TestimonialsSection testimonials={testimonials} />
    </div>
  );
}
