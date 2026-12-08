"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const SAFETY_TIMEOUT_MS = 12000;

function isInternalNavigation(event: MouseEvent, anchor: HTMLAnchorElement): boolean {
  if (event.defaultPrevented || event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;

  const href = anchor.getAttribute("href");
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return false;

  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  // Same page (or a hash jump on it) doesn't trigger a route change.
  return url.pathname !== window.location.pathname || url.search !== window.location.search;
}

function ProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const barRef = useRef<HTMLDivElement>(null);
  const safetyTimer = useRef<number>();
  const committedUrl = useRef("");

  const setState = (state: "idle" | "loading" | "complete") => {
    const bar = barRef.current;
    if (!bar) return;
    if (state === "loading") {
      // Restart from zero: drop the transition, force a reflow, then animate.
      bar.removeAttribute("data-state");
      void bar.offsetWidth;
    }
    if (state === "idle") bar.removeAttribute("data-state");
    else bar.setAttribute("data-state", state);
  };

  // Route changed (or rendered an error/404): finish the bar.
  useEffect(() => {
    committedUrl.current = window.location.pathname + window.location.search;
    window.clearTimeout(safetyTimer.current);
    if (barRef.current?.getAttribute("data-state") === "loading") setState("complete");
  }, [pathname, searchParams]);

  useEffect(() => {
    const start = () => {
      setState("loading");
      window.clearTimeout(safetyTimer.current);
      safetyTimer.current = window.setTimeout(() => setState("complete"), SAFETY_TIMEOUT_MS);
    };

    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a");
      if (anchor instanceof HTMLAnchorElement && isInternalNavigation(event, anchor)) start();
    };

    const onPopState = () => {
      if (window.location.pathname + window.location.search !== committedUrl.current) start();
    };

    // Capture phase: next/link calls preventDefault() in its own handler.
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
      window.clearTimeout(safetyTimer.current);
    };
  }, []);

  return <div ref={barRef} className="nav-progress" aria-hidden="true" />;
}

export default function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <ProgressBar />
    </Suspense>
  );
}
