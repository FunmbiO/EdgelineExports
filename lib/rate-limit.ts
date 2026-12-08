import type { SupabaseClient } from "@supabase/supabase-js";
import { CONTACT } from "@/lib/site";

/**
 * Two windows: a short one stops bursts from a script, a longer one stops a
 * slow drip. They're generous on purpose: one IP can be a whole office, or
 * many phones behind a mobile carrier, and a keen buyer may inquire about
 * several cars and request reports in one sitting. Bots are mostly caught
 * earlier by the honeypot field on every form.
 */
export const RATE_LIMITS = [
  { windowMs: 10 * 60 * 1000, max: 6 },
  { windowMs: 60 * 60 * 1000, max: 20 },
] as const;

export const RATE_LIMIT_MESSAGE = `You've sent several requests in a short time. Please wait a few minutes and try again, or call us at ${CONTACT.phones[0]}.`;

/** Pure check, given the times of this IP's recent submissions. */
export function withinRateLimits(submittedAt: (string | Date)[], now = Date.now()): boolean {
  const times = submittedAt.map((t) => new Date(t).getTime());
  return RATE_LIMITS.every(({ windowMs, max }) => times.filter((t) => now - t < windowMs).length < max);
}

/**
 * Backed by form_submissions.ip_address rather than in-memory state, so
 * the limit holds across serverless instances. Fails open (allows the
 * request) if the check itself errors — a broken rate limiter shouldn't
 * block real leads.
 */
export async function checkRateLimit(supabase: SupabaseClient, ip: string): Promise<boolean> {
  if (!ip || ip === "unknown") return true;

  const longest = Math.max(...RATE_LIMITS.map((l) => l.windowMs));
  const since = new Date(Date.now() - longest).toISOString();
  const { data, error } = await supabase
    .from("form_submissions")
    .select("created_at")
    .eq("ip_address", ip)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(Math.max(...RATE_LIMITS.map((l) => l.max)));

  if (error) {
    console.error("Rate limit check failed:", error);
    return true;
  }

  return withinRateLimits((data ?? []).map((row: { created_at: string }) => row.created_at));
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}
