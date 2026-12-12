import { getSitemapVehicles } from "@/lib/vehicles";
import { absoluteUrl } from "@/lib/site";
import { buildSitemapXml, type SitemapEntry } from "@/lib/seo/sitemap";

export const revalidate = 600;

// Selling and dealer pages first: they are the main business.
const STATIC_PATHS = [
  "/",
  "/sell-your-car",
  "/dealer-services",
  "/wholesale-and-exports",
  "/inventory",
  "/source-a-car",
  "/about",
  "/contact",
  "/privacy",
];

export async function GET() {
  let vehicles: Awaited<ReturnType<typeof getSitemapVehicles>>;
  try {
    vehicles = await getSitemapVehicles();
  } catch (err) {
    // At runtime, fail so the last good sitemap keeps being served instead of
    // caching one without listings. Only a build without DB access falls back.
    if (process.env.NEXT_PHASE !== "phase-production-build") throw err;
    console.warn("Sitemap built without vehicles (database unavailable at build time).");
    vehicles = [];
  }

  const entries: SitemapEntry[] = [
    ...STATIC_PATHS.map((path) => ({ loc: absoluteUrl(path) })),
    ...vehicles.map((vehicle) => ({
      loc: absoluteUrl(`/inventory/${vehicle.slug}`),
      lastmod: vehicle.updatedAt,
      images: vehicle.imageUrls.slice(0, 20),
    })),
  ];

  return new Response(buildSitemapXml(entries), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
