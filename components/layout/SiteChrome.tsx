import Nav from "@/components/layout/Nav";
import Footer from "@/components/layout/Footer";
import { getTheme } from "@/lib/theme/server";
import { getLocale } from "@/lib/i18n/server";

/** Public-site frame: header, main landmark and footer. The admin has its own shell. */
export default async function SiteChrome({ children }: { children: React.ReactNode }) {
  const [theme, locale] = await Promise.all([getTheme(), getLocale()]);
  return (
    <>
      <Nav theme={theme} locale={locale} />
      <main id="main-content">{children}</main>
      <Footer />
    </>
  );
}
