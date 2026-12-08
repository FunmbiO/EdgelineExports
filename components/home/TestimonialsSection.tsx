import type { Testimonial } from "@/types/testimonial";
import QuoteCarousel from "@/components/home/QuoteCarousel";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function TestimonialsSection({ testimonials }: { testimonials: Testimonial[] }) {
  if (testimonials.length === 0) return null;

  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <section aria-labelledby="testimonials-heading" className="bg-paper">
      <div className="site-wrap site-section">
        <p className="ui-label mb-2.5">{t.testimonials.eyebrow}</p>
        <h2 id="testimonials-heading" className="site-h2">
          {t.testimonials.title}
        </h2>
        <QuoteCarousel
          testimonials={testimonials.map(({ id, quote, name, location }) => ({ id, quote, name, location }))}
          labels={{
            region: t.testimonials.title,
            previous: t.home.previous,
            next: t.home.next,
            reviewOf: t.home.reviewOf,
          }}
        />
      </div>
    </section>
  );
}
