// Prices are US dollars per million tokens (Anthropic's published API rates).
// Used to estimate spend from the token counts logged in `ai_requests`; it is
// an estimate for a safety cap, not an invoice.

export interface ModelPrice {
  inputPerMTok: number;
  outputPerMTok: number;
}

const PRICES: Record<string, ModelPrice> = {
  "claude-opus-5-5": { inputPerMTok: 4, outputPerMTok: 20 },
  "claude-sonnet-5-5": { inputPerMTok: 2, outputPerMTok: 10 },
  "claude-haiku-5-5": { inputPerMTok: 0.1, outputPerMTok: 0.5 },
};

// A model we have no price for is treated as expensive, so the cap errs on the
// side of stopping early rather than under-counting.
const UNKNOWN_MODEL_PRICE: ModelPrice = { inputPerMTok: 10, outputPerMTok: 50 };

// Standard rate for the server-side web search tool ($10 per 1,000 searches).
export const WEB_SEARCH_USD = 0.01;

export const DEFAULT_MONTHLY_BUDGET_USD = 10;

export interface SpendRow {
  model: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  web_searches: number | null;
}

export function priceFor(model: string | null): ModelPrice {
  return (model && PRICES[model]) || UNKNOWN_MODEL_PRICE;
}

export function estimateCostUsd(rows: readonly SpendRow[]): number {
  let total = 0;
  for (const row of rows) {
    const price = priceFor(row.model);
    total += ((row.input_tokens ?? 0) * price.inputPerMTok) / 1_000_000;
    total += ((row.output_tokens ?? 0) * price.outputPerMTok) / 1_000_000;
    total += (row.web_searches ?? 0) * WEB_SEARCH_USD;
  }
  return total;
}

/**
 * The monthly cap in dollars from AI_MONTHLY_BUDGET_USD, or null for no cap.
 * Unset or unreadable means the default; "0", "off" or "none" turns the cap off.
 */
export function parseMonthlyBudget(raw: string | undefined): number | null {
  const value = raw?.trim().toLowerCase();
  if (!value) return DEFAULT_MONTHLY_BUDGET_USD;
  if (value === "off" || value === "none" || value === "0") return null;
  const amount = Number(value.replace(/^\$/, ""));
  return Number.isFinite(amount) && amount > 0 ? amount : DEFAULT_MONTHLY_BUDGET_USD;
}

export function isOverBudget(spentUsd: number, capUsd: number | null): boolean {
  return capUsd !== null && spentUsd >= capUsd;
}
