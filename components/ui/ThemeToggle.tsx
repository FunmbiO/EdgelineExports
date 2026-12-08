"use client";

import { useState } from "react";
import type { Theme } from "@/lib/theme/server";

export default function ThemeToggle({ theme }: { theme: Theme }) {
  const [pending, setPending] = useState(false);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.classList.toggle("dark", next === "dark");
    setPending(true);
    // router.refresh() doesn't reliably pick up a cookie set in the same
    // tick (stale Router Cache payload); a full reload guarantees the
    // server re-renders with the new theme.
    window.location.reload();
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="-mx-2.5 flex h-11 w-11 items-center justify-center text-ink-muted transition-colors hover:text-ink disabled:opacity-50"
    >
      {theme === "dark" ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-[18px] w-[18px]">
          <circle cx="12" cy="12" r="4.5" />
          <path
            strokeLinecap="round"
            d="M12 2.5v2M12 19.5v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2.5 12h2M19.5 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-[18px] w-[18px]">
          <path strokeLinejoin="round" d="M20.4 14.7A8.3 8.3 0 0 1 9.3 3.6 9.3 9.3 0 1 0 20.4 14.7Z" />
        </svg>
      )}
    </button>
  );
}
