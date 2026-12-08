"use client";

import { useEffect } from "react";
import { BRAND_INTRO_STORAGE_KEY } from "@/components/loading/intro-constants";

// The page is already server-rendered underneath, so the intro only covers
// the time the browser spends loading and hydrating. It holds until the
// outline and wordmark have resolved (the CSS timeline runs from first
// paint) and never past MAX_VISIBLE_MS after navigation start.
const SEQUENCE_MS = 1550;
const MAX_VISIBLE_MS = 3800;
const EXIT_MS = 560;

function firstPaintTime(): number {
  const entry = performance.getEntriesByName("first-contentful-paint")[0] ?? performance.getEntriesByName("first-paint")[0];
  return entry ? entry.startTime : performance.now();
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
      try {
        sessionStorage.setItem(BRAND_INTRO_STORAGE_KEY, "seen");
      } catch {
        // Storage unavailable (private mode): the intro may replay next visit.
      }
      root.setAttribute("data-intro", "exit");
      timers.push(window.setTimeout(() => root.setAttribute("data-intro", "done"), EXIT_MS));
    };

    const finishWhenSettled = () => {
      const sequenceEnd = firstPaintTime() + SEQUENCE_MS;
      timers.push(window.setTimeout(finish, Math.max(0, sequenceEnd - performance.now())));
    };

    if (document.readyState === "complete") finishWhenSettled();
    else window.addEventListener("load", finishWhenSettled, { once: true });

    timers.push(window.setTimeout(finish, Math.max(0, MAX_VISIBLE_MS - performance.now())));

    // Any interaction skips straight to the site.
    const skipEvents = ["keydown", "pointerdown", "wheel", "touchstart"] as const;
    skipEvents.forEach((type) => window.addEventListener(type, finish, { passive: true }));

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("load", finishWhenSettled);
      skipEvents.forEach((type) => window.removeEventListener(type, finish));
    };
  }, []);

  return null;
}
