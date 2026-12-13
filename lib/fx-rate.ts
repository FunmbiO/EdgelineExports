// US dollars per Canadian dollar, for the approximate US prices on the site.
// Prices are stored in CAD; this only drives the "≈ US$" figure beside them.
//
// Source: the Bank of Canada's published daily rate (free, no key). It's
// cached for six hours, so a page render never waits on it for long. If the
// request fails, or returns something implausible, the fixed fallback below
// is used and a warning is logged. Set USD_PER_CAD (e.g. 0.73) to pin a rate.

export const VALET_URL = "https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=1";
export const REVALIDATE_SECONDS = 6 * 60 * 60;
export const FALLBACK_USD_PER_CAD = 0.72;

export interface FxRate {
  usdPerCad: number;
  source: "bank-of-canada" | "manual" | "fallback";
  /** Date the rate was published (YYYY-MM-DD), when known. */
  date: string | null;
}

function plausible(rate: number): boolean {
  return Number.isFinite(rate) && rate > 0.5 && rate < 1;
}

/**
 * Reads the Valet response: { observations: [{ d: "2026-12-11", FXUSDCAD: { v: "1.3810" } }] },
 * where v is Canadian dollars per one US dollar. Returns null for anything else.
 */
export function parseValetRate(body: unknown): { usdPerCad: number; date: string | null } | null {
  const observations = (body as { observations?: unknown })?.observations;
  if (!Array.isArray(observations) || observations.length === 0) return null;
  const latest = observations[observations.length - 1] as { d?: unknown; FXUSDCAD?: { v?: unknown } };
  const cadPerUsd = Number(latest?.FXUSDCAD?.v);
  if (!Number.isFinite(cadPerUsd) || cadPerUsd <= 0) return null;
  const usdPerCad = 1 / cadPerUsd;
  if (!plausible(usdPerCad)) return null;
  return { usdPerCad, date: typeof latest.d === "string" ? latest.d : null };
}

/** The rate to use, resolved from a pinned value, a fetcher or the fallback. Exported for tests. */
export async function resolveFxRate(
  fetchBody: () => Promise<unknown>,
  pinned: string | undefined = process.env.USD_PER_CAD,
): Promise<FxRate> {
  const manual = Number(pinned);
  if (pinned && plausible(manual)) return { usdPerCad: manual, source: "manual", date: null };

  try {
    const parsed = parseValetRate(await fetchBody());
    if (parsed) return { ...parsed, source: "bank-of-canada" };
    console.warn("Exchange rate: unexpected response from the Bank of Canada; using the fallback rate.");
  } catch (err) {
    console.warn("Exchange rate: couldn't reach the Bank of Canada; using the fallback rate.", err instanceof Error ? err.message : err);
  }
  return { usdPerCad: FALLBACK_USD_PER_CAD, source: "fallback", date: null };
}

