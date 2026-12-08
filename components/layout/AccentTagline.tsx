"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The brush-script tagline is the only text set in Rock Salt (a 51 KB font)
 * and it sits in the footer, below the fold on every page. Browsers fetch a
 * web font as soon as any element using it is styled, so the font class is
 * applied only when the tagline nears the viewport; until then nobody can
 * see it, and the page's first load skips the download.
 */
export default function AccentTagline({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <p ref={ref} className={`${near ? "font-accent" : "font-serif italic"} ${className ?? ""}`}>
      {children}
    </p>
  );
}
