// Small in-memory throttle for security emails (password reset requests,
// change notices). Per server instance, so it limits bursts rather than
// guaranteeing a global cap; Supabase applies its own limits on top.

const hits = new Map<string, number[]>();

export function allow(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear(); // bound memory on a long-lived instance
  return true;
}
