import Link from "next/link";
import Logo from "@/components/layout/Logo";
import AccentTagline from "@/components/layout/AccentTagline";
import { getTheme } from "@/lib/theme/server";
import CookieSettingsButton from "@/components/analytics/CookieSettingsButton";
import { getGaMeasurementId } from "@/lib/analytics";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { CONTACT, SITE_NAME, SOCIAL_PROFILES } from "@/lib/site";

export default async function Footer() {
  const theme = await getTheme();
  const locale = await getLocale();
  const t = getDictionary(locale);

  const NAV_LINKS = [
    { href: "/", label: t.footer.home },
    { href: "/inventory", label: t.nav.inventory },
    { href: "/about", label: t.nav.about },
    { href: "/contact", label: t.nav.contact },
  ];

  const SERVICE_LINKS = [
    { href: "/inventory", label: t.footer.buyFromUs },
    { href: "/source-a-car", label: t.footer.weFindIt },
    { href: "/sell-your-car", label: t.footer.sellToUs },
  ];


  const heading = "ui-label mb-4";
  const link = "transition-colors hover:text-ink hover:underline hover:underline-offset-4";

  return (
    <footer className="border-t border-line bg-surface text-ink-soft">
      <div className="site-wrap grid grid-cols-2 gap-x-6 gap-y-10 pb-10 pt-14 md:grid-cols-[1.4fr_1fr_1fr_1.4fr] md:gap-x-10">
        <div className="col-span-2 md:col-span-1">
          <Logo variant={theme === "dark" ? "dark" : "light"} className="h-[72px] w-auto" />
          <AccentTagline className="mt-4 text-lg leading-relaxed text-edgeline-red">{t.footer.tagline}</AccentTagline>
        </div>

        <div>
          <h2 className={heading}>{t.footer.navigate}</h2>
          <ul className="space-y-2 text-sm">
            {NAV_LINKS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={link}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className={heading}>{t.footer.services}</h2>
          <ul className="space-y-2 text-sm">
            {SERVICE_LINKS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={link}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="col-span-2 md:col-span-1">
          <h2 className={heading}>{t.footer.contact}</h2>
          <ul className="space-y-2 text-sm tabular-nums">
            <li>
              <a href={`mailto:${CONTACT.email}`} className={`[overflow-wrap:anywhere] ${link}`}>
                {CONTACT.email.split("@")[0]}
                <wbr />@{CONTACT.email.split("@")[1]}
              </a>
            </li>
            {CONTACT.phones.map((phone, i) => (
              <li key={phone}>
                <a href={`tel:${CONTACT.phonesE164[i]}`} className={link}>
                  {phone}
                </a>
              </li>
            ))}
            <li className="text-ink-muted">{t.footer.nationwideDelivery}</li>
            {SOCIAL_PROFILES.map((profile) => (
              <li key={profile.name}>
                <a href={profile.url} target="_blank" rel="noopener noreferrer me" className={link}>
                  {profile.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="site-wrap">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 border-t border-line pb-10 pt-4 text-[13px] text-ink-muted">
          <p>
            &copy; {new Date().getFullYear()} {SITE_NAME}. {t.footer.rightsReserved}
          </p>
          <div className="flex gap-6">
            <Link href="/privacy" className="inline-flex min-h-[44px] items-center hover:text-ink hover:underline hover:underline-offset-4">
              {t.footer.privacy}
            </Link>
            {getGaMeasurementId() && (
              <CookieSettingsButton
                label={t.footer.cookieSettings}
                className="inline-flex min-h-[44px] items-center hover:text-ink hover:underline hover:underline-offset-4"
              />
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
