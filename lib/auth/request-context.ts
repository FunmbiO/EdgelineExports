// Who/where a security-relevant request came from, for alert emails.
// Location comes from Vercel's geo headers, so it's approximate (city
// level, based on the IP) and absent in local development.

export interface RequestContext {
  when: string;
  device: string;
  location: string | null;
  ip: string | null;
}

function browserName(ua: string): string {
  if (/Edg\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/SamsungBrowser/.test(ua)) return "Samsung Internet";
  if (/CriOS|Chrome\//.test(ua)) return "Chrome";
  if (/FxiOS|Firefox\//.test(ua)) return "Firefox";
  if (/Safari\//.test(ua)) return "Safari";
  return "a browser";
}

function osName(ua: string): string {
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/CrOS/.test(ua)) return "ChromeOS";
  if (/Mac OS X|Macintosh/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  if (/Linux/.test(ua)) return "Linux";
  return "an unknown device";
}

export function describeDevice(userAgent: string | null): string {
  if (!userAgent) return "Unknown device";
  return `${browserName(userAgent)} on ${osName(userAgent)}`;
}

function header(headers: Headers, name: string): string | null {
  const value = headers.get(name)?.trim();
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function formatWhen(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Moncton",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

export function requestContext(headers: Headers): RequestContext {
  const city = header(headers, "x-vercel-ip-city");
  const region = header(headers, "x-vercel-ip-country-region");
  const country = header(headers, "x-vercel-ip-country");
  const location = [city, region, country].filter(Boolean).join(", ") || null;
  return {
    when: formatWhen(),
    device: describeDevice(headers.get("user-agent")),
    location,
    ip: headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
  };
}

/** Headers that carry the context, for forwarding from middleware to an API route. */
export const CONTEXT_HEADERS = ["user-agent", "x-forwarded-for", "x-vercel-ip-city", "x-vercel-ip-country-region", "x-vercel-ip-country"];
