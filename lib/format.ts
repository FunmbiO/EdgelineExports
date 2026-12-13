// Money and distance. Everything is stored and entered in Canadian terms:
// prices in Canadian dollars, mileage in kilometres. The public site shows
// those figures first and an approximate US equivalent beside them (US
// dollars, miles), because buyers on both sides of the border read the site.

export const KM_PER_MILE = 1.609344;

const cad = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
const usd = new Intl.NumberFormat("en-CA", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const integer = new Intl.NumberFormat("en-CA");

/** Canadian dollars, e.g. "$45,000 CAD". The figure that is stored. */
export function formatPrice(priceCad: number): string {
  return `${cad.format(priceCad)} CAD`;
}

/** Kilometres, e.g. "85,000 km". The figure that is stored. */
export function formatMileage(km: number): string {
  return `${integer.format(km)} km`;
}

/** Whole miles, rounded to the nearest 10 once past 1,000 so it doesn't look falsely exact. */
export function kmToMiles(km: number): number {
  const miles = km / KM_PER_MILE;
  return miles >= 1000 ? Math.round(miles / 10) * 10 : Math.round(miles);
}

export function formatMiles(km: number): string {
  return `${integer.format(kmToMiles(km))} mi`;
}

/** "85,000 km (52,820 mi)". For anything a visitor reads. */
export function formatMileageBoth(km: number): string {
  return `${formatMileage(km)} (${formatMiles(km)})`;
}

/**
 * "85,000 km (52,800 mi) · Black" for listing cards and the detail header.
 * A mileage of 0 means "not recorded" (the column is required), so it is left
 * out rather than shown as a brand-new car. Returns "" when nothing is known.
 */
export function formatVehicleSummary(km: number, color?: string | null): string {
  return [km > 0 ? formatMileageBoth(km) : "", color ?? ""].filter(Boolean).join(" · ");
}

/** Approximate US dollars, rounded to the nearest $100 (or $10 under $10,000). */
export function cadToUsd(priceCad: number, usdPerCad: number): number {
  const usdValue = priceCad * usdPerCad;
  const step = usdValue >= 10_000 ? 100 : 10;
  return Math.round(usdValue / step) * step;
}

/** "US$33,000". */
export function formatPriceUsd(priceCad: number, usdPerCad: number): string {
  return usd.format(cadToUsd(priceCad, usdPerCad));
}

/** "$45,000 CAD (≈ US$33,000)". For text that has no room for two lines. */
export function formatPriceBoth(priceCad: number, usdPerCad: number): string {
  return `${formatPrice(priceCad)} (≈ ${formatPriceUsd(priceCad, usdPerCad)})`;
}

export function formatRelativeTime(dateString: string): string {
  const diffMs = Date.now() - new Date(dateString).getTime();
  const diffSeconds = Math.round(diffMs / 1000);

  if (diffSeconds < 60) return "just now";

  const diffMinutes = Math.round(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} minute${diffMinutes === 1 ? "" : "s"} ago`;

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;

  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 30) return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;

  const diffMonths = Math.round(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths} month${diffMonths === 1 ? "" : "s"} ago`;

  const diffYears = Math.round(diffMonths / 12);
  return `${diffYears} year${diffYears === 1 ? "" : "s"} ago`;
}
