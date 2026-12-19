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
// Brand first, so a search for the business name reads the title as the business.
export const HOME_TITLE = `${SITE_NAME} | Automotive Wholesale & Vehicle Acquisition`;
export const SITE_DESCRIPTION =
  "Edgeline Exports specializes in automotive wholesale, vehicle acquisition and exports. We buy vehicles of all makes and models from private owners and dealerships across Canada and move them to wholesale and retail buyers throughout Canada and the United States.";

// Figures confirmed by the client (December 2026). Update here only.
export const BUSINESS_STATS = {
  vehiclesSold: "3,000+",
  volume: "$200M+",
} as const;

export const CONTACT = {
  email: "edgelineexports@gmail.com",
  phones: ["(506) 232-4862", "(506) 227-2923"],
  phonesE164: ["+15062324862", "+15062272923"],
  areaServed: ["CA", "US"] as const,
};

// Official profiles. Listed in the structured data (sameAs) so search engines
// can match them to this site, and linked from the footer and emails. The
// environment variables override these (for example a different handle).
export const SOCIAL = {
  instagram: process.env.NEXT_PUBLIC_INSTAGRAM_URL?.trim() || "https://www.instagram.com/edgelineexports",
  facebook:
    process.env.NEXT_PUBLIC_FACEBOOK_URL?.trim() || "https://www.facebook.com/profile.php?id=100057364693015",
};

export const SOCIAL_PROFILES = [
  { name: "Instagram", url: SOCIAL.instagram },
  { name: "Facebook", url: SOCIAL.facebook },
].filter((profile): profile is { name: string; url: string } => Boolean(profile.url));

export const PRICE_CURRENCY = "CAD";

export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
