# Edgeline Exports

Website and admin for Edgeline Exports, an automotive acquisition, wholesale and export business. Next.js 14 (App Router) + TypeScript + Tailwind CSS, backed by Supabase (Postgres, Auth, Storage), transactional email via Resend, hosted on Vercel.

Public site: inventory with per-vehicle pages, sourcing / sell / contact forms, EN/FR and light/dark themes. Admin dashboard: inventory CMS with an AI listing assistant, an Instagram carousel generator, leads, testimonials and an email composer.

Taking over the site? Start with [`HANDOVER.md`](./HANDOVER.md): who owns which account, what it costs, day-to-day use, recovery, and the open checklist.

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in the values below
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## What you need to supply

Every variable is documented in [`.env.example`](./.env.example). Summary:

| Variable | Required | Where to get it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Same page — **server-only**, never expose to the client |
| `NEXT_PUBLIC_SITE_URL` | Recommended | The primary domain (`https://www.edgelineexports.com`). Drives canonical URLs, the sitemap, Open Graph and email links. |
| `ADMIN_EMAILS` | Recommended | Comma-separated emails allowed into `/admin`. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `EDGELINE_TEAM_EMAIL` (the business inbox: receives all notifications and replies) | For email | [resend.com](https://resend.com) once the sending domain is verified |
| `ANTHROPIC_API_KEY` (+ optional `AI_PROVIDER`, `AI_MODEL`, `AI_WEB_RESEARCH`) | For AI features | [console.anthropic.com](https://console.anthropic.com) → API keys. Without it the AI buttons show as unavailable. |
| `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` | Optional | The `content` value of each verification meta tag |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional | GA4 → Admin → Data streams (`G-…`) |
| `NEXT_PUBLIC_INSTAGRAM_URL` | Optional | Full profile URL; adds it to the footer and structured data |

## Scripts

```bash
npm run dev        # local dev server
npm run build      # production build
npm run lint       # ESLint
npm run typecheck  # TypeScript, no emit
npm test           # unit tests (node:test via tsx)
npm run test:e2e   # end-to-end tests in a real browser (see below)
```

### End-to-end tests

`npm run test:e2e` builds the app into `.next-e2e/` against an in-memory
stand-in for Supabase (`tests/e2e/mock-supabase.mjs`, seeded from
`tests/e2e/seed.mjs`), starts it, and drives it with Playwright. It never
touches the real Supabase project, sends no email and calls no AI provider.

It covers: no sideways scrolling on any public or admin page at ten
viewports from 320×568 to 1920×1080; the inquiry and report dialogs
(reachable on a 320×568 phone, focus handling, error recovery); gallery
navigation; admin sign-in redirects, the mobile drawer, status changes with
Undo, form validation and expired sessions; the post generator's download
buttons at every viewport, exported JPEG dimensions and ZIP contents; and an
axe-core WCAG 2.2 AA scan in both themes and the dashboard.

Options: `E2E_BROWSERS=chromium,webkit,firefox` (each engine must be
installed for Playwright, e.g. `npx playwright install webkit firefox`),
`E2E_SKIP_BUILD=1` to reuse the last build, `E2E_ONLY=<file part>` to run one
file. Server logs go to `test-results/`.

## Admin features

### AI listing assistant (Add / Edit Vehicle)

1. Type the car into **Vehicle Name** (e.g. `2023 Porsche 911 GT3 RS`) and press **Autofill**. This is the *quick* mode: it takes a few seconds, uses no web search, and every value is marked *verify* because it comes from the AI's general knowledge.
2. For sourced values press **Verify with sources**: the server researches the vehicle on the web (slower, up to about 30 seconds) and replaces the quick values with ones backed by live search results. It fills **only empty manufacturer fields**: year/make/model/trim, engine, power, torque, transmission, drivetrain, 0–60, top speed, fuel, body style, doors, seats and a 100–180 word description. Price, mileage, colours, condition, location, VIN, history and options are never touched.
3. AI-filled fields are highlighted and labelled *sourced* (backed by a live search result) or *verify*. Fields you had already typed are listed under "You already filled these" — tick any you want replaced.
4. **0–60 and top speed** are always requested (manufacturer claim or widely published figure; a figure from memory is marked *verify*). Top speed is stored as `296 km/h (184 mph)`, 0–60 as `3.0s`. Both are normal editable fields like the rest. Quick answers are cached by prompt version (`CACHE_VERSION` in `lib/ai/vehicle-autofill.ts`), so changing the prompts means bumping it.
5. Impossible or ambiguous names (e.g. a 2010 Huracán) fill nothing and offer suggestions instead.
6. **Undo autofill** restores the form; nothing is saved until you press Save, and listings are never published automatically.

Results are cached for 30 days per normalised vehicle name (a cached answer costs nothing); usage is rate-limited per admin (20/hour, 80/day) and logged in `ai_requests`.

**Cost.** Quick fill runs on Haiku (`AI_QUICK_MODEL`) and costs a fraction of a cent per car; *Verify with sources* uses the main model (`AI_MODEL`, Sonnet by default) plus up to 3 web searches and costs roughly 15–20 cents. Estimated spend for the month is computed from the token counts in `ai_requests`; once it reaches `AI_MONTHLY_BUDGET_USD` (default $10) AI autofill and caption polishing switch off until the 1st and say why. Set a spending limit in the Anthropic Console as a hard backstop.

### Inquiries (Dashboard → Inquiries)

Every public form (Sell Your Car, Dealer Services, vehicle inquiry and report, Source a Car, Contact) goes through one pipeline, `lib/inquiries/submit.ts`: honeypot, validation, per-IP rate limit, save, photos, emails. The visitor only sees "received" once the inquiry is stored; an email failure is logged but doesn't lose the inquiry. Each inquiry gets a reference (`EDG-XXXXXXXX`) shown to the visitor and in the dashboard.

- **Categories:** private sale, trade-in evaluation (seller has a dealership offer or is buying another vehicle), dealer appraisal (fresh trade or specialty unit), aged inventory, wholesale purchasing, dealer relationship, sourcing, inventory inquiry, report request, general contact. Defined once in `lib/inquiries/categories.ts`.
- **Statuses:** New, Under Review, Contacted, Offer Made, In Progress, Completed, Closed. The list can be searched (name, email, phone, reference) and filtered by status and category; **Archive** hides an inquiry without deleting it.
- **Photos:** sellers and dealers can attach up to 8 photos. The browser resizes them and uploads straight to the private `inquiry-photos` bucket through one-time signed URLs (`/api/inquiry-uploads`); when the form is sent, each file is checked by its bytes (JPEG, PNG, WebP or HEIC) before it is attached. Admins see them through links that expire after an hour. Photos from forms that were never sent are deleted after 24 hours.
- **Dashboard → Storage → Remove unused photos** deletes listing photos no vehicle uses (older than a day) and stale customer uploads.
- New inquiries email the business inbox (`EDGELINE_TEAM_EMAIL`, else the contact address) and send the customer a confirmation. Customer emails make no promises about reply times.
- The business figures on the home and About pages (vehicles sold, volume) live in `BUSINESS_STATS` in `lib/site.ts`; the turnaround text is in `lib/i18n/dictionary.ts`.

### Prices and mileage (Canadian in, both shown)

Vehicles are entered and stored in Canadian terms: **price in Canadian dollars, mileage in kilometres** (the Add/Edit form says so and previews the conversions). The public site shows both sides of the border: the Canadian figure first, then an approximate US equivalent: "$45,000 CAD" with "≈ US$32,900", and "85,000 km (52,820 mi)". Structured data uses CAD and kilometres. US dollars are rounded to the nearest $100; miles to the nearest 10.

The optional **VIN** (17 characters, no I, O or Q; upper-cased and tidied as you type) is saved with the vehicle's specs, shown in the Specifications list on the listing and added to the structured data. AI autofill never fills it.

The US figure uses the Bank of Canada's daily rate (`lib/fx.ts`, cached six hours). If that can't be reached, it falls back to a fixed rate (`FALLBACK_USD_PER_CAD` in `lib/fx-rate.ts`, 0.72) and logs a warning; set `USD_PER_CAD` (e.g. `0.73`) to pin a rate instead. Admin screens, emails and inquiry records stay in CAD and km. The `supabase/seed.sql` sample rows are read as CAD and km too.

### Instagram post generator (Edit Vehicle)

**Generate For Sale Post** / **Generate Sold Post** open a studio that builds a 4:5 (1080×1350) or 1:1 (1080×1080) carousel from the listing photos: branded cover, photo slides, optional specs and contact slides (up to 20 slides; at least 5 when the listing has 5+ photos). You can include/exclude and reorder photos, pick the cover, switch fill/fit, zoom and drag to reposition, and edit every text. Downloads: a ZIP (`<slug>-<type>/01-cover.jpg … caption.txt`), all slides, the current slide, or the device share sheet. On phones and tablets, **Save all** and **This slide** open the share sheet instead (choose *Save Images* to put them in Photos), because mobile browsers save downloads to Files and iOS blocks more than one download per tap; phones that can't share files get a single ZIP. The caption is written from listing data; **Refine with AI** optionally polishes it and is rejected if it adds figures not on the listing. Generating a post never changes the listing's status.

### Dashboard sign-in security

- **Show/hide password:** the eye button in each password field.
- **New sign-in alerts:** the first time a new session opens the dashboard after a password sign-in, the account's email gets a "New sign-in" alert (time, device, approximate location, IP) with *"If this was you, you can ignore this email"* and a reset button. Each session alerts once; the last alerted session id is kept in the user's `app_metadata.last_sign_in_alert_session`.
- **Forgot password:** *Forgot password?* on the sign-in page emails a branded one-time reset link (`/api/auth/password-reset`, built with Supabase `auth.admin.generateLink`). The response is the same whether or not the address has an account. The token is only spent when the new password is submitted, so mail scanners that pre-open links can't use it up. Saving a new password signs out every other session and sends a "password changed" confirmation.
- All three emails need Resend configured (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`). When `ADMIN_EMAILS` is set, only those addresses can request a reset.


- Per-vehicle titles, descriptions, canonical URLs, Open Graph images and `Car` structured data (offer only when a price is shown); `Organization`, `WebSite`, `BreadcrumbList` and `ItemList` elsewhere.
- `/sitemap.xml` (with listing images) and `/robots.txt`; admin and API routes send `X-Robots-Tag: noindex`.
- Changing a vehicle's year/make/model/trim regenerates its slug and records the old one in `vehicle_slug_redirects`, which permanently redirects to the new URL. Sold listings stay live with a "sold" notice and similar cars.

## Database

Schema and seed data live in `supabase/`:

- `supabase/migrations/` — run these against your Supabase project in filename order (via the SQL editor, or `supabase db push` if you use the Supabase CLI). `20261208000000_listing_seo_and_ai.sql` adds `vehicles.trim`, slug redirects and the AI usage/cache tables; `20261212000000_acquisition_inquiries.sql` adds the inquiry categories and statuses, `leads.reference/archived_at/province`, the `inquiry_photos` table and the private `inquiry-photos` bucket. All are additive.
- `supabase/seed.sql` — 10 **sample** vehicles for local/staging only. Never run it against production.

## Project structure

```
app/                    Routes (App Router) — public pages, /admin, /api
components/layout/      Nav, Footer, PageHeader, Breadcrumbs
components/loading/     Brand intro + navigation progress
components/admin/ai/    AI listing assistant UI
components/admin/social/ Instagram post studio
lib/ai/                 AI provider abstraction, autofill + caption logic
lib/seo/                Metadata, JSON-LD, sitemap helpers
lib/social/             Carousel planning, rendering, captions, export
lib/supabase/           Browser / server / admin Supabase clients
supabase/               SQL migrations + seed data
tests/                  Unit tests; tests/e2e/ end-to-end suite + Supabase mock
```

## Analytics

- **Vercel Web Analytics** (page views) and **Speed Insights** (real-user
  Core Web Vitals) are installed with the official `@vercel/analytics` and
  `@vercel/speed-insights` packages. They load only on Vercel deployments and
  start collecting once each is **enabled for the project in the Vercel
  dashboard** (Project → Analytics, Project → Speed Insights). Both are
  cookieless; `/admin` is never reported and query strings are stripped
  before sending, so search terms and form data are not collected.
- Google Analytics 4 loads only when `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set.

## Deploying

Standard Vercel flow: import the repo, set the env vars above, deploy. Preview deployments are created automatically for PR branches.
