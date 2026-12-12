"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { FeedbackProvider } from "@/components/admin/ui/feedback";
import { focusRing } from "@/components/admin/ui/ui";
import {
  CarIcon,
  ExternalIcon,
  GridIcon,
  InboxIcon,
  LogOutIcon,
  MailIcon,
  MenuIcon,
  QuoteIcon,
  XIcon,
} from "@/components/admin/ui/icons";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: GridIcon, exact: true },
  { href: "/admin/leads", label: "Inquiries", icon: InboxIcon, countKey: "newLeads" as const },
  { href: "/admin/inventory", label: "Inventory", icon: CarIcon },
  { href: "/admin/testimonials", label: "Testimonials", icon: QuoteIcon },
  { href: "/admin/email", label: "Email", icon: MailIcon },
];

function Brand() {
  return (
    <Link href="/admin" className={`flex items-center gap-3 rounded-md ${focusRing}`} aria-label="Edgeline Exports admin — Dashboard">
      <Image src="/brand/edgeline-logo-white.png" alt="" width={501} height={145} className="h-7 w-auto" priority />
      <span className="rounded border border-white/15 px-1.5 py-0.5 font-body text-[10px] font-medium uppercase tracking-wider text-white/55">
        Admin
      </span>
    </Link>
  );
}

function NavLinks({ newLeads, onNavigate }: { newLeads: number; onNavigate?: () => void }) {
  const pathname = usePathname() ?? "";
  return (
    <ul className="space-y-0.5">
      {NAV.map(({ href, label, icon: Icon, countKey, exact }) => {
        const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        const count = countKey === "newLeads" ? newLeads : 0;
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`group flex min-h-[44px] items-center gap-3 rounded-md px-3 font-body text-[15px] transition-colors lg:min-h-[38px] lg:text-sm ${focusRing} ${
                active ? "bg-white/[0.08] font-medium text-white" : "text-white/65 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              <Icon className={`h-[18px] w-[18px] ${active ? "text-edgeline-red" : "text-white/45 group-hover:text-white/70"}`} />
              <span className="flex-1">{label}</span>
              {count > 0 && (
                <span className="rounded-full bg-edgeline-red px-1.5 py-px font-body text-[11px] font-semibold text-white" aria-label={`${count} new`}>
                  {count}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function AccountFooter({ email }: { email: string }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await createClient().auth.signOut();
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  };

  return (
    <div className="space-y-1 border-t border-white/[0.08] pt-3">
      <a
        href="/"
        target="_blank"
        rel="noopener"
        className={`flex min-h-[44px] items-center gap-3 rounded-md px-3 font-body text-[15px] text-white/65 transition-colors hover:bg-white/[0.04] hover:text-white lg:min-h-[38px] lg:text-sm ${focusRing}`}
      >
        <ExternalIcon className="h-[18px] w-[18px] text-white/45" />
        View website
      </a>
      <div className="flex items-center gap-2 px-3 pt-2">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] font-body text-xs font-semibold uppercase text-white/80"
        >
          {email.slice(0, 1)}
        </span>
        <p className="min-w-0 flex-1 truncate font-body text-[13px] text-white/60" title={email}>
          {email}
        </p>
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          aria-label="Sign out"
          title="Sign out"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-50 ${focusRing}`}
        >
          <LogOutIcon className="h-[18px] w-[18px]" />
        </button>
      </div>
    </div>
  );
}

export default function AdminShell({
  email,
  newLeads,
  children,
}: {
  email: string;
  newLeads: number;
  children: React.ReactNode;
}) {
  const drawerRef = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  // Close the drawer whenever navigation completes.
  useEffect(() => {
    drawerRef.current?.close();
  }, [pathname]);

  return (
    <FeedbackProvider>
      <div id="admin-root" className="admin-shell min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
        <a
          href="#admin-main"
          className="sr-only z-[100] rounded-md bg-white px-4 py-2 font-body text-sm font-medium text-black focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>

        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-dvh flex-col border-r border-white/[0.08] bg-[#0c0c0c] px-3 py-5 lg:flex">
          <div className="px-3 pb-6">
            <Brand />
          </div>
          <nav aria-label="Admin" className="flex-1 overflow-y-auto">
            <NavLinks newLeads={newLeads} />
          </nav>
          <AccountFooter email={email} />
        </aside>

        {/* Mobile / tablet top bar */}
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-white/[0.08] bg-[#0a0a0a]/90 px-2 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-[#0a0a0a]/75 lg:hidden [box-sizing:content-box]">
          <button
            type="button"
            onClick={() => drawerRef.current?.showModal()}
            aria-label="Open navigation"
            className={`relative flex h-11 w-11 items-center justify-center rounded-md text-white/80 hover:bg-white/[0.06] ${focusRing}`}
          >
            <MenuIcon className="h-5 w-5" />
            {newLeads > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-edgeline-red" aria-hidden="true" />}
          </button>
          <Brand />
        </header>

        <dialog
          ref={drawerRef}
          aria-label="Admin navigation"
          className="admin-shell admin-drawer m-0 h-dvh max-h-none w-[min(84vw,320px)] max-w-none border-r border-white/[0.08] bg-[#0c0c0c] p-0 text-white backdrop:bg-black/60"
          onClick={(e) => {
            // Clicking the backdrop (the dialog element itself) closes it.
            if (e.target === e.currentTarget) e.currentTarget.close();
          }}
        >
          <div className="flex h-full flex-col px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+0.75rem)]">
            <div className="flex items-center justify-between px-1 pb-4">
              <div className="px-2">
                <Brand />
              </div>
              <button
                type="button"
                onClick={() => drawerRef.current?.close()}
                aria-label="Close navigation"
                className={`flex h-11 w-11 items-center justify-center rounded-md text-white/70 hover:bg-white/[0.06] ${focusRing}`}
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>
            <nav aria-label="Admin" className="flex-1 overflow-y-auto">
              <NavLinks newLeads={newLeads} onNavigate={() => drawerRef.current?.close()} />
            </nav>
            <AccountFooter email={email} />
          </div>
        </dialog>

        <main id="admin-main" className="min-w-0 px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
          <div className="mx-auto w-full max-w-[1180px]">{children}</div>
        </main>
      </div>
    </FeedbackProvider>
  );
}
