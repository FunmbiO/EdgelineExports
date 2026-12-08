import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// /admin is intentionally crawlable: blocking it here would stop crawlers
// from ever seeing its noindex header, and a disallowed-but-linked URL can
// still be indexed. Access is enforced by auth, never by robots.txt.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
