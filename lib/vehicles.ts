import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { isRangeNotSatisfiable } from "@/lib/postgrest";
import type {
  InventoryFilter,
  Vehicle,
  VehicleImage,
  VehicleSpecs,
  VehicleStatus,
} from "@/types/vehicle";

export const VEHICLES_PAGE_SIZE = 12;
export const VEHICLES_CACHE_TAG = "vehicles";
// Admin mutations call revalidateTag(VEHICLES_CACHE_TAG), so this only
// bounds how stale a page can get if a write happens outside the admin.
const VEHICLES_REVALIDATE_SECONDS = 300;

export interface VehicleRow {
  id: string;
  slug: string;
  make: string;
  model: string;
  trim?: string | null;
  year: number;
  price: number | string;
  mileage: number;
  color: string | null;
  status: VehicleStatus;
  badge: string | null;
  description: string | null;
  specs: VehicleSpecs | null;
  images: VehicleImage[] | null;
  created_at: string;
  updated_at: string;
}

export function mapVehicleRow(row: VehicleRow): Vehicle {
  return {
    id: row.id,
    slug: row.slug,
    make: row.make,
    model: row.model,
    trim: row.trim?.trim() ? row.trim.trim() : null,
    year: row.year,
    price: Number(row.price),
    mileage: row.mileage,
    color: row.color,
    status: row.status,
    badge: row.badge,
    description: row.description,
    specs: row.specs ?? {},
    images: row.images ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const cacheOptions = { tags: [VEHICLES_CACHE_TAG], revalidate: VEHICLES_REVALIDATE_SECONDS };

// Cached functions throw on Supabase errors so a failure is never cached;
// callers decide whether to degrade or surface an error page.
const fetchVehiclesPage = unstable_cache(
  async (filter: InventoryFilter, page: number) => {
    const supabase = createPublicClient();
    let query = supabase
      .from("vehicles")
      .select("*", { count: "exact" })
      .neq("status", "draft");

    if (filter === "available") query = query.eq("status", "available");
    if (filter === "sold") query = query.eq("status", "sold");
    if (filter === "under-150k") query = query.lt("price", 150000).gt("price", 0);
    if (filter === "over-200k") query = query.gt("price", 200000);

    const from = (page - 1) * VEHICLES_PAGE_SIZE;
    const to = from + VEHICLES_PAGE_SIZE - 1;

    // Available cars first, then reserved, then sold — newest within each.
    const { data, count, error } = await query
      .order("status", { ascending: true })
      .order("created_at", { ascending: false })
      .range(from, to);

    // A page past the last one is not a failure: no rows, so the page 404s.
    if (isRangeNotSatisfiable(error)) return { rows: [] as VehicleRow[], count: 0 };
    if (error) throw error;
    return { rows: (data ?? []) as VehicleRow[], count: count ?? 0 };
  },
  ["vehicles-page"],
  cacheOptions,
);

export async function getVehicles({
  filter = "all",
  page = 1,
}: {
  filter?: InventoryFilter;
  page?: number;
} = {}): Promise<{
  vehicles: Vehicle[];
  count: number;
  pageSize: number;
  page: number;
}> {
  const { rows, count } = await fetchVehiclesPage(filter, page);
  return {
    vehicles: rows.map(mapVehicleRow),
    count,
    pageSize: VEHICLES_PAGE_SIZE,
    page,
  };
}

const fetchFeaturedVehicle = unstable_cache(
  async () => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("vehicles")
      .select("*")
      .eq("status", "available")
      .eq("badge", "Featured")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return (data as VehicleRow | null) ?? null;
  },
  ["vehicles-featured"],
  cacheOptions,
);

export async function getFeaturedVehicle(): Promise<Vehicle | null> {
  try {
    const row = await fetchFeaturedVehicle();
    return row ? mapVehicleRow(row) : null;
  } catch (err) {
    console.error("getFeaturedVehicle failed:", err);
    return null;
  }
}

const fetchSitemapVehicles = unstable_cache(
  async () => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("vehicles")
      .select("slug, updated_at, status, year, make, model, images")
      .neq("status", "draft")
      .order("updated_at", { ascending: false });

    if (error) throw error;
    return (data ?? []) as Pick<
      VehicleRow,
      "slug" | "updated_at" | "status" | "year" | "make" | "model" | "images"
    >[];
  },
  ["vehicles-sitemap"],
  cacheOptions,
);

/** Throws on infrastructure errors so a stale sitemap is kept rather than an empty one cached. */
export async function getSitemapVehicles(): Promise<
  { slug: string; updatedAt: string; status: VehicleStatus; imageUrls: string[] }[]
> {
  const rows = await fetchSitemapVehicles();
  return rows.map((row) => ({
    slug: row.slug,
    updatedAt: row.updated_at,
    status: row.status,
    imageUrls: (row.images ?? []).map((img) => img.url).filter(Boolean),
  }));
}

const fetchVehicleBySlug = unstable_cache(
  async (slug: string) => {
    const supabase = createPublicClient();
    // RLS hides drafts from the anon key, so a draft slug resolves to null.
    const { data, error } = await supabase
      .from("vehicles")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();

    if (error) throw error;
    return (data as VehicleRow | null) ?? null;
  },
  ["vehicle-by-slug"],
  cacheOptions,
);

/** Returns null when no public vehicle has this slug; throws on infrastructure errors. */
export async function getVehicleBySlug(slug: string): Promise<Vehicle | null> {
  const row = await fetchVehicleBySlug(slug);
  return row ? mapVehicleRow(row) : null;
}

const fetchSlugRedirect = unstable_cache(
  async (oldSlug: string) => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("vehicle_slug_redirects")
      .select("vehicle_id")
      .eq("old_slug", oldSlug)
      .maybeSingle();

    // A missing table (migration not yet applied) shouldn't break lookups.
    if (error) {
      console.error("Slug redirect lookup failed:", error.message);
      return null;
    }
    if (!data) return null;

    const { data: vehicle, error: vehicleError } = await supabase
      .from("vehicles")
      .select("slug")
      .eq("id", data.vehicle_id)
      .maybeSingle();

    if (vehicleError) throw vehicleError;
    return (vehicle?.slug as string | undefined) ?? null;
  },
  ["vehicle-slug-redirect"],
  cacheOptions,
);

/** Current public slug for a listing that used to live at `oldSlug`, if any. */
export async function getRedirectedVehicleSlug(oldSlug: string): Promise<string | null> {
  const slug = await fetchSlugRedirect(oldSlug);
  return slug && slug !== oldSlug ? slug : null;
}

const fetchAvailableVehicles = unstable_cache(
  async () => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("vehicles")
      .select("*")
      .eq("status", "available")
      .order("created_at", { ascending: false })
      .limit(48);

    if (error) throw error;
    return (data ?? []) as VehicleRow[];
  },
  ["vehicles-available"],
  cacheOptions,
);

/**
 * Available vehicles most like `vehicle`: same make first, then by price
 * proximity. Used for internal linking and to keep sold listings useful.
 */
export async function getSimilarVehicles(vehicle: Vehicle, limit = 3): Promise<Vehicle[]> {
  try {
    const rows = await fetchAvailableVehicles();
    const candidates = rows.map(mapVehicleRow).filter((v) => v.id !== vehicle.id);
    return rankSimilarVehicles(vehicle, candidates).slice(0, limit);
  } catch (err) {
    console.error("getSimilarVehicles failed:", err);
    return [];
  }
}

export function rankSimilarVehicles(target: Vehicle, candidates: Vehicle[]): Vehicle[] {
  const score = (v: Vehicle) => {
    let s = 0;
    if (v.make.toLowerCase() === target.make.toLowerCase()) s += 100;
    if (v.model.toLowerCase() === target.model.toLowerCase()) s += 50;
    if (target.price > 0 && v.price > 0) {
      const ratio = Math.min(v.price, target.price) / Math.max(v.price, target.price);
      s += ratio * 40;
    }
    s -= Math.min(Math.abs(v.year - target.year), 10);
    return s;
  };
  return [...candidates].sort((a, b) => score(b) - score(a));
}
