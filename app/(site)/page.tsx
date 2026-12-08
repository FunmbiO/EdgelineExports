import type { Metadata } from "next";
import Hero from "@/components/home/Hero";
import StatsBar from "@/components/home/StatsBar";
import ServicesSection from "@/components/home/ServicesSection";
import TestimonialsSection from "@/components/home/TestimonialsSection";
import CtaBanner from "@/components/home/CtaBanner";
import StandardSection from "@/components/home/StandardSection";
import CollectionSection from "@/components/home/CollectionSection";
import JsonLd from "@/components/seo/JsonLd";
import { getFeaturedTestimonials } from "@/lib/testimonials";
import { getFeaturedVehicle, getVehicles } from "@/lib/vehicles";
import type { Vehicle } from "@/types/vehicle";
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

const COLLECTION_SIZE = 6;

async function getHomeVehicles(): Promise<{ vehicles: Vehicle[]; count: number }> {
  try {
    const { vehicles, count } = await getVehicles({ filter: "all", page: 1 });
    return { vehicles, count };
  } catch (err) {
    // The home page still renders without the listings.
    console.error("Home page vehicles failed:", err);
    return { vehicles: [], count: 0 };
  }
}

export default async function Home() {
  const [testimonials, featured, { vehicles, count }] = await Promise.all([
    getFeaturedTestimonials(),
    getFeaturedVehicle(),
    getHomeVehicles(),
  ]);

  const forSale = vehicles.filter((vehicle) => vehicle.status !== "sold");
  // The hero shows a photograph, so it uses the featured car when it has one
  // and otherwise the newest car for sale that does.
  const heroVehicle =
    featured && featured.images.length > 0 ? featured : forSale.find((vehicle) => vehicle.images.length > 0) ?? null;

  return (
    <>
      <JsonLd data={websiteJsonLd()} />
      <Hero vehicle={heroVehicle} />
      <StatsBar />
      <StandardSection />
      <CollectionSection vehicles={forSale.slice(0, COLLECTION_SIZE)} total={count} />
      <ServicesSection />
      <TestimonialsSection testimonials={testimonials} />
      <CtaBanner />
    </>
  );
}
