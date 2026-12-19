import { test } from "node:test";
import assert from "node:assert/strict";
import { buildVehicleSlugBase, identityChanged, slugify } from "@/lib/slug-utils";
import { buildSitemapXml, escapeXml } from "@/lib/seo/sitemap";
import { serializeJsonLd, breadcrumbJsonLd } from "@/lib/seo/json-ld";
import { truncateDescription } from "@/lib/seo/metadata";
import { inventoryCanonicalPath, inventoryPath } from "@/lib/seo/inventory";
import { HOME_TITLE } from "@/lib/site";
import {
  buildVehicleJsonLd,
  buildVehicleMetaDescription,
  buildVehiclePageTitle,
  vehiclePath,
} from "@/lib/seo/vehicle";
import type { Vehicle } from "@/types/vehicle";

function vehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    slug: "2023-porsche-911-gt3-rs",
    year: 2023,
    make: "Porsche",
    model: "911",
    trim: "GT3 RS",
    price: 329000,
    mileage: 1200,
    color: "Guards Red",
    status: "available",
    badge: null,
    description: "A collector-grade GT3 RS.",
    specs: { engine: "4.0L flat-six", horsepower: "518 hp", drivetrain: "RWD", condition: "Used" },
    images: [{ url: "https://example.supabase.co/storage/v1/object/public/vehicle-images/a.jpg" }],
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-02T00:00:00Z",
    ...overrides,
  } as Vehicle;
}

// ------------------------------------------------------------------
// Slugs
// ------------------------------------------------------------------

test("slugify strips accents and symbols", () => {
  assert.equal(slugify("Huracán EVO"), "huracan-evo");
  assert.equal(slugify("  Rolls-Royce & Co.  "), "rolls-royce-and-co");
  assert.equal(slugify("Citroën DS"), "citroen-ds");
});

test("vehicle slug includes the trim once", () => {
  assert.equal(buildVehicleSlugBase({ year: 2023, make: "Porsche", model: "911", trim: "GT3 RS" }), "2023-porsche-911-gt3-rs");
  assert.equal(buildVehicleSlugBase({ year: 2023, make: "Porsche", model: "911 GT3 RS", trim: "GT3 RS" }), "2023-porsche-911-gt3-rs");
  assert.equal(buildVehicleSlugBase({ year: 2019, make: "Lamborghini", model: "Huracán", trim: null }), "2019-lamborghini-huracan");
});

test("vehicle slug is capped at a word boundary", () => {
  const slug = buildVehicleSlugBase({ year: 2020, make: "Mercedes-Benz", model: "AMG GT Black Series", trim: "Very ".repeat(30) });
  assert.ok(slug.length <= 80);
  assert.doesNotMatch(slug, /-$/);
});

test("identityChanged only reacts to identity fields", () => {
  const current = { year: 2023, make: "Porsche", model: "911", trim: "GT3 RS" };
  assert.equal(identityChanged(current, { make: "porsche " }), false);
  assert.equal(identityChanged(current, { trim: "GT3" }), true);
  assert.equal(identityChanged(current, {}), false);
  assert.equal(identityChanged({ ...current, trim: null }, { trim: "" }), false);
});

// ------------------------------------------------------------------
// Vehicle metadata and structured data
// ------------------------------------------------------------------

test("titles reflect listing status", () => {
  assert.match(buildVehiclePageTitle(vehicle()), /for Sale/);
  assert.match(buildVehiclePageTitle(vehicle({ status: "sold" })), /Sold/);
  assert.doesNotMatch(buildVehiclePageTitle(vehicle({ status: "sold" })), /for Sale/);
});

test("meta description stays within length and mentions the car", () => {
  const description = buildVehicleMetaDescription(vehicle());
  assert.ok(description.length <= 160, `${description.length}`);
  assert.match(description, /Porsche/);
});

test("Car JSON-LD includes required vehicle fields and an in-stock offer", () => {
  const data = buildVehicleJsonLd(vehicle()) as Record<string, any>;
  assert.equal(data["@type"], "Car");
  assert.equal(data.brand.name, "Porsche");
  assert.equal(data.vehicleModelDate, "2023");
  assert.equal(data.vehicleConfiguration, "GT3 RS");
  assert.equal(data.mileageFromOdometer.unitCode, "KMT");
  assert.equal(data.offers.price, 329000);
  assert.equal(data.offers.availability, "https://schema.org/InStock");
  assert.equal(data.vehicleEngine.enginePower.value, 518);
  assert.ok(data.url.endsWith(vehiclePath(vehicle())));
});

test("price-on-request listings have no offer; sold listings are SoldOut", () => {
  const onRequest = buildVehicleJsonLd(vehicle({ price: 0 })) as Record<string, any>;
  assert.equal(onRequest.offers, undefined);
  const sold = buildVehicleJsonLd(vehicle({ status: "sold" })) as Record<string, any>;
  assert.equal(sold.offers.availability, "https://schema.org/SoldOut");
});

test("the home page title leads with the business name", () => {
  assert.ok(HOME_TITLE.startsWith("Edgeline Exports | "), HOME_TITLE);
  assert.ok(HOME_TITLE.length <= 70, `title should stay short enough for a results page: ${HOME_TITLE.length}`);
});

test("inventory filter views canonicalise to the main listing; full-listing pages keep their own", () => {
  assert.equal(inventoryCanonicalPath("all", 1), "/inventory");
  assert.equal(inventoryCanonicalPath("sold", 1), "/inventory");
  assert.equal(inventoryCanonicalPath("available", 1), "/inventory");
  assert.equal(inventoryCanonicalPath("sold", 2), "/inventory");
  assert.equal(inventoryCanonicalPath("all", 2), "/inventory?page=2");
  // Links and redirects still use the real address of each view.
  assert.equal(inventoryPath("sold", 1), "/inventory?filter=sold");
  assert.equal(inventoryPath("sold", 2), "/inventory?filter=sold&page=2");
});

test("an unrecorded mileage (0) is left out of the JSON-LD instead of claiming zero kilometres", () => {
  const data = buildVehicleJsonLd(vehicle({ mileage: 0 })) as Record<string, any>;
  assert.equal(data.mileageFromOdometer, undefined);
});

test("JSON-LD never invents values the listing doesn't have", () => {
  const data = JSON.parse(serializeJsonLd(buildVehicleJsonLd(vehicle({ specs: {}, color: null, trim: null }))));
  for (const key of ["vehicleTransmission", "bodyType", "numberOfDoors", "vehicleEngine", "color", "vehicleConfiguration", "itemCondition"]) {
    assert.equal(data[key], undefined, key);
  }
});

test("serialized JSON-LD cannot break out of its script tag", () => {
  const out = serializeJsonLd({ name: "</script><script>alert(1)</script>\u2028" });
  assert.doesNotMatch(out, /<\/script>/i);
  assert.ok(!out.includes("\u2028"));
  assert.equal(JSON.parse(out).name, "</script><script>alert(1)</script>\u2028");
});

test("breadcrumbs are positioned and absolute", () => {
  const data = breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Inventory", path: "/inventory" }]) as Record<string, any>;
  assert.equal(data.itemListElement.length, 2);
  assert.equal(data.itemListElement[1].position, 2);
  assert.match(data.itemListElement[1].item, /^https:\/\/.+\/inventory$/);
});

// ------------------------------------------------------------------
// Sitemap and helpers
// ------------------------------------------------------------------

test("sitemap escapes URLs and includes images and lastmod", () => {
  const xml = buildSitemapXml([
    { loc: "https://www.example.com/inventory?a=1&b=2", lastmod: "2026-11-02T00:00:00Z", images: ["https://cdn.example.com/a.jpg"] },
    { loc: "https://www.example.com/", lastmod: "not a date" },
  ]);
  assert.match(xml, /<loc>https:\/\/www\.example\.com\/inventory\?a=1&amp;b=2<\/loc>/);
  assert.match(xml, /<lastmod>2026-11-02T00:00:00\.000Z<\/lastmod>/);
  assert.match(xml, /<image:loc>https:\/\/cdn\.example\.com\/a\.jpg<\/image:loc>/);
  assert.equal((xml.match(/<lastmod>/g) ?? []).length, 1);
  assert.equal(escapeXml(`<"'&>`), "&lt;&quot;&apos;&amp;&gt;");
});

test("truncateDescription cuts on a word boundary", () => {
  const text = "word ".repeat(60).trim();
  const out = truncateDescription(text, 50);
  assert.ok(out.length <= 50);
  assert.match(out, /…$|\w$/);
  assert.equal(truncateDescription("short", 50), "short");
});

test("the structured data declares the spaced spelling as the same business", async () => {
  const { organizationJsonLd, websiteJsonLd } = await import("../lib/seo/json-ld");
  for (const data of [organizationJsonLd(), websiteJsonLd()]) {
    assert.ok((data.alternateName as string[]).includes("Edge Line Exports"));
  }
});

test("the organization lists its Instagram and Facebook profiles for search engines to cross-check", async () => {
  const { organizationJsonLd } = await import("../lib/seo/json-ld");
  const sameAs = organizationJsonLd().sameAs as string[];
  assert.ok(sameAs.includes("https://www.instagram.com/edgelineexports"));
  assert.ok(sameAs.some((url) => url.startsWith("https://www.facebook.com/")));
  for (const url of sameAs) assert.ok(!url.includes("lqvp"), "no tracking parameters in profile links");
});
