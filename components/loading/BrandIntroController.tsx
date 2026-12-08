"use client";

import { useEffect } from "react";
import { BRAND_INTRO_STORAGE_KEY } from "@/components/loading/intro-constants";

// The page is already server-rendered underneath, so the intro is purely a
// first-impression moment: it runs its full sequence even if the page has
// finished loading, measured from when the artwork is ready
// (html[data-intro-ready], set by the inline script in BrandIntro). Any
// interaction skips it, and it never stays past MAX_VISIBLE_MS.
const SEQUENCE_MS = 5000;
// Without the artwork only the wordmark plays.
const WORDMARK_ONLY_MS = 2200;
const MAX_VISIBLE_MS = 8500;
const EXIT_MS = 560;

function readyTime(root: HTMLElement): number | null {
  const value = Number(root.getAttribute("data-intro-ready"));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export default function BrandIntroController() {
  useEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute("data-intro") !== "play") return;

    const timers: number[] = [];
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      observer.disconnect();
      try {
        sessionStorage.setItem(BRAND_INTRO_STORAGE_KEY, "seen");
      } catch {
        // Storage unavailable (private mode): the intro may replay next visit.
      }
      root.setAttribute("data-intro", "exit");
      timers.push(window.setTimeout(() => root.setAttribute("data-intro", "done"), EXIT_MS));
    };

    const scheduleFrom = (readyAt: number) => {
      const length = root.getAttribute("data-intro-art") === "missing" ? WORDMARK_ONLY_MS : SEQUENCE_MS;
      timers.push(window.setTimeout(finish, Math.max(0, readyAt + length - performance.now())));
    };

    const observer = new MutationObserver(() => {
      const readyAt = readyTime(root);
      if (readyAt === null) return;
      observer.disconnect();
      scheduleFrom(readyAt);
    });

    const readyAt = readyTime(root);
    if (readyAt !== null) scheduleFrom(readyAt);
    else observer.observe(root, { attributes: true, attributeFilter: ["data-intro-ready"] });

    timers.push(window.setTimeout(finish, Math.max(0, MAX_VISIBLE_MS - performance.now())));

    // Any interaction skips straight to the site.
    const skipEvents = ["keydown", "pointerdown", "wheel", "touchstart"] as const;
    skipEvents.forEach((type) => window.addEventListener(type, finish, { passive: true }));

    return () => {
      observer.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
      skipEvents.forEach((type) => window.removeEventListener(type, finish));
    };
  }, []);

  return null;
}
