// A per-instance cap on photo upload requests from one IP. Serverless
// instances don't share memory, so this only blunts bursts; the hard limits
// are the per-folder photo cap, the bucket's size and type rules, the
// form-submission rate limit and the 24-hour cleanup of unsent uploads.

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 40;
const seen = new Map<string, number[]>();

export function allowUploadRequest(ip: string, now = Date.now()): boolean {
  if (!ip || ip === "unknown") return true;
  const recent = (seen.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    seen.set(ip, recent);
    return false;
  }
  recent.push(now);
  seen.set(ip, recent);
  if (seen.size > 5000) {
    seen.forEach((times, key) => {
      if (!times.some((t) => now - t < WINDOW_MS)) seen.delete(key);
    });
  }
  return true;
}
