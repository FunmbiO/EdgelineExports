"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Logo from "@/components/layout/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import LanguageToggle from "@/components/ui/LanguageToggle";
import TrackedLink from "@/components/analytics/TrackedLink";
import type { Theme } from "@/lib/theme/server";
import type { Locale } from "@/lib/i18n/dictionary";
import { getDictionary } from "@/lib/i18n/dictionary";

export default function Nav({ theme, locale }: { theme: Theme; locale: Locale }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const t = getDictionary(locale);

  // Selling comes first: it's most of the business.
  const NAV_LINKS = [
    { href: "/sell-your-car", label: t.nav.sellYourCar },
    { href: "/dealer-services", label: t.nav.dealerServices },
    { href: "/inventory", label: t.nav.inventory },
    { href: "/source-a-car", label: t.nav.sourceACar },
    { href: "/about", label: t.nav.about },
    { href: "/contact", label: t.nav.contact },
  ];
  const MENU_LINKS = [{ href: "/", label: t.nav.home }, ...NAV_LINKS, { href: "/wholesale-and-exports", label: t.nav.wholesale }];

  const isCurrent = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  // Tell the sticky mobile sell bar to step aside while the menu is open.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-menu-open", open);
    return () => document.documentElement.removeAttribute("data-menu-open");
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-t-2 border-b-line border-t-edgeline-red bg-surface">
      <div className="site-wrap grid grid-cols-[auto_1fr_auto] items-center gap-6 py-2 xl:gap-6 2xl:gap-8">
        <Link href="/" aria-label="Edgeline Exports — Home" className="block">
          <Logo priority variant={theme === "dark" ? "dark" : "light"} className="h-14 w-auto sm:h-16" />
        </Link>

        <nav aria-label="Main" className="hidden justify-center gap-[clamp(12px,1.5vw,30px)] xl:flex">
          {NAV_LINKS.slice(1).map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isCurrent(link.href) ? "page" : undefined}
              className="nav-link whitespace-nowrap py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-4 xl:flex 2xl:gap-5">
          <LanguageToggle locale={locale} />
          <ThemeToggle theme={theme} />
          <Link
            href="/admin/login"
            rel="nofollow"
            className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted transition-colors hover:text-ink"
          >
            {t.nav.admin}
          </Link>
          <TrackedLink
            location="nav"
            href="/sell-your-car"
            aria-current={isCurrent("/sell-your-car") ? "page" : undefined}
            className="btn btn-primary min-h-[44px] whitespace-nowrap px-5"
          >
            {t.nav.sellYourCar}
          </TrackedLink>
        </div>

        <div className="col-start-3 flex items-center gap-3 xl:hidden">
          <TrackedLink location="nav_mobile" href="/sell-your-car" className="btn btn-primary hidden min-h-[40px] whitespace-nowrap px-4 text-[11px] sm:inline-flex">
            {t.nav.sellYourCar}
          </TrackedLink>
          <LanguageToggle locale={locale} />
          <ThemeToggle theme={theme} />
          <button
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((prev) => !prev)}
            className="min-h-[44px] px-0.5 text-xs font-semibold uppercase tracking-[0.16em] text-ink"
          >
            {open ? t.nav.closeMenu : t.nav.menu}
          </button>
        </div>
      </div>

      {open && (
        <nav id="site-menu" aria-label="Main" className="max-h-[calc(100dvh-80px)] overflow-y-auto border-t border-line xl:hidden">
          <div className="site-wrap pb-6">
            <TrackedLink location="menu" href="/sell-your-car" onClick={() => setOpen(false)} className="btn btn-primary mt-5 w-full">
              {t.nav.sellYourCar}
            </TrackedLink>
            <ul className="mt-3">
              {MENU_LINKS.map((link) => (
                <li key={link.href} className="border-b border-line">
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={isCurrent(link.href) ? "page" : undefined}
                    className="flex min-h-[52px] items-center font-serif text-2xl font-light text-ink aria-[current=page]:text-[color:var(--red-text)]"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href="/admin/login"
              rel="nofollow"
              onClick={() => setOpen(false)}
              className="mt-3 flex min-h-[44px] items-center justify-center text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted"
            >
              {t.nav.admin}
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
