import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import FilterBar from "@/components/inventory/FilterBar";
import CarGrid from "@/components/inventory/CarGrid";
import Pagination from "@/components/inventory/Pagination";
import PickOfTheWeek from "@/components/inventory/PickOfTheWeek";
import JsonLd from "@/components/seo/JsonLd";
import { getVehicles, getFeaturedVehicle, VEHICLES_PAGE_SIZE } from "@/lib/vehicles";
import { INVENTORY_FILTERS, type InventoryFilter } from "@/types/vehicle";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { itemListJsonLd } from "@/lib/seo/json-ld";
import { vehiclePath } from "@/lib/seo/vehicle";
import { getVehicleTitle } from "@/lib/vehicle-specs";

interface InventorySearchParams {
  filter?: string;
  page?: string;
}

function parseFilter(value: string | undefined): InventoryFilter {
  const found = INVENTORY_FILTERS.find((f) => f.value === value);
  return found ? found.value : "all";
}

function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function inventoryPath(filter: InventoryFilter, page: number): string {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("filter", filter);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/inventory?${query}` : "/inventory";
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: InventorySearchParams;
}): Promise<Metadata> {
  const filter = parseFilter(searchParams.filter);
  const page = parsePage(searchParams.page);

  let makes: string[] = [];
  try {
    const { vehicles } = await getVehicles({ filter: "all", page: 1 });
    makes = Array.from(new Set(vehicles.filter((v) => v.status !== "sold").map((v) => v.make))).slice(0, 4);
  } catch {
    // Metadata falls back to the generic description below.
  }

  const brandText = makes.length > 0 ? ` — ${makes.join(", ")} and more` : "";
  const filterLabel = INVENTORY_FILTERS.find((f) => f.value === filter)?.label;
  const baseTitle = "Luxury & Performance Cars for Sale";
  const title =
    filter !== "all"
      ? `${filterLabel} Inventory${page > 1 ? ` – Page ${page}` : ""}`
      : page > 1
        ? `${baseTitle} – Page ${page}`
        : baseTitle;

  return buildPageMetadata({
    title,
    description: `Browse luxury, performance and exotic cars for sale at Edgeline Exports${brandText}. Every listing is inspected and history-verified, with delivery across Canada and the US.`,
    path: inventoryPath(filter, page),
    // Filtered views are subsets of the main listing; keep them crawlable
    // for link discovery but out of the index.
    noIndex: filter !== "all",
  });
}

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: InventorySearchParams;
}) {
  const filter = parseFilter(searchParams.filter);
  const page = parsePage(searchParams.page);

  if (searchParams.page === "1") permanentRedirect(inventoryPath(filter, 1));

  const [{ vehicles, count }, featuredVehicle] = await Promise.all([
    getVehicles({ filter, page }),
    filter === "all" && page === 1 ? getFeaturedVehicle() : Promise.resolve(null),
  ]);

  const totalPages = Math.max(1, Math.ceil(count / VEHICLES_PAGE_SIZE));
  if (page > totalPages) notFound();

  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <div className="bg-surface">
      <JsonLd
        data={itemListJsonLd(
          vehicles.map((vehicle) => ({ name: getVehicleTitle(vehicle), path: vehiclePath(vehicle) })),
        )}
      />
      <PageHeader
        label={t.pageHeaders.inventory.label}
        title={t.pageHeaders.inventory.title}
        subtitle={t.pageHeaders.inventory.subtitle}
        crumbs={[
          { name: t.footer.home, path: "/" },
          { name: t.pageHeaders.inventory.label, path: "/inventory" },
        ]}
      />

      <div className="site-wrap pb-20 pt-10 sm:pb-28 sm:pt-14">
        {featuredVehicle && (
          <div className="mb-14 sm:mb-20">
            <PickOfTheWeek vehicle={featuredVehicle} />
          </div>
        )}

        <FilterBar active={filter} />

        <h2 className="sr-only">{t.pageHeaders.inventory.title}</h2>
        <div className="mt-10 sm:mt-12">
          <CarGrid vehicles={vehicles} filtered={filter !== "all"} />
        </div>

        <Pagination page={page} totalPages={totalPages} filter={filter} />
      </div>
    </div>
  );
}
