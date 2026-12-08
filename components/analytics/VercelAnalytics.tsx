"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

// Public-site measurement only: drop anything from the admin dashboard and
// strip query strings (search terms and filters can carry free text).
function publicOnly<T extends { url: string }>(event: T): T | null {
  try {
    const url = new URL(event.url);
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return null;
    url.search = "";
    url.hash = "";
    return { ...event, url: url.toString() };
  } catch {
    return null;
  }
}

/**
 * Mounted once in the root layout, on Vercel deployments only. Data appears
 * once Web Analytics and Speed Insights are enabled for the project in the
 * Vercel dashboard.
 */
export default function VercelAnalytics() {
  return (
    <>
      <Analytics beforeSend={(event: BeforeSendEvent) => publicOnly(event)} />
      <SpeedInsights beforeSend={(event) => publicOnly(event)} />
    </>
  );
}
