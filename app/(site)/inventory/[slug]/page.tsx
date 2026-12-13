import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import VehicleGallery from "@/components/inventory/VehicleGallery";
import VehicleRequestDialog from "@/components/inventory/VehicleRequestDialog";
import CarGrid from "@/components/inventory/CarGrid";
import JsonLd from "@/components/seo/JsonLd";
import {
  getRedirectedVehicleSlug,
  getSimilarVehicles,
  getVehicleBySlug,
} from "@/lib/vehicles";
import { formatPrice, formatMileageBoth, formatPriceUsd } from "@/lib/format";
import { getUsdPerCad } from "@/lib/fx";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  buildVehicleJsonLd,
  buildVehicleMetaDescription,
  buildVehiclePageTitle,
  vehicleImageAlt,
  vehiclePath,
} from "@/lib/seo/vehicle";
import { SPEC_FIELDS, getOrderedSpecEntries, getVehicleTitle, hasPublicPrice } from "@/lib/vehicle-specs";
import type { Vehicle } from "@/types/vehicle";

export const revalidate = 300;

const SLUG_PATTERN = /^[a-z0-9-]{1,120}$/;

async function resolveVehicle(slug: string): Promise<Vehicle> {
  if (!SLUG_PATTERN.test(slug)) notFound();

  const vehicle = await getVehicleBySlug(slug);
  if (vehicle) return vehicle;

  const redirectedSlug = await getRedirectedVehicleSlug(slug);
  if (redirectedSlug) permanentRedirect(`/inventory/${redirectedSlug}`);
  notFound();
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const vehicle = await resolveVehicle(params.slug);

  return buildPageMetadata({
    title: buildVehiclePageTitle(vehicle),
    description: buildVehicleMetaDescription(vehicle),
    path: vehiclePath(vehicle),
  });
}

export default async function VehicleDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const vehicle = await resolveVehicle(params.slug);
  const [locale, similarVehicles, usdPerCad] = await Promise.all([getLocale(), getSimilarVehicles(vehicle, 3), getUsdPerCad()]);
  const t = getDictionary(locale);

  const isSold = vehicle.status === "sold";
  const isReserved = vehicle.status === "reserved";
  const title = getVehicleTitle(vehicle);
  const specEntries = getOrderedSpecEntries(vehicle.specs);
  const specLabel = (key: string) =>
    t.inventory.specs[key as keyof typeof t.inventory.specs] ??
    SPEC_FIELDS.find((field) => field.key === key)?.label ??
    key;

  const galleryVehicle = {
    ...vehicle,
    images: vehicle.images.map((img, index) => ({
      ...img,
      alt: vehicleImageAlt(vehicle, index, vehicle.images.length, img.alt),
    })),
  };

  const inquiryVehicle = {
    slug: vehicle.slug,
    year: vehicle.year,
    make: vehicle.make,
    model: vehicle.trim ? `${vehicle.model} ${vehicle.trim}` : vehicle.model,
    price: vehicle.price,
  };

  const priceText = hasPublicPrice(vehicle) ? formatPrice(vehicle.price) : t.inventory.priceOnRequest;
  const usdText = hasPublicPrice(vehicle) ? `≈ ${formatPriceUsd(vehicle.price, usdPerCad)}` : null;
  const statusLabel = isSold ? t.inventoryFilters.sold : isReserved ? t.inventory.reserved : t.inventoryFilters.available;
  const headLabel = vehicle.badge && !isSold ? `${vehicle.badge} · ${statusLabel}` : statusLabel;
  const assurances = [t.trustSignals.askTitle, t.trustSignals.sellDescription, t.trustSignals.marketsTitle];

  return (
    <div className="bg-surface">
      <JsonLd data={buildVehicleJsonLd(vehicle)} />

      <div className="site-wrap">
        <div className="pt-6">
          <Breadcrumbs
            crumbs={[
              { name: t.footer.home, path: "/" },
              { name: t.pageHeaders.inventory.label, path: "/inventory" },
              { name: title, path: vehiclePath(vehicle) },
            ]}
          />
        </div>

        <div className="pb-8 pt-8 sm:pt-12">
          <p className="ui-label">{headLabel}</p>
          <h1 className="mt-2 font-serif text-[clamp(2.2rem,5.6vw,4.2rem)] font-light leading-[1.02] tracking-[-0.015em] text-ink">
            {title}
          </h1>
          <p className="mt-2 text-ink-muted">
            {formatMileageBoth(vehicle.mileage)}
            {vehicle.color ? ` · ${vehicle.color}` : ""}
          </p>
        </div>

        {isSold && (
          <div
            role="status"
            className="mb-10 flex flex-col gap-5 border-b border-t border-b-line border-t-ink py-6 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <h2 className="font-serif text-2xl font-light text-ink">{t.inventory.soldTitle}</h2>
              <p className="mt-1 max-w-2xl text-ink-soft">{t.inventory.soldBody}</p>
            </div>
            <Link href="/source-a-car" className="btn btn-primary shrink-0">
              {t.inventory.sourceSimilar}
            </Link>
          </div>
        )}

        {/* minmax(0, …) lets the gallery's thumbnail strip scroll instead of
            widening the page on phones. */}
        <div className="grid grid-cols-1 items-start gap-12 pb-16 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)] lg:gap-20">
          <div className="min-w-0">
            <VehicleGallery vehicle={galleryVehicle} />

            {vehicle.description && (
              <section aria-labelledby="overview-heading" className="mt-12">
                <h2 id="overview-heading" className="font-serif text-3xl font-light text-ink">
                  {t.inventory.overview}
                </h2>
                <div className="mt-4 max-w-[60ch] space-y-4 text-ink-soft">
                  {vehicle.description
                    .split(/\n{2,}/)
                    .map((paragraph) => paragraph.trim())
                    .filter(Boolean)
                    .map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                </div>
              </section>
            )}

            {specEntries.length > 0 && (
              <section aria-labelledby="specifications-heading" className="mt-12">
                <h2 id="specifications-heading" className="font-serif text-3xl font-light text-ink">
                  {t.inventory.specifications}
                </h2>
                <dl className="mt-4">
                  {specEntries.map(([key, value], index) => (
                    <div
                      key={key}
                      className={`flex justify-between gap-4 border-t py-3.5 ${index === 0 ? "border-ink" : "border-line"}`}
                    >
                      <dt className="ui-label pt-0.5">{specLabel(key)}</dt>
                      <dd className="text-right text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>

          <aside aria-label={title} className="border-t border-ink pt-5 lg:sticky lg:top-24">
            <p className="ui-label">{statusLabel}</p>
            <p
              className={`mb-5 mt-2.5 font-serif text-[clamp(2.4rem,4vw,3.4rem)] font-normal leading-none tabular-nums ${
                isSold ? "text-ink-muted line-through" : "text-edgeline-red"
              }`}
            >
              {priceText}
            </p>
            {usdText && !isSold && (
              <p className="-mt-3 mb-5 text-sm tabular-nums text-ink-muted">
                {usdText}
                <span className="sr-only"> (approximate US dollars)</span>
              </p>
            )}

            {isReserved && (
              <div className="mb-4 border-t border-line pt-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink">{t.inventory.reservedTitle}</p>
                <p className="mt-1 text-sm text-ink-soft">{t.inventory.reservedBody}</p>
              </div>
            )}

            {!isSold && (
              <div className="flex flex-col gap-2.5">
                {/* On phones the inquiry button lives in the bar at the foot of the page. */}
                <VehicleRequestDialog kind="inquiry" locale={locale} vehicle={inquiryVehicle} usdPerCad={usdPerCad} triggerClassName="hidden w-full lg:inline-flex" />
                <VehicleRequestDialog kind="report" locale={locale} vehicle={inquiryVehicle} usdPerCad={usdPerCad} triggerClassName="w-full" />
              </div>
            )}

            {hasPublicPrice(vehicle) && <p className="mt-5 text-xs leading-relaxed text-ink-muted">{t.inventory.fxNote}</p>}

            <ul className="mt-6 text-sm text-ink-soft">
              {assurances.map((item) => (
                <li key={item} className="border-t border-line py-3">
                  {item}
                </li>
              ))}
            </ul>
            <Link href="/inventory" className="tlink">
              {t.inventory.backToInventory}
            </Link>
          </aside>
        </div>

        {similarVehicles.length > 0 && (
          <section aria-labelledby="similar-heading" className="border-t border-line pb-20 pt-14 sm:pb-28 sm:pt-20">
            <p className="ui-label mb-2.5">{t.inventory.similarEyebrow}</p>
            <h2 id="similar-heading" className="site-h2">
              {isSold ? t.inventory.similarTitleSold : t.inventory.similarTitle}
            </h2>
            <div className="mt-10">
              <CarGrid vehicles={similarVehicles} />
            </div>
          </section>
        )}
      </div>

      {!isSold && (
        <div className="sticky bottom-0 z-40 flex items-center gap-4 border-t border-ink bg-surface px-5 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-3 lg:hidden">
          <div className="flex-none">
            <p className="font-serif text-2xl leading-none tabular-nums text-edgeline-red">{priceText}</p>
            {usdText && <p className="mt-1 text-[11px] tabular-nums text-ink-muted">{usdText}</p>}
          </div>
          <VehicleRequestDialog kind="inquiry" locale={locale} vehicle={inquiryVehicle} usdPerCad={usdPerCad} triggerClassName="min-h-[46px] flex-1 px-3" />
        </div>
      )}
    </div>
  );
}
