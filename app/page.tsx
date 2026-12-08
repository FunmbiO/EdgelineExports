import type { Metadata } from "next";
import Hero from "@/components/home/Hero";
import StatsBar from "@/components/home/StatsBar";
import ServicesSection from "@/components/home/ServicesSection";
import TestimonialsSection from "@/components/home/TestimonialsSection";
import CtaBanner from "@/components/home/CtaBanner";
import JsonLd from "@/components/seo/JsonLd";
import { getFeaturedTestimonials } from "@/lib/testimonials";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { websiteJsonLd } from "@/lib/seo/json-ld";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: `${SITE_NAME} | Luxury & Performance Cars for Sale in Canada & the US`,
  absoluteTitle: true,
  description:
    "Buy, sell, or source luxury, performance and exotic cars across Canada and the US. Inspected, history-verified inventory with cross-border delivery to your door.",
  path: "/",
});

export default async function Home() {
  const testimonials = await getFeaturedTestimonials();

  return (
    <>
      <JsonLd data={websiteJsonLd()} />
      <Hero />
      <StatsBar />
      <ServicesSection />
      <TestimonialsSection testimonials={testimonials} />
      <CtaBanner />
    </>
  );
}
