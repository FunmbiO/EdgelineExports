import type { Metadata } from "next";
import Hero from "@/components/home/Hero";
import StatsBar from "@/components/home/StatsBar";
import AcquisitionSection from "@/components/home/AcquisitionSection";
import DealerTeaser from "@/components/home/DealerTeaser";
import OverviewSection from "@/components/home/OverviewSection";
import TestimonialsSection from "@/components/home/TestimonialsSection";
import CtaBanner from "@/components/home/CtaBanner";
import CollectionSection from "@/components/home/CollectionSection";
import TradeInSteps from "@/components/sell/TradeInSteps";
import JsonLd from "@/components/seo/JsonLd";
import { getFeaturedTestimonials } from "@/lib/testimonials";
import { getFeaturedVehicle, getVehicles } from "@/lib/vehicles";
import type { Vehicle } from "@/types/vehicle";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { websiteJsonLd } from "@/lib/seo/json-ld";

export const metadata: Metadata = buildPageMetadata({
  title: "Automotive Wholesale & Vehicle Acquisition | Edgeline Exports",
  absoluteTitle: true,
  description:
    "Edgeline Exports buys vehicles of all makes and models from private owners and dealerships across Canada. Sell your car, get a dealer wholesale appraisal, or source a vehicle.",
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
  const [testimonials, featured, { vehicles, count }, locale] = await Promise.all([
    getFeaturedTestimonials(),
    getFeaturedVehicle(),
    getHomeVehicles(),
    getLocale(),
  ]);
  const t = getDictionary(locale);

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
      <AcquisitionSection />
      <DealerTeaser />
      <section aria-labelledby="trade-in-heading" className="site-wrap site-section">
        <TradeInSteps t={t} compact headingId="trade-in-heading" />
      </section>
      <div className="border-t border-line">
        <OverviewSection />
      </div>
      <CollectionSection vehicles={forSale.slice(0, COLLECTION_SIZE)} total={count} />
      <TestimonialsSection testimonials={testimonials} />
      <CtaBanner />
    </>
  );
}
