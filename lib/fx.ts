import "server-only";
import { cache } from "react";
import { REVALIDATE_SECONDS, VALET_URL, resolveFxRate } from "@/lib/fx-rate";

export { FALLBACK_USD_PER_CAD, type FxRate } from "@/lib/fx-rate";

async function fetchValet(): Promise<unknown> {
  const res = await fetch(VALET_URL, { next: { revalidate: REVALIDATE_SECONDS }, signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Once per request, however many cards ask. */
export const getFxRate = cache(() => resolveFxRate(fetchValet));

export async function getUsdPerCad(): Promise<number> {
  return (await getFxRate()).usdPerCad;
}
