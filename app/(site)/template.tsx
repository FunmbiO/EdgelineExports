"use client";

import { useEffect } from "react";

// A template re-mounts on every navigation. The first mount is the
// server-rendered page, which must paint immediately (no fade, so LCP is
// unaffected); later mounts are client navigations and fade in.
let hasHydrated = false;

export default function Template({ children }: { children: React.ReactNode }) {
  const animate = hasHydrated;

  useEffect(() => {
    hasHydrated = true;
  }, []);

  return <div className={animate ? "page-enter" : undefined}>{children}</div>;
}
