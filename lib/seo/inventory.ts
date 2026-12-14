import type { InventoryFilter } from "@/types/vehicle";

/** The inventory URL for a filter and page, as used in links and redirects. */
export function inventoryPath(filter: InventoryFilter, page: number): string {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("filter", filter);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/inventory?${query}` : "/inventory";
}

/**
 * Where a filtered view should point search engines. Available and Sold are
 * subsets of the main listing, so they canonicalise to /inventory instead of
 * to themselves (a self-canonical plus noindex is a mixed signal, and Google
 * answered it by choosing /inventory anyway). Pages of the full listing keep
 * their own canonical.
 */
export function inventoryCanonicalPath(filter: InventoryFilter, page: number): string {
  return filter === "all" ? inventoryPath("all", page) : "/inventory";
}
