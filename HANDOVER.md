# Edgeline Exports: handover notes

Plain-English summary of what the site is, who owns what, what it costs, how to run it day to day, and what is still open. No passwords or keys are stored here; they live in each service's dashboard.

Last reviewed: 15 December 2026.

## 1. What the site is

www.edgelineexports.com is the public website and admin dashboard for Edgeline Exports, an automotive acquisition, wholesale and export business based in Moncton, NB.

- **Public site:** home, Sell Your Car, Dealer Services, Wholesale & Exports, Inventory (with a page for every vehicle, including sold ones), Source a Car, About, Contact, Privacy. English and French for the interface, light and dark themes.
- **Admin dashboard** (`/admin`, sign-in required): inventory (add, edit, mark sold), inquiries with photos, testimonials, an email composer, an AI listing assistant, and an Instagram post generator.
- Every form on the site goes into one pipeline: it is saved first, then the business inbox and the customer are emailed. A visitor only sees "received" once the inquiry is safely stored.

Business figures shown on the site (3,000+ vehicles sold, $200M+ volume, 48 to 72 hour turnaround) were confirmed by the client. They live in `BUSINESS_STATS` in `lib/site.ts` and the turnaround text in `lib/i18n/dictionary.ts`.

## 2. Accounts: who owns what

Fill in the last column when handing over. Anything marked "you" is under the developer's account today.

| Service | What it does | Where it lives today | Owner / billing contact |
| --- | --- | --- | --- |
| GitHub | The code | Repository `FunmbiO/EdgelineExports` (personal account) | |
| Vercel | Hosting, deploys, domains | Team `funmbios-projects`, project `edgeline-exports`, **Hobby plan** | |
| Supabase | Database, sign-in, photo storage | Org "FunmbiO's Org", project "Edgeline Exports" (us-west-2), **Free plan** | |
| Resend | Sends the emails | Account under the developer | |
| Anthropic | AI listing assistant and caption polish | API key set in Vercel | |
| Domain registrar | edgelineexports.com and edgelineexports.ca | | |
| Google | Search Console, Business Profile, optional Analytics | | |

Domains: `www.edgelineexports.com` is the main address. `edgelineexports.com` (no www), `edgelineexports.ca` and `www.edgelineexports.ca` all redirect permanently to it.

## 3. Costs and plan limits (decisions needed)

**Hosting is currently on free plans. For a business site that clients rely on, two upgrades are recommended.**

1. **Supabase Free plan.** Free projects pause automatically after about a week without activity, which takes the whole site (inventory, forms, admin) offline until someone restores it in the dashboard. Free also has no automatic backups. Upgrading to Pro removes the pause and adds daily backups. Until then, keep the project active and export a backup now and then (Supabase dashboard, Database, Backups, or `pg_dump`).
2. **Vercel Hobby plan.** Hobby is meant for personal, non-commercial projects under Vercel's terms, and keeps runtime logs for only one hour. A business site belongs on Pro.
3. **Resend:** the free tier has a monthly email limit; check it against expected inquiry volume.
4. **Anthropic (AI):** pay-as-you-go. The site stops AI features by itself once estimated spend reaches `AI_MONTHLY_BUDGET_USD` (default $10 per month). Also set a spending limit in the Anthropic console as a hard backstop. Quick autofill costs a fraction of a cent per car; "Verify with sources" is roughly 15 to 20 cents.

Not enabled yet: Vercel Web Analytics and Speed Insights (switch on in the Vercel project dashboard; the code is already in place) and Google Analytics (set `NEXT_PUBLIC_GA_MEASUREMENT_ID`).

## 4. Settings (environment variables)

All of these are set in Vercel, Project, Settings, Environment Variables. Values are never in the repository. Names and purpose are in `.env.example`. In production the following are set: the Supabase URL and keys, `NEXT_PUBLIC_SITE_URL`, `ADMIN_EMAILS`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `EDGELINE_TEAM_EMAIL` (the business inbox that receives every inquiry), and `ANTHROPIC_API_KEY`.

Changing a variable needs a redeploy to take effect. The Supabase service-role key and the other secret keys must never be put in client code or shared.

## 5. Day-to-day: how to run it

- **Add a car:** Admin, Inventory, Add Vehicle. Prices are entered in Canadian dollars and mileage in kilometres; the public site shows the US dollar and mile equivalents beside them. Type the car's name and press Autofill to pre-fill specs (every AI value is marked "verify"; check it). VIN is optional and shown publicly. Add photos, then set the status to Available.
- **Mark a car sold:** change its status to Sold. It stays on the site with a "sold" notice and similar cars. A price of 0 shows as "Price on request" (struck through when sold). A mileage of 0 is treated as "not recorded" and is hidden.
- **Inquiries:** Admin, Inquiries. Search, filter by status or type, open one to see details and photos (photo links expire after an hour), change the status, archive instead of deleting.
- **Cleanup:** Admin, Dashboard, Storage, "Remove unused photos" removes listing photos no car uses and stale customer uploads.
- **Instagram posts:** open a car, then "Generate For Sale Post" or "Generate Sold Post".
- **Add an admin:** create the user in Supabase (Authentication, Users), then add their email to `ADMIN_EMAILS` in Vercel and redeploy. Only listed emails can reach `/admin`.
- **Forgot password:** "Forgot password?" on the sign-in page emails a one-time link.
- **Change business facts** (stats, turnaround): see section 1.

Search results: after adding or editing cars, the sitemap and listing pages refresh within about five minutes.

## 6. Deploying and recovering

- Production deploys automatically from the `main` branch on GitHub. Work happens on a branch (`overhaul`), is tested, then merged to `main`.
- **Roll back a bad deploy:** Vercel dashboard, Deployments, pick the last good production deployment, "Promote to Production" (or "Instant Rollback").
- **Before merging:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:e2e` (see README). The end-to-end suite runs against a mock database and never touches live data.
- **Database changes** are SQL files in `supabase/migrations/`, applied in filename order. All are already applied to the live project. Never run `supabase/seed.sql` on production (it contains sample cars).
- **Restore a paused Supabase project:** Supabase dashboard, open the project, "Restore project".

## 7. Known limitations and risks

- **Next.js 14.2.35 is the last 14.x release, and `npm audit` reports security advisories that are only fixed by upgrading to a newer major version (Next 15 or 16).** Many listed items concern self-hosted servers, Windows hosts, Pages Router or rewrites, which this Vercel App Router site does not use, but not every item has been ruled out. Plan the upgrade as its own small project (roughly one to two days including testing). The other audit findings (zod, fast-uri, source-map-js) were updated on 15 December 2026.
- **Language:** French covers the interface only. Vehicle descriptions and anything entered in the admin appear in the language they were typed in. Search engines index the English pages only.
- **AVIF photos:** vehicle photos uploaded as AVIF cannot be used in the generated social-share preview image (it falls back to a branded card). New uploads are converted to JPEG.
- **Vercel custom analytics events** (such as "inquiry submitted") need a paid Vercel plan. Page views and web vitals work on any plan.
- The first-load logo animation uses artwork traced from line drawings. Confirm the rights to that artwork before relying on it commercially (section 8).

## 8. Pre-handover checklist (owner steps; none of these can be done from code)

- [ ] Move Supabase to Pro (or accept the pause and no-backup risk in writing). Then enable "Leaked password protection" in Supabase Auth.
- [ ] Move Vercel to Pro under the client's or the agency's team.
- [ ] Send one real test inquiry from the live site (with a photo) and confirm **both** emails arrive: the business inbox and the customer confirmation. Confirm the sending domain is verified in Resend.
- [ ] Delete the leftover test data when ready: two test inquiries (12 December), one test photo, and the backup schema `cleanup_backup_20261212` (kept so the earlier cleanup can be reversed).
- [ ] Confirm the two cars entered before the CAD and km change (2027 Mercedes-Benz G 63 AMG, 2020 Corvette Stingray 1LT) show the correct price and mileage.
- [ ] Confirm the wording "inspected and history-verified" in the site copy reflects actual practice.
- [ ] Confirm the right to use the intro line-drawing artwork, or replace it.
- [ ] Look at the site on a real iPhone (Safari) and an Android phone, including the inquiry form with the keyboard open and the Instagram generator's Share button.
- [ ] Search Console: the sitemap is `https://www.edgelineexports.com/sitemap.xml`. The "Page with redirect" and old-URL notices are expected (redirects are intentional).
- [ ] Google Business Profile claimed under the client's Google account.
- [ ] Transfer ownership of every account in section 2, then rotate the keys (Supabase service-role, Resend, Anthropic) so the old holder no longer has access, and update them in Vercel.
- [ ] Confirm the right people are in `ADMIN_EMAILS` and in Supabase Authentication, and remove anyone who should not have access.
