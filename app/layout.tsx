import type { Metadata, Viewport } from "next";
import {
  Hanken_Grotesk,
  Newsreader,
  Plus_Jakarta_Sans,
  Rock_Salt,
} from "next/font/google";
import "./globals.css";
import VercelAnalytics from "@/components/analytics/VercelAnalytics";
import { BRAND_INTRO_BOOT_SCRIPT } from "@/components/loading/BrandIntro";
import NavigationProgress from "@/components/loading/NavigationProgress";
import { getTheme } from "@/lib/theme/server";
import { getLocale } from "@/lib/i18n/server";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";

// Public site serif: headings, vehicle names, prices and figures. Only the
// two weights in use (light 300 for headlines, 400 for prices and names).
const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["300", "400"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
});

// Public site sans: navigation, labels, buttons and body copy.
const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken-grotesk",
});

// Admin dashboard face. Public pages never use it, so it isn't preloaded
// there; the admin swaps it in from a metric-matched fallback.
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
  preload: false,
});

// Decorative brush accent — footer tagline only, so it isn't preloaded.
const rockSalt = Rock_Salt({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-rock-salt",
  preload: false,
});

const DEFAULT_TITLE = `${SITE_NAME} | Luxury & Performance Cars for Sale in Canada & the US`;

const verificationOther: Record<string, string> = {};
if (process.env.BING_SITE_VERIFICATION) {
  verificationOther["msvalidate.01"] = process.env.BING_SITE_VERIFICATION;
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_CA",
    url: "/",
    title: `${SITE_NAME} | ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: Object.keys(verificationOther).length > 0 ? verificationOther : undefined,
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export async function generateViewport(): Promise<Viewport> {
  const theme = await getTheme();
  return {
    // Matches the page ground so the browser bar blends into the header.
    themeColor: theme === "dark" ? "#0f0f0f" : "#ffffff",
    colorScheme: "light dark",
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const theme = await getTheme();
  const locale = await getLocale();

  return (
    <html lang={locale} className={theme === "dark" ? "dark" : undefined} suppressHydrationWarning>
      <head>
        {/* Runs before first paint so returning visitors never see the intro flash. */}
        <script dangerouslySetInnerHTML={{ __html: BRAND_INTRO_BOOT_SCRIPT }} />
      </head>
      <body
        className={`${newsreader.variable} ${hankenGrotesk.variable} ${plusJakartaSans.variable} ${rockSalt.variable} font-sans antialiased bg-surface text-surface-foreground`}
      >
        <NavigationProgress />
        {children}
        {/* The collection endpoints (/_vercel/insights, /_vercel/speed-insights)
            exist only on Vercel deployments; elsewhere (next start, previews on
            other hosts) the scripts would 404 and log console errors. */}
        {process.env.VERCEL === "1" && <VercelAnalytics />}
      </body>
    </html>
  );
}
