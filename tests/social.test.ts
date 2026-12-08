import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildDefaultSlides,
  placeImage,
  postFolderName,
  slideFileName,
  suggestedFit,
  type PlanVehicle,
} from "@/lib/social/plan";
import { buildCaption, buildHashtags, countHashtags } from "@/lib/social/caption";
import { validateAiCaption } from "@/lib/ai/caption";
import { INSTAGRAM_CAPTION_LIMIT, MAX_SLIDES, POST_FORMATS } from "@/lib/social/types";
import type { Vehicle } from "@/types/vehicle";

function vehicle(overrides: Partial<Vehicle> = {}): PlanVehicle & Pick<Vehicle, "description"> {
  return {
    slug: "2019-lamborghini-huracan-evo-spyder",
    year: 2019,
    make: "Lamborghini",
    model: "Huracán EVO",
    trim: "Spyder",
    price: 289000,
    mileage: 12450,
    color: "Rosso Mars",
    status: "available",
    description: null,
    specs: { engine: "5.2L V10", horsepower: "631 hp", torque: "443 lb-ft", drivetrain: "AWD" },
    images: [],
    ...overrides,
  };
}

const photos = (n: number) => Array.from({ length: n }, (_, i) => ({ url: `https://cdn.test/p${i}.jpg` }));

// ------------------------------------------------------------------
// Slide planning
// ------------------------------------------------------------------

test("cover is always the first slide and uses the first listing photo", () => {
  const slides = buildDefaultSlides(vehicle({ images: photos(8) }));
  assert.equal(slides[0].kind, "cover");
  assert.equal(slides[0].imageUrl, "https://cdn.test/p0.jpg");
  assert.equal(slides.filter((s) => s.kind === "cover").length, 1);
});

test("with five or more photos the carousel has at least five slides", () => {
  for (const n of [5, 6, 12]) {
    const slides = buildDefaultSlides(vehicle({ images: photos(n) }));
    assert.ok(slides.length >= 5, `${n} photos → ${slides.length} slides`);
    assert.equal(slides.filter((s) => s.kind === "cover" || s.kind === "photo").length, n);
  }
});

test("short carousels get a specs slide; long ones don't by default", () => {
  const short = buildDefaultSlides(vehicle({ images: photos(2) }));
  assert.ok(short.some((s) => s.kind === "specs"));
  const long = buildDefaultSlides(vehicle({ images: photos(9) }));
  assert.ok(!long.some((s) => s.kind === "specs"));
});

test("no specs slide is invented when the listing has too few specs", () => {
  const slides = buildDefaultSlides(vehicle({ images: photos(1), specs: {}, mileage: 0, color: null }));
  assert.ok(!slides.some((s) => s.kind === "specs"));
});

test("never exceeds the Instagram carousel limit", () => {
  const slides = buildDefaultSlides(vehicle({ images: photos(40) }), { includeSpecs: true });
  assert.ok(slides.length <= MAX_SLIDES);
  assert.equal(slides[slides.length - 1].kind, "closing");
});

test("a listing with no photos still produces a cover", () => {
  const slides = buildDefaultSlides(vehicle({ images: [] }));
  assert.equal(slides[0].kind, "cover");
  assert.equal(slides[0].imageUrl, undefined);
});

test("export names are stable and ordered", () => {
  assert.equal(postFolderName({ slug: "2019-lamborghini-huracan-evo-spyder" }, "sold"), "2019-lamborghini-huracan-evo-spyder-sold");
  const slides = buildDefaultSlides(vehicle({ images: photos(2) }));
  const names = slides.map(slideFileName);
  assert.deepEqual(names, ["01-cover.jpg", "02-photo.jpg", "03-specifications.jpg", "04-contact.jpg"]);
});

// ------------------------------------------------------------------
// Image placement — never distorts
// ------------------------------------------------------------------

const box = { x: 0, y: 0, ...POST_FORMATS.portrait };

test("fill covers the frame without distortion", () => {
  const img = { width: 6000, height: 4000 };
  const p = placeImage(img, box, { fit: "fill", zoom: 1, offsetX: 0, offsetY: 0 });
  assert.ok(Math.abs(p.width / p.height - img.width / img.height) < 1e-9);
  assert.ok(p.width >= box.width - 1e-9 && p.height >= box.height - 1e-9);
  assert.ok(p.x <= 0 && p.y <= 0 && p.x + p.width >= box.width && p.y + p.height >= box.height);
});

test("fit shows the whole photo inside the frame", () => {
  const img = { width: 1920, height: 1080 };
  const p = placeImage(img, box, { fit: "fit", zoom: 1, offsetX: 0, offsetY: 0 });
  assert.ok(Math.abs(p.width / p.height - img.width / img.height) < 1e-9);
  assert.ok(p.width <= box.width + 1e-9 && p.height <= box.height + 1e-9);
  assert.ok(p.x >= -1e-9 && p.y >= -1e-9);
});

test("panning never reveals empty space in fill mode", () => {
  const img = { width: 3000, height: 2000 };
  for (const offsetX of [-5, -1, 0, 1, 5]) {
    const p = placeImage(img, box, { fit: "fill", zoom: 2.5, offsetX, offsetY: -offsetX });
    assert.ok(p.x <= 1e-9 && p.x + p.width >= box.width - 1e-9, `offsetX ${offsetX}`);
    assert.ok(p.y <= 1e-9 && p.y + p.height >= box.height - 1e-9, `offsetY ${-offsetX}`);
  }
});

test("zoom is clamped to 1–3×", () => {
  const img = { width: 1000, height: 1250 };
  const base = placeImage(img, box, { fit: "fill", zoom: 1, offsetX: 0, offsetY: 0 });
  assert.deepEqual(placeImage(img, box, { fit: "fill", zoom: 0.2, offsetX: 0, offsetY: 0 }), base);
  const max = placeImage(img, box, { fit: "fill", zoom: 10, offsetX: 0, offsetY: 0 });
  assert.ok(Math.abs(max.width - base.width * 3) < 1e-6);
});

test("wide photos default to fit, portrait photos to fill", () => {
  assert.equal(suggestedFit({ width: 1920, height: 1080 }, POST_FORMATS.portrait), "fit");
  assert.equal(suggestedFit({ width: 1600, height: 2000 }, POST_FORMATS.portrait), "fill");
  assert.equal(suggestedFit({ width: 1500, height: 1500 }, POST_FORMATS.portrait), "fill");
});

// ------------------------------------------------------------------
// Captions
// ------------------------------------------------------------------

const opts = { showPrice: true, website: "edgelineexports.com", phone: "(506) 232-4862" };

test("for-sale caption leads with FOR SALE and includes listing facts", () => {
  const caption = buildCaption(vehicle(), "for-sale", opts);
  assert.ok(caption.startsWith("FOR SALE | 2019 Lamborghini Huracán EVO Spyder"));
  assert.match(caption, /631 hp/);
  assert.match(caption, /\$289,000/);
  assert.ok(caption.length <= INSTAGRAM_CAPTION_LIMIT);
});

test("sold caption never shows a price or implies availability", () => {
  const caption = buildCaption(vehicle(), "sold", opts);
  assert.ok(caption.startsWith("SOLD | "));
  assert.doesNotMatch(caption, /\$289,000/);
  assert.doesNotMatch(caption, /for sale|available now/i);
});

test("price can be hidden and price-on-request listings never show $0", () => {
  assert.doesNotMatch(buildCaption(vehicle(), "for-sale", { ...opts, showPrice: false }), /\$289,000/);
  assert.doesNotMatch(buildCaption(vehicle({ price: 0 }), "for-sale", opts), /\$0\b/);
});

test("hashtags are accent-free, unique and capped", () => {
  const tags = buildHashtags(vehicle(), "for-sale");
  assert.ok(tags.length <= 10);
  assert.equal(new Set(tags.map((t) => t.toLowerCase())).size, tags.length);
  assert.ok(tags.includes("#LamborghiniHuracanEVO"));
  for (const tag of tags) assert.match(tag, /^#[A-Za-z0-9]+$/);
});

test("countHashtags counts hashtags only", () => {
  assert.equal(countHashtags("Hello #one #two\n#three and a#notatag"), 3);
});

// ------------------------------------------------------------------
// AI caption guardrails
// ------------------------------------------------------------------

const facts = "Vehicle: 2019 Lamborghini Huracán EVO Spyder\nhorsepower: 631 hp\nMileage: 12,450 mi\nPrice: $289,000";

test("AI caption is accepted when it only uses known figures", () => {
  const check = validateAiCaption(
    "FOR SALE | 2019 Lamborghini Huracán EVO Spyder\n\n631 hp, 12,450 mi. Priced at $289,000. 🔥\n\n#Lamborghini #Huracan",
    { facts, postType: "for-sale" },
  );
  assert.equal(check.ok, true);
  if (check.ok) assert.doesNotMatch(check.caption, /🔥/);
});

test("AI caption with invented figures is rejected", () => {
  const check = validateAiCaption("FOR SALE | 2019 Lamborghini Huracán EVO Spyder\n\nOnly 2 owners, 640 hp.", {
    facts,
    postType: "for-sale",
  });
  assert.equal(check.ok, false);
});

test("AI sold caption that implies availability is rejected", () => {
  const check = validateAiCaption("SOLD | 2019 Lamborghini Huracán EVO Spyder\n\nStill available — message us today.", {
    facts,
    postType: "sold",
  });
  assert.equal(check.ok, false);
});

test("AI caption hashtags are capped", () => {
  const tags = Array.from({ length: 20 }, (_, i) => `#tag${"abcdefghijklmnopqrst"[i]}`).join(" ");
  const check = validateAiCaption(`FOR SALE | 2019 Lamborghini Huracán EVO Spyder\n\n${tags}`, { facts, postType: "for-sale" });
  assert.equal(check.ok, true);
  if (check.ok) assert.equal(countHashtags(check.caption), 12);
});
