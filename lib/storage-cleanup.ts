import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { VEHICLE_IMAGES_BUCKET, storagePathFromPublicUrl } from "@/lib/vehicle-storage";
import { cleanupStalePendingUploads } from "@/lib/inquiries/photos";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Pure: which stored listing photos no vehicle uses and are old enough to be safely abandoned. */
export function findOrphanedVehiclePhotos(
  stored: { name: string; created_at?: string | null; id?: string | null }[],
  referenced: Set<string>,
  { now = Date.now(), minAgeMs = DAY_MS } = {},
): string[] {
  return stored
    .filter((file) => file.id) // folders have no id
    .filter((file) => !referenced.has(file.name))
    .filter((file) => file.created_at && now - new Date(file.created_at).getTime() > minAgeMs)
    .map((file) => file.name);
}

/**
 * Listing photos are uploaded as soon as they're picked in the vehicle form,
 * so a form that's never saved leaves files behind. This removes those (only
 * top-level files older than a day that no vehicle, draft or not, refers to),
 * plus customer uploads from inquiry forms that were never sent.
 */
export async function removeUnusedPhotos(supabase: SupabaseClient): Promise<{ vehiclePhotos: number; pendingUploads: number }> {
  const { data: vehicles, error: vehiclesError } = await supabase.from("vehicles").select("images");
  if (vehiclesError) throw vehiclesError;

  const referenced = new Set<string>();
  for (const row of (vehicles as { images: { url?: string }[] | null }[] | null) ?? []) {
    for (const image of row.images ?? []) {
      const path = image?.url ? storagePathFromPublicUrl(image.url) : null;
      if (path) referenced.add(path);
    }
  }

  const storage = supabase.storage.from(VEHICLE_IMAGES_BUCKET);
  const { data: stored, error: listError } = await storage.list("", { limit: 1000 });
  if (listError) throw listError;

  const orphans = findOrphanedVehiclePhotos(stored ?? [], referenced);
  if (orphans.length) {
    const { error: removeError } = await storage.remove(orphans);
    if (removeError) throw removeError;
  }

  const pendingUploads = await cleanupStalePendingUploads(supabase, { maxFolders: 100 });
  return { vehiclePhotos: orphans.length, pendingUploads };
}
