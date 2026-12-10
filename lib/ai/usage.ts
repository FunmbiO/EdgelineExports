import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AiUsage } from "@/lib/ai/provider";
import type { AiErrorCode } from "@/lib/ai/errors";
import { estimateCostUsd, isOverBudget, parseMonthlyBudget, type SpendRow } from "@/lib/ai/pricing";

export type AiRequestKind = "vehicle_autofill" | "caption";

// Billable calls per admin. Cached answers don't count.
const LIMITS: Record<AiRequestKind, { perHour: number; perDay: number }> = {
  vehicle_autofill: { perHour: 20, perDay: 80 },
  caption: { perHour: 40, perDay: 150 },
};

async function countSince(userId: string, kind: AiRequestKind, since: Date): Promise<number> {
  const supabase = createAdminClient();
  const { count, error } = await supabase
    .from("ai_requests")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("kind", kind)
    .in("status", ["success", "error"])
    .gte("created_at", since.toISOString());
  if (error) throw error;
  return count ?? 0;
}

/**
 * True when the admin may make another billable request. Fails open on a
 * storage error so a logging problem can't take AI offline, but logs it.
 */
export async function isWithinAiLimit(userId: string, kind: AiRequestKind): Promise<boolean> {
  try {
    const now = Date.now();
    const [lastHour, lastDay] = await Promise.all([
      countSince(userId, kind, new Date(now - 60 * 60 * 1000)),
      countSince(userId, kind, new Date(now - 24 * 60 * 60 * 1000)),
    ]);
    return lastHour < LIMITS[kind].perHour && lastDay < LIMITS[kind].perDay;
  } catch (err) {
    console.error("AI rate-limit check failed (allowing request):", err);
    return true;
  }
}

export async function logAiRequest(entry: {
  userId: string;
  kind: AiRequestKind;
  status: "success" | "cached" | "error" | "rate_limited";
  model?: string;
  usage?: AiUsage;
  durationMs?: number;
  errorCode?: AiErrorCode;
}): Promise<void> {
  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("ai_requests").insert({
      user_id: entry.userId,
      kind: entry.kind,
      status: entry.status,
      model: entry.model ?? null,
      input_tokens: entry.usage?.inputTokens ?? null,
      output_tokens: entry.usage?.outputTokens ?? null,
      web_searches: entry.usage?.webSearches ?? null,
      duration_ms: entry.durationMs ?? null,
      error_code: entry.errorCode ?? null,
    });
    if (error) throw error;
  } catch (err) {
    console.error("Failed to log AI request:", err);
  }
}

/** Estimated AI spend since the start of this UTC month, from the logged token counts. */
export async function monthToDateSpendUsd(now = new Date()): Promise<number> {
  const supabase = createAdminClient();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const pageSize = 1000;
  let total = 0;
  for (let offset = 0; offset < pageSize * 50; offset += pageSize) {
    const { data, error } = await supabase
      .from("ai_requests")
      .select("model, input_tokens, output_tokens, web_searches")
      .in("status", ["success", "error"])
      .gte("created_at", monthStart)
      .order("created_at", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    const rows = (data ?? []) as SpendRow[];
    total += estimateCostUsd(rows);
    if (rows.length < pageSize) break;
  }
  return total;
}

export interface BudgetStatus {
  ok: boolean;
  spentUsd: number;
  capUsd: number | null;
}

/**
 * Whether this month's estimated AI spend is still under the cap
 * (AI_MONTHLY_BUDGET_USD, default $10). Fails open on a storage error so a
 * logging problem can't take AI offline, but logs it.
 */
export async function checkMonthlyBudget(): Promise<BudgetStatus> {
  const capUsd = parseMonthlyBudget(process.env.AI_MONTHLY_BUDGET_USD);
  if (capUsd === null) return { ok: true, spentUsd: 0, capUsd };
  try {
    const spentUsd = await monthToDateSpendUsd();
    return { ok: !isOverBudget(spentUsd, capUsd), spentUsd, capUsd };
  } catch (err) {
    console.error("AI budget check failed (allowing request):", err);
    return { ok: true, spentUsd: 0, capUsd };
  }
}

export function budgetReachedMessage({ spentUsd, capUsd }: BudgetStatus): string {
  const cap = capUsd === null ? "" : `$${capUsd.toFixed(capUsd % 1 === 0 ? 0 : 2)} `;
  return `AI has reached this month's ${cap}spending cap (about $${spentUsd.toFixed(2)} used). It resets on the 1st. Fill the listing by hand, or raise AI_MONTHLY_BUDGET_USD in Vercel.`;
}
