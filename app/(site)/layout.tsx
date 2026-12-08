import SiteChrome from "@/components/layout/SiteChrome";
import JsonLd from "@/components/seo/JsonLd";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
import BrandIntro from "@/components/loading/BrandIntro";
import { organizationJsonLd } from "@/lib/seo/json-ld";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BrandIntro />
      <JsonLd data={organizationJsonLd()} />
      <SiteChrome>{children}</SiteChrome>
      <GoogleAnalytics />
    </>
  );
}
