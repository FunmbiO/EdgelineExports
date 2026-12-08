import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildVehicleSlugBase, type SlugIdentity } from "@/lib/slug-utils";

export { slugify } from "@/lib/slug-utils";

async function isSlugTaken(
  supabase: SupabaseClient,
  candidate: string,
  excludeVehicleId?: string,
): Promise<boolean> {
  let vehicleQuery = supabase.from("vehicles").select("id").eq("slug", candidate);
  if (excludeVehicleId) vehicleQuery = vehicleQuery.neq("id", excludeVehicleId);
  const { data, error } = await vehicleQuery.limit(1);
  if (error) throw error;
  if (data && data.length > 0) return true;

  // A slug that already redirects to a different listing stays reserved so
  // old links keep pointing at the car they were shared for.
  const { data: redirect, error: redirectError } = await supabase
    .from("vehicle_slug_redirects")
    .select("vehicle_id")
    .eq("old_slug", candidate)
    .maybeSingle();
  if (redirectError) return false; // table not migrated yet
  return Boolean(redirect && redirect.vehicle_id !== excludeVehicleId);
}

export async function generateUniqueVehicleSlug(
  supabase: SupabaseClient,
  identity: SlugIdentity,
  excludeVehicleId?: string,
): Promise<string> {
  const baseSlug = buildVehicleSlugBase(identity);
  let candidate = baseSlug;
  let suffix = 1;

  while (await isSlugTaken(supabase, candidate, excludeVehicleId)) {
    suffix += 1;
    candidate = `${baseSlug}-${suffix}`;
  }
  return candidate;
}

/**
 * Records that `oldSlug` should 301 to `vehicleId`'s current slug. Also drops
 * any redirect that now collides with the listing's new live slug.
 */
export async function recordSlugRedirect(
  supabase: SupabaseClient,
  { oldSlug, newSlug, vehicleId }: { oldSlug: string; newSlug: string; vehicleId: string },
): Promise<void> {
  if (oldSlug === newSlug) return;

  const { error: deleteError } = await supabase
    .from("vehicle_slug_redirects")
    .delete()
    .eq("old_slug", newSlug);
  if (deleteError) {
    console.error("Failed to clear colliding slug redirect:", deleteError.message);
  }

  const { error } = await supabase
    .from("vehicle_slug_redirects")
    .upsert({ old_slug: oldSlug, vehicle_id: vehicleId }, { onConflict: "old_slug" });
  if (error) {
    console.error("Failed to record slug redirect:", error.message);
  }
}
