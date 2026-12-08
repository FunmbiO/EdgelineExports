import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";

interface PageMetadataInput {
  title: string;
  description: string;
  path: string;
  /** Use the title verbatim instead of appending " | Edgeline Exports". */
  absoluteTitle?: boolean;
  noIndex?: boolean;
  images?: { url: string; width?: number; height?: number; alt?: string }[];
  type?: "website" | "article";
}

export function truncateDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.–—-]+$/, "")}…`;
}

/**
 * Complete per-page metadata. Pages must set openGraph/twitter in full
 * because Next replaces (not merges) those objects from the root layout.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  absoluteTitle,
  noIndex,
  images,
  type = "website",
}: PageMetadataInput): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;
  const desc = truncateDescription(description);

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description: desc,
    alternates: { canonical: path },
    robots: noIndex ? { index: false, follow: true } : undefined,
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: "en_CA",
      url: path,
      title: fullTitle,
      description: desc,
      ...(images ? { images } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: desc,
      ...(images ? { images: images.map((img) => img.url) } : {}),
    },
  };
}
