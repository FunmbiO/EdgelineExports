"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { trackEvent } from "@/lib/track";

/** A Link that records a cta_click (where it was, where it goes). No personal data. */
export default function TrackedLink({
  location,
  href,
  onClick,
  ...props
}: ComponentProps<typeof Link> & { href: string; location: string }) {
  return (
    <Link
      href={href}
      onClick={(event) => {
        trackEvent({ name: "cta_click", props: { location, target: href.split(/[?#]/)[0] } });
        onClick?.(event);
      }}
      {...props}
    />
  );
}
