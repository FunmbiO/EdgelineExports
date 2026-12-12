import type { Metadata } from "next";
import Link from "next/link";
import { getLeads, getLeadStatusCounts } from "@/lib/leads";
import { INQUIRY_CATEGORIES, INQUIRY_STATUSES, isCategory, isStatus, statusLabel, categoryLabel } from "@/lib/inquiries/categories";
import LeadList from "@/components/admin/leads/LeadList";
import { EmptyState, LinkButton, Notice, PageHeader, focusRing, inputClass, selectClass, buttonClass } from "@/components/admin/ui/ui";
import { InboxIcon, SearchIcon } from "@/components/admin/ui/icons";
import type { Lead, LeadSource, LeadStatus } from "@/types/lead";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Inquiries" };

interface SearchParams {
  status?: string;
  category?: string;
  q?: string;
  archived?: string;
}

function hrefWith(current: SearchParams, patch: Partial<SearchParams>): string {
  const next = { ...current, ...patch };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(next)) if (value) params.set(key, value);
  const query = params.toString();
  return query ? `/admin/leads?${query}` : "/admin/leads";
}

export default async function AdminLeadsPage({ searchParams }: { searchParams: SearchParams }) {
  const archived = searchParams.archived === "1";
  const status: LeadStatus | undefined = !archived && isStatus(searchParams.status) ? searchParams.status : undefined;
  const category: LeadSource | undefined = isCategory(searchParams.category) ? searchParams.category : undefined;
  const q = (searchParams.q ?? "").trim().slice(0, 80);
  const current: SearchParams = { status, category, q: q || undefined, archived: archived ? "1" : undefined };

  let leads: Lead[] = [];
  let failed = false;
  const counts = await getLeadStatusCounts();
  try {
    leads = await getLeads({ status, category, q, archived });
  } catch (err) {
    console.error("Admin leads failed:", err);
    failed = true;
  }

  const tabs: { key: string; label: string; count: number; href: string; active: boolean }[] = [
    { key: "all", label: "All", count: counts.all, href: hrefWith(current, { status: undefined, archived: undefined }), active: !status && !archived },
    ...INQUIRY_STATUSES.map((s) => ({
      key: s.value,
      label: s.label,
      count: counts[s.value],
      href: hrefWith(current, { status: s.value, archived: undefined }),
      active: status === s.value,
    })),
    { key: "archived", label: "Archived", count: counts.archived, href: hrefWith(current, { status: undefined, archived: "1" }), active: archived },
  ];
  const filtering = Boolean(status || category || q || archived);

  return (
    <>
      <PageHeader
        title="Inquiries"
        description={counts.new > 0 ? `${counts.new} new ${counts.new === 1 ? "inquiry needs" : "inquiries need"} a first look.` : "You're all caught up."}
      />

      <nav aria-label="Filter by status" className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-1 rounded-lg border border-white/[0.08] bg-white/[0.02] p-1">
          {tabs.map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={`flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-md px-3 font-body text-sm transition-colors ${focusRing} ${
                tab.active ? "bg-white/[0.1] font-medium text-white" : "text-white/60 hover:text-white"
              }`}
            >
              {tab.label}
              <span className={`text-xs tabular-nums ${tab.active ? "text-white/70" : "text-white/55"}`}>{tab.count}</span>
            </Link>
          ))}
        </div>
      </nav>

      {/* A plain GET form: works without JavaScript and keeps the filters in the URL. */}
      <form action="/admin/leads" method="get" role="search" className="mb-6 grid gap-2 sm:grid-cols-[minmax(0,1fr)_14rem_auto]">
        {status && <input type="hidden" name="status" value={status} />}
        {archived && <input type="hidden" name="archived" value="1" />}
        <label className="relative block">
          <span className="sr-only">Search inquiries</span>
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
          <input type="search" name="q" defaultValue={q} placeholder="Name, email, phone or reference" className={`${inputClass} pl-9`} />
        </label>
        <label className="block">
          <span className="sr-only">Category</span>
          <select name="category" defaultValue={category ?? ""} className={selectClass}>
            <option value="">All categories</option>
            {INQUIRY_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={buttonClass("secondary")}>
          Apply
        </button>
      </form>

      {failed ? (
        <Notice tone="danger" title="Couldn't load inquiries">
          The database didn&apos;t respond. Refresh the page to try again.
        </Notice>
      ) : leads.length === 0 ? (
        <EmptyState
          icon={<InboxIcon className="h-8 w-8" />}
          title={
            q
              ? `Nothing matches “${q}”`
              : archived
                ? "No archived inquiries"
                : status || category
                  ? `No ${[status && statusLabel(status).toLowerCase(), category && categoryLabel(category).toLowerCase()].filter(Boolean).join(" ")} inquiries`
                  : "No inquiries yet"
          }
          description={
            filtering
              ? "Try another filter or search."
              : "Sell requests, dealer appraisals and other inquiries from the website land here automatically."
          }
          action={filtering ? <LinkButton href="/admin/leads">Clear filters</LinkButton> : undefined}
        />
      ) : (
        <LeadList leads={leads} />
      )}
    </>
  );
}
