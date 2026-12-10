const DEFAULT_SITE_URL = "https://www.edgelineexports.com";

function canonicalSite() {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL);
  } catch {
    return new URL(DEFAULT_SITE_URL);
  }
}

const site = canonicalSite();
const isRealDomain = site.hostname.includes(".") && !/(localhost|vercel\.app)$/.test(site.hostname);
// The bare domain and www both resolve to this project; send whichever one
// isn't canonical to the canonical host so Google sees one copy of the site.
const alternateHost = site.hostname.startsWith("www.")
  ? site.hostname.slice(4)
  : `www.${site.hostname}`;

// Allow optimised images from the configured Supabase project even when it
// isn't on *.supabase.co (custom domain, self-hosted, or a local stack).
function supabaseImagePattern() {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    if (url.hostname.endsWith(".supabase.co")) return [];
    return [
      {
        protocol: url.protocol.replace(":", ""),
        hostname: url.hostname,
        ...(url.port ? { port: url.port } : {}),
        pathname: "/storage/v1/object/public/**",
      },
    ];
  } catch {
    return [];
  }
}

const NOINDEX = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The end-to-end runner builds into its own directory (pointed at the mock
  // backend) so it never overwrites a normal build in .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  experimental: {
    // The vehicle share image reads the logo with readFileSync at request
    // time, which file tracing can't see; without this the file is missing
    // from the deployed function (ENOENT) and the image fails.
    outputFileTracingIncludes: {
      "/inventory/**/opengraph-image*": ["./public/logo-dark-bg.png"],
    },
    // Next's client-side Router Cache otherwise keeps a dynamic page's
    // last-rendered result for 30s and reuses it on soft navigation
    // (e.g. clicking a sidebar link), even though the page reads fresh
    // data server-side on every request. That's fine for public pages,
    // but confusing on admin pages where staff expect to see the latest
    // leads/submissions/inventory immediately after clicking into them.
    staleTimes: {
      dynamic: 0,
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // Uploaded photo URLs are content-unique (UUID paths), so optimised
    // variants never go stale; a long TTL avoids re-encoding them.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      ...supabaseImagePattern(),
    ],
  },
  async redirects() {
    if (!isRealDomain) return [];
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: alternateHost }],
        destination: `${site.origin}/:path*`,
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/admin", headers: NOINDEX },
      { source: "/admin/:path*", headers: NOINDEX },
      { source: "/api/:path*", headers: NOINDEX },
      // The production *.vercel.app alias serves the same pages as the real
      // domain; keep it out of the index.
      {
        source: "/:path*",
        has: [{ type: "host", value: "(?<project>.+)\\.vercel\\.app" }],
        headers: NOINDEX,
      },
    ];
  },
};

export default nextConfig;
