"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import TrackedLink from "@/components/analytics/TrackedLink";
import type { Dictionary } from "@/lib/i18n/dictionary";

// Phones only. A slim bar pinned to the bottom so selling is always one tap
// away. It stays out of the way: hidden on the selling and dealer pages
// (they have their own form), until the visitor has scrolled past the hero,
// while the menu is open and while a form field has focus (the keyboard is up).
// The layout reserves its height at the bottom of the page so it never covers
// content (see the [data-sell-bar] rule in globals.css).

const HIDDEN_ON = ["/sell-your-car", "/dealer-services", "/admin", "/privacy"];

export default function StickySellBar({ labels }: { labels: Dictionary["stickySell"] }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [typing, setTyping] = useState(false);
  const hiddenHere = HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  useEffect(() => {
    if (hiddenHere) return;
    const onScroll = () => setScrolled(window.scrollY > 480);
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      setTyping(Boolean(el && el.matches("input, textarea, select, [contenteditable]")));
    };
    const onBlur = () => setTyping(false);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
    };
  }, [hiddenHere]);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-sell-bar", !hiddenHere);
    return () => document.documentElement.removeAttribute("data-sell-bar");
  }, [hiddenHere]);

  if (hiddenHere) return null;
  const visible = scrolled && !typing;

  return (
    <div
      className={`sell-bar fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur transition-transform duration-300 md:hidden ${
        visible ? "translate-y-0" : "translate-y-full"
      }`}
      aria-hidden={!visible}
    >
      <div className="site-wrap flex items-center justify-between gap-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
        <p className="min-w-0 truncate text-sm text-ink-soft">{labels.sub}</p>
        <TrackedLink location="sticky_bar" href="/sell-your-car#evaluate" tabIndex={visible ? 0 : -1} className="btn btn-primary min-h-[44px] shrink-0 px-5">
          {labels.label}
        </TrackedLink>
      </div>
    </div>
  );
}
