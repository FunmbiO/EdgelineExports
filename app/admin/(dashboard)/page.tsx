import type { Metadata } from "next";
import Link from "next/link";
import { getDashboardStats, type DashboardStats } from "@/lib/leads";
import { INQUIRY_STATUSES, categoryLabel, HIGH_INTENT_CATEGORIES } from "@/lib/inquiries/categories";
import { formatRelativeTime } from "@/lib/format";
import { Badge, EmptyState, LinkButton, Notice, PageHeader, Section, focusRing } from "@/components/admin/ui/ui";
import { InboxIcon, PlusIcon } from "@/components/admin/ui/icons";
import StorageCleanupCard from "@/components/admin/StorageCleanupCard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard" };

function Stat({ label, value, href, hint }: { label: string; value: number; href?: string; hint?: string }) {
  const body = (
    <>
      <p className="font-body text-[13px] text-white/55">{label}</p>
      <p className="mt-1 font-body text-3xl font-semibold tabular-nums tracking-tight text-white">{value}</p>
      {hint && <p className="mt-1 font-body text-xs text-white/45">{hint}</p>}
    </>
  );
  const cls = "block rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5";
  return href ? (
    <Link href={href} className={`${cls} transition-colors hover:border-white/20 ${focusRing}`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Bars({ rows, total }: { rows: { label: string; count: number; href?: string }[]; total: number }) {
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 font-body text-sm">
            {row.href ? (
              <Link href={row.href} className={`rounded text-white/80 hover:text-white ${focusRing}`}>
                {row.label}
              </Link>
            ) : (
              <span className="text-white/80">{row.label}</span>
            )}
            <span className="tabular-nums text-white">{row.count}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]" aria-hidden="true">
            <div className="h-full rounded-full bg-edgeline-red" style={{ width: `${total ? Math.max(3, (row.count / total) * 100) : 0}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function AdminDashboardPage() {
  let stats: DashboardStats | null = null;
  try {
    stats = await getDashboardStats();
  } catch (err) {
    console.error("Admin dashboard failed:", err);
  }

  if (!stats) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Notice tone="danger" title="Couldn't load the dashboard">
          The database didn&apos;t respond. Refresh the page to try again.
        </Notice>
      </>
    );
  }

  const statusRows = INQUIRY_STATUSES.map((s) => ({ label: s.label, count: stats.byStatus[s.value], href: `/admin/leads?status=${s.value}` })).filter(
    (row) => row.count > 0,
  );

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={stats.newCount > 0 ? `${stats.newCount} new ${stats.newCount === 1 ? "inquiry needs" : "inquiries need"} a first look.` : "No new inquiries waiting."}
        actions={
          <LinkButton href="/admin/inventory/new" variant="secondary">
            <PlusIcon className="h-4 w-4" /> Add vehicle
          </LinkButton>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="New" value={stats.newCount} href="/admin/leads?status=new" hint="Not looked at yet" />
        <Stat label="Open" value={stats.open} href="/admin/leads" hint="New through in progress" />
        <Stat label="Last 7 days" value={stats.last7Days} hint="Inquiries received" />
        <Stat label="Completed" value={stats.completed30Days} href="/admin/leads?status=completed" hint="Last 30 days" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Section title="By category" description={`Last 30 days · ${stats.last30Days} ${stats.last30Days === 1 ? "inquiry" : "inquiries"}`}>
          {stats.byCategory30Days.length ? (
            <Bars
              total={stats.last30Days}
              rows={stats.byCategory30Days.map((c) => ({ label: c.label, count: c.count, href: `/admin/leads?category=${c.value}` }))}
            />
          ) : (
            <p className="font-body text-sm text-white/55">No inquiries in the last 30 days.</p>
          )}
        </Section>

        <Section title="By status" description={`${stats.byStatus.all} active · ${stats.byStatus.archived} archived`}>
          {statusRows.length ? <Bars total={stats.byStatus.all} rows={statusRows} /> : <p className="font-body text-sm text-white/55">No active inquiries.</p>}
        </Section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Section
          title="Latest inquiries"
          actions={
            stats.recent.length > 0 && (
              <LinkButton href="/admin/leads" variant="ghost" size="sm">
                View all
              </LinkButton>
            )
          }
        >
          {stats.recent.length ? (
            <ul className="-my-2 divide-y divide-white/[0.06]">
              {stats.recent.map((lead) => (
                <li key={lead.id} className="relative flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {lead.status === "new" && <span className="h-2 w-2 rounded-full bg-edgeline-red" role="img" aria-label="New" />}
                      <Link
                        href={`/admin/leads/${lead.id}`}
                        className={`truncate rounded font-body text-sm font-medium text-white after:absolute after:inset-0 ${focusRing}`}
                      >
                        {lead.name}
                      </Link>
                      <Badge tone={HIGH_INTENT_CATEGORIES.has(lead.source) ? "brand" : "neutral"}>{categoryLabel(lead.source)}</Badge>
                    </div>
                  </div>
                  <time dateTime={lead.createdAt} className="shrink-0 font-body text-xs text-white/50">
                    {formatRelativeTime(lead.createdAt)}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<InboxIcon className="h-8 w-8" />}
              title="No inquiries yet"
              description="Sell requests, dealer appraisals and other website inquiries appear here as they arrive."
            />
          )}
        </Section>

        <div className="space-y-6">
          <Section title="Inventory" actions={<LinkButton href="/admin/inventory" variant="ghost" size="sm">Manage</LinkButton>}>
            {stats.vehicles.total ? (
              <dl className="grid grid-cols-2 gap-4">
                {(
                  [
                    ["Available", stats.vehicles.available],
                    ["Reserved", stats.vehicles.reserved],
                    ["Sold", stats.vehicles.sold],
                    ["Draft", stats.vehicles.draft],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt className="font-body text-[13px] text-white/55">{label}</dt>
                    <dd className="font-body text-xl font-semibold tabular-nums text-white">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="font-body text-sm text-white/55">No vehicles listed. The website shows a &ldquo;new inventory arrives regularly&rdquo; message until you add one.</p>
            )}
          </Section>
          <StorageCleanupCard />
        </div>
      </div>
    </>
  );
}
