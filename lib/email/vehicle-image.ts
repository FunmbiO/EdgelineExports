import type { VehicleImage } from "@/types/vehicle";

/**
 * The listing's lead photo for emails, as an absolute https URL. Email
 * clients load it remotely, so only public http(s) images qualify.
 */
export function emailVehicleImage(images: VehicleImage[] | null | undefined): string | null {
  const first = [...(images ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0];
  const url = first?.url;
  return url && /^https?:\/\//i.test(url) ? url : null;
}
