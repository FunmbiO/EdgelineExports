import test from "node:test";
import assert from "node:assert/strict";
import { sniffImageType, isAcceptedPhotoType } from "../lib/inquiries/photo-limits";
import { normalizeStatus, isCategory, categoryLabel, INQUIRY_STATUSES, INQUIRY_CATEGORIES } from "../lib/inquiries/categories";
import { sellRequestSchema, sellCategory, sellPayload } from "../lib/validations/sell";
import { dealerRequestSchema, dealerCategory, dealerPayload } from "../lib/validations/dealer";
import { contactSchema } from "../lib/validations/contact";
import { summarizeLeads, sanitizeSearch } from "../lib/leads";
import { findOrphanedVehiclePhotos } from "../lib/storage-cleanup";
import { safeProps } from "../lib/track";
import { allowUploadRequest } from "../lib/inquiries/upload-throttle";
import { referenceFromId } from "../lib/inquiries/submit";
import { getDisplayableSubmissionFields } from "../lib/lead-fields";

const bytes = (...values: number[]) => new Uint8Array(values);
const ascii = (s: string) => Array.from(Buffer.from(s));

test("photos are identified by their bytes, not their name or declared type", () => {
  assert.equal(sniffImageType(bytes(0xff, 0xd8, 0xff, 0xe0)), "image/jpeg");
  assert.equal(sniffImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), "image/png");
  assert.equal(sniffImageType(bytes(...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP"))), "image/webp");
  assert.equal(sniffImageType(bytes(0, 0, 0, 24, ...ascii("ftypheic"))), "image/heic");
  assert.equal(sniffImageType(bytes(0, 0, 0, 24, ...ascii("ftypmif1"))), "image/heif");
  assert.equal(sniffImageType(bytes(...ascii("%PDF-1.7"))), null);
  assert.equal(sniffImageType(bytes(...ascii("<svg xmlns"))), null);
  assert.equal(sniffImageType(bytes(0, 0, 0, 24, ...ascii("ftypmp42"))), null, "an MP4 isn't a photo");
  assert.equal(sniffImageType(bytes()), null);
  assert.ok(isAcceptedPhotoType("image/heic"));
  assert.ok(!isAcceptedPhotoType("image/svg+xml"));
});

test("statuses and categories", () => {
  assert.deepEqual(
    INQUIRY_STATUSES.map((s) => s.label),
    ["New", "Under Review", "Contacted", "Offer Made", "In Progress", "Completed", "Closed"],
  );
  assert.equal(normalizeStatus("active"), "in_progress", "the old status reads as In Progress");
  assert.equal(normalizeStatus("offer_made"), "offer_made");
  assert.equal(normalizeStatus("nonsense"), "new");
  for (const label of ["Private sale", "Trade-in evaluation", "Dealer appraisal", "Aged inventory", "Wholesale purchasing", "Dealer relationship", "Sourcing request", "General contact", "Inventory inquiry"]) {
    assert.ok(INQUIRY_CATEGORIES.some((c) => c.label === label), label);
  }
  assert.ok(isCategory("trade_in"));
  assert.ok(!isCategory("drop table"));
  assert.equal(categoryLabel("aged_inventory"), "Aged inventory");
});

const seller = {
  make: "Honda",
  model: "CR-V",
  province: "NB",
  circumstance: "sell_outright",
  name: "Casey Seller",
  email: "casey@example.com",
};

test("the sell form needs only the basics", () => {
  const parsed = sellRequestSchema.safeParse(seller);
  assert.ok(parsed.success, JSON.stringify(parsed.error?.issues));
  assert.equal(parsed.data.mileageUnit, "km");
  assert.equal(parsed.data.preferredContact, "email");
});

test("the sell form rejects bad input with useful messages", () => {
  const issues = (input: object) => {
    const r = sellRequestSchema.safeParse({ ...seller, ...input });
    return r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
  };
  assert.match(issues({ make: "  " }).join(), /make: Make is required/);
  assert.match(issues({ province: "XX" }).join(), /province/);
  assert.match(issues({ year: "19" }).join(), /year/);
  assert.match(issues({ vin: "1HGCM82633A00435O" }).join(), /vin/, "VINs never contain O");
  assert.deepEqual(issues({ vin: "1hgcm82633a004352" }), [], "lower-case VINs are fine");
  assert.match(issues({ preferredContact: "phone" }).join(), /phone: Add a phone number/);
  assert.deepEqual(issues({ preferredContact: "text", phone: "(506) 555-0101" }), []);
  assert.match(issues({ email: "not-an-email" }).join(), /email/);
  assert.match(issues({ notes: "x".repeat(2001) }).join(), /notes/);
});

test("sell form text is trimmed and stripped of control characters", () => {
  const parsed = sellRequestSchema.parse({ ...seller, model: "  CR-V\u0007 ", notes: "Line one\nLine two\u0000" });
  assert.equal(parsed.model, "CR-V");
  assert.equal(parsed.notes, "Line one\nLine two");
});

test("sell requests are categorised by the seller's situation, and offer details only kept when relevant", () => {
  assert.equal(sellCategory("dealer_offer"), "trade_in");
  assert.equal(sellCategory("buying_another"), "trade_in");
  assert.equal(sellCategory("sell_outright"), "private_sale");
  assert.equal(sellCategory("exploring"), "private_sale");

  const withOffer = sellRequestSchema.parse({ ...seller, circumstance: "dealer_offer", offerAmount: "18,500", dealershipName: "Riverview", uploadId: "" });
  assert.equal(sellPayload(withOffer).offerAmount, "18,500");
  const outright = sellRequestSchema.parse({ ...seller, offerAmount: "18,500", dealershipName: "Riverview" });
  const payload = sellPayload(outright);
  assert.equal(payload.offerAmount, undefined);
  assert.equal(payload.dealershipName, undefined);
  assert.equal(payload.mileageUnit, undefined, "no unit without a mileage");
  assert.equal("uploadId" in payload, false);
  assert.equal("hpField" in payload, false);
});

const dealer = {
  dealershipName: "Harbourview Auto",
  name: "Robin Dealer",
  email: "robin@example.com",
  phone: "(902) 555-0123",
  province: "NS",
  request: "fresh_trade",
};

test("dealer requests map to the admin categories and keep only relevant fields", () => {
  assert.ok(dealerRequestSchema.safeParse(dealer).success);
  assert.equal(dealerRequestSchema.safeParse({ ...dealer, phone: "" }).success, false, "dealers leave a phone number");
  assert.equal(dealerCategory("fresh_trade"), "dealer_appraisal");
  assert.equal(dealerCategory("specialty"), "dealer_appraisal");
  assert.equal(dealerCategory("aged_inventory"), "aged_inventory");
  assert.equal(dealerCategory("wholesale"), "wholesale");
  assert.equal(dealerCategory("relationship"), "dealer_relationship");
  assert.equal(dealerCategory("general"), "dealer_relationship");

  const aged = dealerRequestSchema.parse({ ...dealer, request: "aged_inventory", unitCount: "6", make: "Ram" });
  const agedPayload = dealerPayload(aged);
  assert.equal(agedPayload.unitCount, "6");
  assert.equal(agedPayload.make, undefined, "vehicle fields only for single-vehicle requests");
  const trade = dealerRequestSchema.parse({ ...dealer, make: "Ram", unitCount: "6" });
  assert.equal(dealerPayload(trade).make, "Ram");
  assert.equal(dealerPayload(trade).unitCount, undefined);
});

test("contact topics include dealers and wholesale buyers", () => {
  assert.ok(contactSchema.safeParse({ name: "Al", email: "a@example.com", subject: "wholesale_buyer", message: "Looking to buy wholesale units." }).success);
  assert.equal(contactSchema.safeParse({ name: "Al", email: "a@example.com", subject: "support", message: "Hello there friend" }).success, false);
});

test("references are short, upper-case and stable", () => {
  assert.equal(referenceFromId("1a2b3c4d-0000-4000-8000-000000000000"), "EDG-1A2B3C4D");
});

test("dashboard numbers come straight from the rows", () => {
  const now = Date.parse("2026-12-12T12:00:00Z");
  const ago = (days: number) => new Date(now - days * 86400000).toISOString();
  const summary = summarizeLeads(
    [
      { status: "new", source: "private_sale", created_at: ago(1), updated_at: ago(1), archived_at: null },
      { status: "new", source: "trade_in", created_at: ago(3), updated_at: ago(3), archived_at: null },
      { status: "active", source: "dealer_appraisal", created_at: ago(10), updated_at: ago(2), archived_at: null },
      { status: "completed", source: "private_sale", created_at: ago(20), updated_at: ago(5), archived_at: null },
      { status: "closed", source: "contact", created_at: ago(40), updated_at: ago(40), archived_at: null },
      { status: "closed", source: "contact", created_at: ago(2), updated_at: ago(2), archived_at: ago(1) },
    ],
    now,
  );
  assert.equal(summary.newCount, 2);
  assert.equal(summary.open, 3, "new, new and the old 'active' one");
  assert.equal(summary.last7Days, 3);
  assert.equal(summary.last30Days, 5);
  assert.equal(summary.completed30Days, 1);
  assert.equal(summary.byStatus.in_progress, 1);
  assert.equal(summary.byStatus.archived, 1);
  assert.equal(summary.byStatus.all, 5);
  assert.deepEqual(
    summary.byCategory30Days.map((c) => [c.value, c.count]),
    [["private_sale", 2], ["trade_in", 1], ["dealer_appraisal", 1], ["contact", 1]],
  );
  assert.deepEqual(summarizeLeads([], now).byCategory30Days, []);
});

test("admin search text can't change the database query", () => {
  assert.equal(sanitizeSearch("jordan"), "jordan");
  assert.equal(sanitizeSearch("a,b),email.eq.x"), "a b email.eq.x".replace(/\s+/g, " "));
  assert.ok(!/[,()*%"']/.test(sanitizeSearch(`x"),name.ilike.*%'`)));
  assert.equal(sanitizeSearch("x".repeat(200)).length, 80);
});

test("only old, unreferenced listing photos count as unused", () => {
  const now = Date.parse("2026-12-12T12:00:00Z");
  const old = new Date(now - 3 * 86400000).toISOString();
  const fresh = new Date(now - 60 * 1000).toISOString();
  const orphans = findOrphanedVehiclePhotos(
    [
      { name: "a.jpg", id: "1", created_at: old },
      { name: "b.jpg", id: "2", created_at: old },
      { name: "c.jpg", id: "3", created_at: fresh },
      { name: "fixtures", id: null, created_at: null },
    ],
    new Set(["a.jpg"]),
    { now },
  );
  assert.deepEqual(orphans, ["b.jpg"], "used photos, brand-new uploads and folders are kept");
});

test("analytics events can't carry personal data", () => {
  assert.deepEqual(safeProps({ form: "sell", category: "trade_in", photos: 3 }), { form: "sell", category: "trade_in", photos: 3 });
  const leaked = safeProps({ email: "jane@example.com", name: "Jane Doe", vin: "1HGCM82633A004352x", phone: "(506) 555-0101", amount: 18500 });
  assert.equal(leaked.email, undefined);
  assert.equal(leaked.name, undefined, "spaces aren't allowed");
  assert.equal(leaked.phone, undefined);
  assert.equal(leaked.amount, undefined, "large numbers are dropped");
});

test("photo upload requests are throttled per IP", () => {
  const now = Date.now();
  let allowed = 0;
  for (let i = 0; i < 60; i++) if (allowUploadRequest("198.51.100.9", now)) allowed++;
  assert.equal(allowed, 40);
  assert.ok(allowUploadRequest("198.51.100.10", now), "other visitors are unaffected");
  assert.ok(allowUploadRequest("198.51.100.9", now + 11 * 60 * 1000), "the window slides");
});

test("the admin shows new form fields with readable labels and values", () => {
  const fields = getDisplayableSubmissionFields({
    year: "2019",
    make: "Honda",
    mileage: "86,000",
    mileageUnit: "km",
    condition: "needs_work",
    province: "NB",
    circumstance: "dealer_offer",
    preferredContact: "text",
    request: "aged_inventory",
    uploadId: "abc",
    name: "Hidden",
  });
  const map = Object.fromEntries(fields.map((f) => [f.label, f.value]));
  assert.equal(map.Mileage, "86,000 km");
  assert.equal(map.Condition, "Needs work");
  assert.equal(map.Province, "New Brunswick");
  assert.equal(map.Situation, "Has a dealership trade-in offer");
  assert.equal(map.Prefers, "Text message");
  assert.equal(map.Request, "Aged inventory");
  assert.equal(map.UploadId ?? map["Upload id"], undefined);
  assert.equal(map.Name, undefined);
});

import { VIN_PATTERN, isValidVin, normalizeVin } from "../lib/vin";
import { vehicleInputSchema } from "../lib/validations/vehicle";
import { buildVehicleJsonLd } from "../lib/seo/vehicle";

test("VINs: 17 characters, no I, O or Q; blank is fine; copy-paste mess is cleaned", () => {
  assert.ok(isValidVin(""));
  assert.ok(isValidVin(undefined));
  assert.ok(isValidVin("1HGCM82633A004352"));
  assert.ok(isValidVin("1hgcm82633a004352"), "lower case is accepted");
  assert.ok(isValidVin("1HG CM826-33A 004352"), "spaces and dashes are ignored");
  assert.equal(normalizeVin("1hg cm826-33a004352"), "1HGCM82633A004352");
  assert.ok(!isValidVin("1HGCM82633A00435"), "16 characters");
  assert.ok(!isValidVin("1HGCM82633A0043521"), "18 characters");
  assert.ok(!isValidVin("1HGCM82633A00435O"), "contains O");
  assert.ok(!isValidVin("1HGCM82633A00435I"), "contains I");
  assert.ok(!isValidVin("1HGCM82633A00435Q"), "contains Q");
  assert.ok(VIN_PATTERN.test("WP0ZZZ99ZTS392124"));
});

test("the vehicle API refuses a bad VIN and accepts a good one", () => {
  const base = { make: "Honda", model: "CR-V", year: 2019, price: 24000, mileage: 85000, status: "draft" as const };
  assert.ok(vehicleInputSchema.safeParse({ ...base, specs: { vin: "1HGCM82633A004352", engine: "1.5L" } }).success);
  assert.ok(vehicleInputSchema.safeParse({ ...base, specs: { vin: "" } }).success);
  assert.ok(vehicleInputSchema.safeParse({ ...base }).success);
  const bad = vehicleInputSchema.safeParse({ ...base, specs: { vin: "not-a-vin" } });
  assert.equal(bad.success, false);
  assert.ok(vehicleInputSchema.partial().safeParse({ specs: { vin: "1HGCM82633A004352" } }).success, "partial updates still work");
});

test("a valid VIN goes into the Car structured data; an invalid one never does", () => {
  const vehicle = {
    id: "1", slug: "2019-honda-cr-v", year: 2019, make: "Honda", model: "CR-V", trim: "EX-L", price: 24000, mileage: 85000,
    color: null, status: "available", badge: null, description: null, images: [], createdAt: "", updatedAt: "",
    specs: { vin: "1hgcm82633a004352" },
  } as unknown as Parameters<typeof buildVehicleJsonLd>[0];
  assert.equal(buildVehicleJsonLd(vehicle).vehicleIdentificationNumber, "1HGCM82633A004352");
  const bad = { ...vehicle, specs: { vin: "garbage" } } as typeof vehicle;
  assert.equal(buildVehicleJsonLd(bad).vehicleIdentificationNumber, undefined);
});
