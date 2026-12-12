import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import StatsBar from "@/components/home/StatsBar";
import TestimonialsSection from "@/components/home/TestimonialsSection";
import TrackedLink from "@/components/analytics/TrackedLink";
import { getFeaturedTestimonials } from "@/lib/testimonials";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const revalidate = 60;

export const metadata: Metadata = buildPageMetadata({
  title: "About Edgeline Exports – Automotive Wholesale, Acquisition & Exports",
  description:
    "Edgeline Exports specializes in automotive wholesale, vehicle acquisition and exports, connecting dealerships, businesses and private owners across Canada with buyers in Canada and the US.",
  path: "/about",
});

export default async function AboutPage() {
  const testimonials = await getFeaturedTestimonials();
  const locale = await getLocale();
  const t = getDictionary(locale);
  const a = t.aboutPage;

  return (
    <div className="bg-surface">
      <PageHeader label={a.label} crumbs={[{ name: t.footer.home, path: "/" }, { name: a.label, path: "/about" }]} title={a.title} />

      <section aria-labelledby="who-heading" className="site-wrap site-section">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-24">
          <div>
            <p className="ui-label">{a.eyebrow}</p>
            <h2 id="who-heading" className="site-h2 mt-3 max-w-[16ch]">
              {a.heading}
            </h2>
          </div>
          <div className="space-y-5 text-ink-soft sm:text-[17px]">
            {a.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p className="border-l-2 border-edgeline-red pl-4 font-serif text-[1.35rem] font-light italic leading-snug text-ink">{a.focus}</p>
          </div>
        </div>
      </section>

      <StatsBar />

      <section aria-labelledby="values-heading" className="site-wrap site-section">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-24">
          <div>
            <p className="ui-label">{a.valuesEyebrow}</p>
            <h2 id="values-heading" className="site-h2 mt-3 max-w-[16ch]">
              {a.valuesTitle}
            </h2>
          </div>
          <div className="space-y-8">
            <p className="text-ink-soft sm:text-[17px]">{a.valuesBody}</p>
            <div className="border-t border-ink pt-5">
              <p className="ui-label">{a.visionEyebrow}</p>
              <p className="mt-3 text-ink-soft sm:text-[17px]">{a.vision}</p>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="audiences-heading" className="bg-paper">
        <div className="site-wrap site-section">
          <h2 id="audiences-heading" className="ui-label">
            {a.audiencesTitle}
          </h2>
          <ul className="mt-6 grid gap-x-10 gap-y-10 md:grid-cols-3">
            {a.audiences.map((audience) => (
              <li key={audience.href} className="border-t border-ink pt-5">
                <h3 className="font-serif text-[1.7rem] font-light leading-tight text-ink">{audience.title}</h3>
                <p className="mt-2 max-w-[36ch] text-ink-soft">{audience.body}</p>
                <TrackedLink location="about_audiences" href={audience.href} className="tlink mt-4">
                  {audience.cta} →
                </TrackedLink>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <TestimonialsSection testimonials={testimonials} />
    </div>
  );
}
