// Deterministic fixture data for the mock Supabase server. Covers the cases
// the UI has to handle: available / reserved / sold / draft, price on
// request, no photos, a large gallery and long names.

export const TEST_ADMIN = {
  email: "owner@edgeline.test",
  password: "correct-horse-battery",
  user: {
    id: "00000000-0000-4000-8000-00000000a001",
    aud: "authenticated",
    role: "authenticated",
    email: "owner@edgeline.test",
    email_confirmed_at: "2026-01-01T00:00:00Z",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
};

export const FIXTURE_PHOTOS = Array.from({ length: 14 }, (_, i) => `car-${String(i + 1).padStart(2, "0")}.jpg`);

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// Two private photos on the seeded private-sale inquiry (lead 107).
export const INQUIRY_PHOTO_FIXTURES = [
  { path: `leads/${id(107)}/front.jpg`, fixture: "car-01.jpg" },
  { path: `leads/${id(107)}/odometer.jpg`, fixture: "car-02.jpg" },
];

const day = (n) => new Date(Date.UTC(2026, 10, 30) - n * 86400000).toISOString();
export function buildSeed(origin) {
  const photo = (i) => `${origin}/storage/v1/object/public/vehicle-images/fixtures/${FIXTURE_PHOTOS[i % FIXTURE_PHOTOS.length]}`;
  const gallery = (start, count, label) =>
    Array.from({ length: count }, (_, k) => ({ url: photo(start + k), alt: `${label} photo ${k + 1}`, sortOrder: k }));

  const vehicle = (n, v) => ({
    id: id(n),
    created_at: day(n),
    updated_at: day(n),
    badge: null,
    trim: null,
    color: null,
    description: null,
    specs: {},
    images: [],
    ...v,
  });

  const vehicles = [
    vehicle(1, {
      slug: "2023-porsche-911-gt3-rs", year: 2023, make: "Porsche", model: "911", trim: "GT3 RS",
      price: 329000, mileage: 1200, color: "Guards Red", status: "available", badge: "Featured",
      description: "A collector-grade GT3 RS with factory Weissach package and full service history.\n\nOne owner from new, delivered in Guards Red over black Race-Tex.",
      specs: { engine: "4.0L naturally aspirated flat-six", horsepower: "518 hp", torque: "342 lb-ft", transmission: "7-speed PDK", drivetrain: "RWD", "0-60": "3.0s", topSpeed: "184 mph", fuelType: "Gasoline", bodyStyle: "Coupe", doors: "2", seats: "2", interiorColor: "Black Race-Tex", condition: "Used", location: "Moncton, NB" },
      images: gallery(0, 8, "2023 Porsche 911 GT3 RS"),
    }),
    vehicle(2, {
      slug: "2021-lamborghini-huracan-evo-spyder", year: 2021, make: "Lamborghini", model: "Huracán EVO", trim: "Spyder",
      price: 289000, mileage: 8400, color: "Verde Mantis", status: "sold",
      specs: { engine: "5.2L V10", horsepower: "631 hp", transmission: "7-speed dual-clutch", drivetrain: "AWD" },
      images: gallery(3, 6, "2021 Lamborghini Huracán EVO Spyder"),
    }),
    vehicle(3, {
      slug: "2022-ferrari-f8-tributo", year: 2022, make: "Ferrari", model: "F8 Tributo",
      price: 345000, mileage: 3100, color: "Rosso Corsa", status: "reserved",
      specs: { engine: "3.9L twin-turbo V8", horsepower: "710 hp", transmission: "7-speed dual-clutch", drivetrain: "RWD" },
      images: gallery(6, 5, "2022 Ferrari F8 Tributo"),
    }),
    vehicle(4, {
      slug: "2020-mclaren-720s", year: 2020, make: "McLaren", model: "720S",
      price: 0, mileage: 9800, color: "Papaya Spark", status: "available",
      specs: { engine: "4.0L twin-turbo V8", horsepower: "710 hp" },
      images: gallery(9, 3, "2020 McLaren 720S"),
    }),
    vehicle(5, {
      slug: "2019-mercedes-amg-g63", year: 2019, make: "Mercedes-AMG", model: "G 63",
      price: 168000, mileage: 22100, color: "Obsidian Black", status: "available",
      specs: { engine: "4.0L twin-turbo V8", drivetrain: "AWD" },
      images: [],
    }),
    vehicle(6, {
      slug: "2024-bmw-m4-csl", year: 2024, make: "BMW", model: "M4", trim: "CSL",
      price: 142000, mileage: 450, color: "Frozen Brooklyn Grey", status: "draft",
      images: gallery(2, 2, "2024 BMW M4 CSL"),
    }),
    vehicle(7, {
      slug: "2018-audi-r8-v10-plus", year: 2018, make: "Audi", model: "R8", trim: "V10 Plus",
      price: 139000, mileage: 18700, color: "Suzuka Grey", status: "available",
      specs: { engine: "5.2L V10", horsepower: "610 hp", transmission: "7-speed S tronic", drivetrain: "AWD" },
      images: gallery(0, 14, "2018 Audi R8 V10 Plus"),
    }),
    vehicle(8, {
      slug: "2021-rolls-royce-cullinan-black-badge", year: 2021, make: "Rolls-Royce", model: "Cullinan", trim: "Black Badge",
      price: 489000, mileage: 6200, color: "Diamond Black with Mandarin Coachline", status: "available",
      specs: { engine: "6.75L twin-turbo V12", horsepower: "592 hp", drivetrain: "AWD" },
      images: gallery(4, 4, "2021 Rolls-Royce Cullinan Black Badge"),
    }),
    vehicle(9, {
      slug: "2022-porsche-taycan-turbo-s", year: 2022, make: "Porsche", model: "Taycan", trim: "Turbo S",
      price: 189000, mileage: 11000, color: "Frozen Blue", status: "sold",
      images: gallery(7, 3, "2022 Porsche Taycan Turbo S"),
    }),
  ];

  const lead = (n, v) => ({
    id: id(100 + n), created_at: day(n / 4), updated_at: day(n / 4), phone: null, notes: null,
    reference: `EDG-${String(100 + n).padStart(8, "0")}`, province: null, archived_at: null, ...v,
  });
  const leads = [
    lead(1, { name: "Jordan Avery", email: "jordan.avery@example.com", phone: "(506) 555-0142", source: "inquiry", status: "new" }),
    lead(2, { name: "Priya Nandakumar", email: "priya.n@example.com", source: "sourcing", status: "new" }),
    lead(3, { name: "Marc-André Thériault", email: "ma.theriault@example.com", phone: "(506) 555-0188", source: "sell", status: "contacted", notes: "Sent valuation range; waiting on service records." }),
    lead(4, { name: "Chris O'Neill", email: "chris.oneill@example.com", source: "report", status: "in_progress" }),
    lead(5, { name: "Dana Whitfield", email: "dana.whitfield@example.com", source: "contact", status: "closed", notes: "Purchased the Taycan." }),
    // "active" is the old status; it must still display (as In Progress).
    lead(6, { name: "Sam Lee", email: "sam.lee@example.com", source: "inquiry", status: "active" }),
    lead(7, { name: "Renée Gallant", email: "renee.gallant@example.com", phone: "(506) 555-0177", source: "trade_in", status: "under_review", province: "NB" }),
    lead(8, { name: "Northshore Motors", email: "used@northshore.example.com", phone: "(902) 555-0110", source: "aged_inventory", status: "offer_made", province: "NS" }),
    lead(9, { name: "Old Archive", email: "old.archive@example.com", source: "contact", status: "closed", archived_at: day(5) }),
  ];

  const form_submissions = [
    { id: id(201), type: "inquiry", lead_id: id(101), created_at: day(0.25), ip_address: "203.0.113.5", payload: { name: "Jordan Avery", email: "jordan.avery@example.com", phone: "(506) 555-0142", message: "Is the GT3 RS still available? Can you ship to Halifax?", vehicleSlug: "2023-porsche-911-gt3-rs", vehicleMake: "Porsche", vehicleModel: "911", vehicleYear: 2023, vehiclePrice: 329000 } },
    { id: id(202), type: "sourcing", lead_id: id(102), created_at: day(0.5), ip_address: "203.0.113.6", payload: { name: "Priya Nandakumar", email: "priya.n@example.com", make: "Porsche", model: "911 Turbo S", yearRange: "2021–2024", budget: "$250k–$300k", notes: "Prefer PTS colours." } },
    { id: id(204), type: "trade_in", lead_id: id(107), created_at: day(1.75), ip_address: "203.0.113.8", payload: { year: "2019", make: "Honda", model: "CR-V", trim: "EX-L", mileage: "86,000", mileageUnit: "km", condition: "good", location: "Moncton", province: "NB", circumstance: "dealer_offer", offerAmount: "18,500", dealershipName: "Riverview Toyota", dealershipProvince: "NB", name: "Renée Gallant", email: "renee.gallant@example.com", phone: "(506) 555-0177", preferredContact: "phone" } },
    { id: id(205), type: "aged_inventory", lead_id: id(108), created_at: day(2), ip_address: "203.0.113.9", payload: { dealershipName: "Northshore Motors", position: "Used Car Manager", province: "NS", request: "aged_inventory", unitCount: "6", details: "Six units over 90 days; mostly trucks." } },
    { id: id(203), type: "sell", lead_id: id(103), created_at: day(0.75), ip_address: "203.0.113.7", payload: { name: "Marc-André Thériault", email: "ma.theriault@example.com", year: "2019", make: "Audi", model: "RS 5", mileage: "41,000", details: "Clean title, winter tires included." } },
  ];

  const testimonials = [
    { id: id(301), name: "Alex P.", quote: "Seamless cross-border purchase. The car arrived exactly as described, with every document in order.", location: "Halifax, NS", featured: true, created_at: day(20), updated_at: day(20) },
    { id: id(302), name: "Morgan R.", quote: "They found the exact spec I wanted in three weeks.", location: "Boston, MA", featured: true, created_at: day(40), updated_at: day(40) },
    { id: id(303), name: "Taylor K.", quote: "Fair offer on my trade and a painless process.", location: null, featured: false, created_at: day(60), updated_at: day(60) },
  ];

  const sent_emails = [
    { id: id(401), recipient_email: "jordan.avery@example.com", subject: "Your GT3 RS inquiry", message: "Hi Jordan, thanks for reaching out…", status: "sent", error: null, created_at: day(0.2) },
    { id: id(402), recipient_email: "bounce@example.com", subject: "Follow-up", message: "…", status: "failed", error: "Domain not verified", created_at: day(3) },
  ];

  const inquiry_photos = INQUIRY_PHOTO_FIXTURES.map((photo, i) => ({
    id: id(501 + i), lead_id: id(107), storage_path: photo.path, content_type: "image/jpeg", size_bytes: 1000, created_at: day(1.75),
  }));

  return { vehicles, leads, form_submissions, inquiry_photos, testimonials, sent_emails, vehicle_slug_redirects: [], ai_requests: [], ai_vehicle_cache: [] };
}
