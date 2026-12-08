import type { Metadata, Viewport } from "next";
import {
  Abril_Fatface,
  Yeseva_One,
  Barlow_Condensed,
  Plus_Jakarta_Sans,
  Rock_Salt,
} from "next/font/google";
import "./globals.css";
import Nav from "@/components/layout/Nav";
import Footer from "@/components/layout/Footer";
import JsonLd from "@/components/seo/JsonLd";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
import BrandIntro, { BRAND_INTRO_BOOT_SCRIPT } from "@/components/loading/BrandIntro";
import NavigationProgress from "@/components/loading/NavigationProgress";
import { getTheme } from "@/lib/theme/server";
import { getLocale } from "@/lib/i18n/server";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";
import { organizationJsonLd } from "@/lib/seo/json-ld";

// Primary display face — bold editorial headlines across the site.
const abrilFatface = Abril_Fatface({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-abril-fatface",
});

// Secondary heading face — page titles and section headers.
const yesevaOne = Yeseva_One({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-yeseva-one",
});

// Variable font: one file covers every weight instead of five.
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-barlow-condensed",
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

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  colorScheme: "light dark",
};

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
        className={`${abrilFatface.variable} ${yesevaOne.variable} ${plusJakartaSans.variable} ${barlowCondensed.variable} ${rockSalt.variable} font-body antialiased bg-surface text-surface-foreground`}
      >
        <BrandIntro />
        <NavigationProgress />
        <JsonLd data={organizationJsonLd()} />
        <Nav theme={theme} locale={locale} />
        <main id="main-content">{children}</main>
        <Footer />
        <GoogleAnalytics />
      </body>
    </html>
  );
}
