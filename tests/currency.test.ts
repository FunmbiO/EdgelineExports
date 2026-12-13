import test from "node:test";
import assert from "node:assert/strict";
import {
  cadToUsd,
  formatMileage,
  formatMileageBoth,
  formatMiles,
  formatPrice,
  formatPriceBoth,
  formatPriceUsd,
  formatVehicleSummary,
  kmToMiles,
} from "../lib/format";
import { FALLBACK_USD_PER_CAD, parseValetRate, resolveFxRate } from "../lib/fx-rate";
import { buildCaption } from "../lib/social/caption";

test("stored figures read as Canadian dollars and kilometres", () => {
  assert.equal(formatPrice(45000), "$45,000 CAD");
  assert.equal(formatPrice(329000), "$329,000 CAD");
  assert.equal(formatMileage(85000), "85,000 km");
  assert.equal(formatMileage(0), "0 km");
});

test("kilometres convert to miles, rounded so they don't look falsely exact", () => {
  assert.equal(kmToMiles(100), 62);
  assert.equal(kmToMiles(160.9344), 100);
  assert.equal(kmToMiles(85000), 52820, "past 1,000 miles: nearest 10");
  assert.equal(kmToMiles(0), 0);
  assert.equal(formatMiles(85000), "52,820 mi");
  assert.equal(formatMileageBoth(85000), "85,000 km (52,820 mi)");
  assert.equal(formatMileageBoth(1200), "1,200 km (746 mi)");
});

test("a mileage of 0 means not recorded, so listings don't claim a brand-new car", () => {
  assert.equal(formatVehicleSummary(85000, "Black"), "85,000 km (52,820 mi) · Black");
  assert.equal(formatVehicleSummary(0, "Black"), "Black");
  assert.equal(formatVehicleSummary(12000, null), "12,000 km (7,460 mi)");
  assert.equal(formatVehicleSummary(0, null), "");
  assert.equal(formatVehicleSummary(0), "");
});

test("US prices are approximate and rounded", () => {
  assert.equal(cadToUsd(45000, 0.73), 32900);
  assert.equal(formatPriceUsd(45000, 0.73), "US$32,900");
  assert.equal(formatPriceBoth(45000, 0.73), "$45,000 CAD (≈ US$32,900)");
  assert.equal(cadToUsd(5000, 0.73), 3650, "nearest $10 under $10,000");
  assert.equal(formatPriceUsd(329000, 0.7), "US$230,300");
});

test("the Bank of Canada response is read as US dollars per Canadian dollar", () => {
  const body = { observations: [{ d: "2026-12-10", FXUSDCAD: { v: "1.4000" } }, { d: "2026-12-11", FXUSDCAD: { v: "1.3810" } }] };
  const parsed = parseValetRate(body);
  assert.ok(parsed);
  assert.equal(parsed.date, "2026-12-11", "the latest observation");
  assert.ok(Math.abs(parsed.usdPerCad - 1 / 1.381) < 1e-9);
  assert.equal(parseValetRate({}), null);
  assert.equal(parseValetRate({ observations: [] }), null);
  assert.equal(parseValetRate({ observations: [{ d: "x", FXUSDCAD: { v: "oops" } }] }), null);
  assert.equal(parseValetRate({ observations: [{ d: "x", FXUSDCAD: { v: "0.73" } }] }), null, "an inverted rate is rejected");
});

test("the rate falls back safely and can be pinned", async () => {
  const live = await resolveFxRate(async () => ({ observations: [{ d: "2026-12-11", FXUSDCAD: { v: "1.3810" } }] }), undefined);
  assert.equal(live.source, "bank-of-canada");
  assert.equal(live.date, "2026-12-11");

  const offline = await resolveFxRate(async () => {
    throw new Error("network down");
  }, undefined);
  assert.deepEqual(offline, { usdPerCad: FALLBACK_USD_PER_CAD, source: "fallback", date: null });

  const garbage = await resolveFxRate(async () => ({ hello: "world" }), undefined);
  assert.equal(garbage.source, "fallback");

  const pinned = await resolveFxRate(async () => {
    throw new Error("should not be called");
  }, "0.74");
  assert.deepEqual(pinned, { usdPerCad: 0.74, source: "manual", date: null });
  const badPin = await resolveFxRate(async () => ({ observations: [{ d: "d", FXUSDCAD: { v: "1.38" } }] }), "banana");
  assert.equal(badPin.source, "bank-of-canada", "an unusable pinned value is ignored");
});

test("Instagram captions give both currencies and both distance units", () => {
  const vehicle = {
    slug: "2019-honda-cr-v",
    year: 2019,
    make: "Honda",
    model: "CR-V",
    trim: "EX-L",
    price: 45000,
    mileage: 85000,
    color: "Blue",
    description: null,
    specs: {},
  } as unknown as Parameters<typeof buildCaption>[0];
  const caption = buildCaption(vehicle, "for-sale", { showPrice: true, website: "edgelineexports.com", usdPerCad: 0.73 });
  assert.match(caption, /Mileage: 85,000 km \(52,820 mi\)/);
  assert.match(caption, /Price: \$45,000 CAD \(≈ US\$32,900\)/);
  assert.doesNotMatch(caption, /delivery/i);
  const noRate = buildCaption(vehicle, "for-sale", { showPrice: true, website: "edgelineexports.com" });
  assert.match(noRate, /Price: \$45,000 CAD(?! \()/);
});
