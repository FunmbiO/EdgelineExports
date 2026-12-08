import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import VehicleGallery from "@/components/inventory/VehicleGallery";
import TrustSignals from "@/components/inventory/TrustSignals";
import VehicleRequestDialog from "@/components/inventory/VehicleRequestDialog";
import CarCard from "@/components/inventory/CarCard";
import JsonLd from "@/components/seo/JsonLd";
import {
  getRedirectedVehicleSlug,
  getSimilarVehicles,
  getVehicleBySlug,
} from "@/lib/vehicles";
import { formatPrice, formatMileage } from "@/lib/format";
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
  const [locale, similarVehicles] = await Promise.all([getLocale(), getSimilarVehicles(vehicle, 3)]);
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

  return (
    <div className="bg-surface">
      <JsonLd data={buildVehicleJsonLd(vehicle)} />

      <div className="border-b border-theme-border px-4 py-10 md:px-8 md:py-14">
        <div className="mx-auto max-w-7xl">
          <Breadcrumbs
            crumbs={[
              { name: t.footer.home, path: "/" },
              { name: t.pageHeaders.inventory.label, path: "/inventory" },
              { name: title, path: vehiclePath(vehicle) },
            ]}
          />
          <p className="mt-6 font-condensed text-sm uppercase tracking-[0.3em] text-edgeline-red">
            {isSold ? t.inventoryFilters.sold : t.pageHeaders.inventory.label}
          </p>
          <h1 className="mt-2 text-balance font-heading text-4xl text-surface-foreground sm:text-5xl md:text-6xl">
            {title}
          </h1>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-12 md:px-8">
        {isSold && (
          <div
            role="status"
            className="edge-accent-left mb-10 flex flex-col gap-4 border border-theme-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <h2 className="font-condensed text-sm uppercase tracking-wider text-card-foreground">
                {t.inventory.soldTitle}
              </h2>
              <p className="mt-1 max-w-2xl font-body text-sm text-card-foreground/70">{t.inventory.soldBody}</p>
            </div>
            <Link
              href="/source-a-car"
              className="shrink-0 bg-edgeline-red px-6 py-3 text-center font-condensed text-sm uppercase tracking-wider text-edgeline-white transition-colors hover:bg-edgeline-red-dark"
            >
              {t.inventory.sourceSimilar}
            </Link>
          </div>
        )}

        {/* grid-cols-1 (not the implicit auto column) lets the gallery's
            thumbnail strip scroll instead of widening the page on phones. */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          <VehicleGallery vehicle={galleryVehicle} />

          <div className="min-w-0">
            <p className="font-body text-surface-foreground/60">
              {formatMileage(vehicle.mileage)}
              {vehicle.color ? ` · ${vehicle.color}` : ""}
            </p>
            <p
              className={`mt-2 font-display text-4xl ${
                isSold ? "text-surface-foreground/40 line-through" : "text-edgeline-red"
              }`}
            >
              {hasPublicPrice(vehicle) ? formatPrice(vehicle.price) : t.inventory.priceOnRequest}
            </p>

            {isReserved && (
              <div className="mt-6 border border-theme-border p-4">
                <p className="font-condensed text-xs uppercase tracking-wider text-surface-foreground">
                  {t.inventory.reservedTitle}
                </p>
                <p className="mt-1 font-body text-sm text-surface-foreground/70">{t.inventory.reservedBody}</p>
              </div>
            )}

            {specEntries.length > 0 && (
              <section aria-labelledby="specifications-heading" className="mt-8 border-t border-theme-border pt-8">
                <h2
                  id="specifications-heading"
                  className="font-condensed text-sm uppercase tracking-wider text-surface-foreground"
                >
                  {t.inventory.specifications}
                </h2>
                <dl className="mt-4 grid grid-cols-2 gap-4">
                  {specEntries.map(([key, value]) => (
                    <div key={key}>
                      <dt className="font-condensed text-xs uppercase tracking-wider text-surface-foreground/50">
                        {specLabel(key)}
                      </dt>
                      <dd className="mt-1 font-body text-surface-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {vehicle.description && (
              <section aria-labelledby="overview-heading" className="mt-8">
                <h2
                  id="overview-heading"
                  className="font-condensed text-sm uppercase tracking-wider text-surface-foreground"
                >
                  {t.inventory.overview}
                </h2>
                <div className="mt-3 space-y-4 font-body text-surface-foreground/70">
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

            {!isSold && (
              <div className="mt-8 flex flex-col gap-4 sm:flex-row">
                <VehicleRequestDialog kind="inquiry" locale={locale} vehicle={inquiryVehicle} />
                <VehicleRequestDialog kind="report" locale={locale} vehicle={inquiryVehicle} />
              </div>
            )}
          </div>
        </div>

        <div className="mt-16">
          <TrustSignals />
        </div>

        {similarVehicles.length > 0 && (
          <section aria-labelledby="similar-heading" className="mt-16">
            <p className="font-condensed text-sm uppercase tracking-[0.3em] text-edgeline-red">
              {t.inventory.similarEyebrow}
            </p>
            <h2 id="similar-heading" className="mt-2 font-display text-3xl text-surface-foreground">
              {isSold ? t.inventory.similarTitleSold : t.inventory.similarTitle}
            </h2>
            <div
              className="mt-8 grid gap-5"
              style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(280px, 100%), 1fr))" }}
            >
              {similarVehicles.map((similar) => (
                <CarCard key={similar.id} vehicle={similar} />
              ))}
            </div>
          </section>
        )}

        <div className="mt-12">
          <Link
            href="/inventory"
            className="font-condensed text-sm uppercase tracking-wider text-surface-foreground/60 hover:text-edgeline-red"
          >
            {t.inventory.backToInventory}
          </Link>
        </div>
      </div>
    </div>
  );
}
