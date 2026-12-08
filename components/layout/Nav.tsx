"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import Logo from "@/components/layout/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import LanguageToggle from "@/components/ui/LanguageToggle";
import type { Theme } from "@/lib/theme/server";
import type { Locale } from "@/lib/i18n/dictionary";
import { getDictionary } from "@/lib/i18n/dictionary";

export default function Nav({ theme, locale }: { theme: Theme; locale: Locale }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const t = getDictionary(locale);

  const NAV_LINKS = [
    { href: "/inventory", label: t.nav.inventory },
    { href: "/source-a-car", label: t.nav.sourceACar },
    { href: "/sell-your-car", label: t.nav.sellYourCar },
    { href: "/about", label: t.nav.about },
    { href: "/contact", label: t.nav.contact },
  ];
  const MENU_LINKS = [{ href: "/", label: t.footer.home }, ...NAV_LINKS];

  const isCurrent = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-50 border-b border-t-2 border-b-line border-t-edgeline-red bg-surface">
      <div className="site-wrap grid grid-cols-[auto_1fr_auto] items-center gap-6 py-2 xl:gap-6 2xl:gap-8">
        <Link href="/" aria-label="Edgeline Exports — Home" className="block">
          <Logo priority variant={theme === "dark" ? "dark" : "light"} className="h-14 w-auto sm:h-16" />
        </Link>

        <nav aria-label="Main" className="hidden justify-center gap-[clamp(14px,1.9vw,36px)] xl:flex">
          {NAV_LINKS.map((link) => (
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
          <Link href="/source-a-car" className="btn min-h-[44px] whitespace-nowrap px-5">
            {t.nav.findMyCar}
          </Link>
        </div>

        <div className="col-start-3 flex items-center gap-4 xl:hidden">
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
        <nav id="site-menu" aria-label="Main" className="border-t border-line xl:hidden">
          <div className="site-wrap pb-6">
            <ul>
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
            <Link href="/source-a-car" onClick={() => setOpen(false)} className="btn btn-primary mt-6 w-full">
              {t.nav.findMyCar}
            </Link>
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
