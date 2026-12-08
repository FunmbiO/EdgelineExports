// Business facts used by metadata, structured data, footer, contact page,
// social posts and AI prompts. Structured data must never claim more than
// the visible site does, so everything public about the business lives here.

const DEFAULT_SITE_URL = "https://www.edgelineexports.com";

function normalizeSiteUrl(value: string | undefined): string {
  const raw = value?.trim() || DEFAULT_SITE_URL;
  try {
    const url = new URL(raw);
    return url.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const SITE_URL = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
export const SITE_HOST = new URL(SITE_URL).host;
export const SITE_DISPLAY_DOMAIN = SITE_HOST.replace(/^www\./, "");

export const SITE_NAME = "Edgeline Exports";
// How people actually type the name; declared so search engines treat the
// spaced spelling as the same business.
export const SITE_ALTERNATE_NAMES = ["Edge Line Exports", "EdgelineExports"];
export const SITE_TAGLINE = "Driven by Value";
export const SITE_DESCRIPTION =
  "Edgeline Exports is an online-only dealership that buys, sells, and sources performance, luxury, and exotic vehicles across Canada and the United States, with cross-border delivery to your door.";

export const CONTACT = {
  email: "edgelineexports@gmail.com",
  phones: ["(506) 232-4862", "(506) 227-2923"],
  phonesE164: ["+15062324862", "+15062272923"],
  areaServed: ["CA", "US"] as const,
};

export const SOCIAL = {
  instagram: process.env.NEXT_PUBLIC_INSTAGRAM_URL?.trim() || null,
};

export const PRICE_CURRENCY = "USD";

export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
