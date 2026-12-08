import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const VEHICLE_IMAGES_BUCKET = "vehicle-images";

/** Storage object path for a public URL in our own bucket; null for anything else. */
export function storagePathFromPublicUrl(url: string): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  const prefix = `${base.replace(/\/$/, "")}/storage/v1/object/public/${VEHICLE_IMAGES_BUCKET}/`;
  if (!url.startsWith(prefix)) return null;
  const path = decodeURIComponent(url.slice(prefix.length).split("?")[0]);
  return path && !path.includes("..") ? path : null;
}

/** Best-effort cleanup; a failure here must never fail the surrounding write. */
export async function deleteVehicleImages(supabase: SupabaseClient, urls: string[]): Promise<void> {
  const paths = Array.from(new Set(urls.map(storagePathFromPublicUrl).filter((p): p is string => Boolean(p))));
  if (paths.length === 0) return;

  const { error } = await supabase.storage.from(VEHICLE_IMAGES_BUCKET).remove(paths);
  if (error) console.error("Vehicle image cleanup failed:", error.message);
}
