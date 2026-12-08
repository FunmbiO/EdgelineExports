import type { Metadata } from "next";
import Link from "next/link";
import { getLeads, getLeadStatusCounts } from "@/lib/leads";
import LeadList from "@/components/admin/leads/LeadList";
import { EmptyState, Notice, PageHeader, focusRing } from "@/components/admin/ui/ui";
import { InboxIcon } from "@/components/admin/ui/icons";
import type { Lead, LeadStatus } from "@/types/lead";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Leads" };

const TABS: { value?: LeadStatus; label: string; countKey: "all" | LeadStatus }[] = [
  { value: undefined, label: "All", countKey: "all" },
  { value: "new", label: "New", countKey: "new" },
  { value: "contacted", label: "Contacted", countKey: "contacted" },
  { value: "active", label: "Active", countKey: "active" },
  { value: "closed", label: "Closed", countKey: "closed" },
];

export default async function AdminLeadsPage({ searchParams }: { searchParams: { status?: string } }) {
  const activeStatus = TABS.find((t) => t.value === searchParams.status)?.value;
  let leads: Lead[] = [];
  let failed = false;
  const counts = await getLeadStatusCounts();
  try {
    leads = await getLeads(activeStatus);
  } catch (err) {
    console.error("Admin leads failed:", err);
    failed = true;
  }

  return (
    <>
      <PageHeader
        title="Leads"
        description={counts.new > 0 ? `${counts.new} new ${counts.new === 1 ? "enquiry needs" : "enquiries need"} a first reply.` : "You're all caught up."}
      />

      <nav aria-label="Filter leads" className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-1 rounded-lg border border-white/[0.08] bg-white/[0.02] p-1">
          {TABS.map((tab) => {
            const active = activeStatus === tab.value;
            return (
              <Link
                key={tab.label}
                href={tab.value ? `/admin/leads?status=${tab.value}` : "/admin/leads"}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[36px] items-center gap-1.5 rounded-md px-3 font-body text-sm transition-colors ${focusRing} ${
                  active ? "bg-white/[0.1] font-medium text-white" : "text-white/60 hover:text-white"
                }`}
              >
                {tab.label}
                <span className={`text-xs tabular-nums ${active ? "text-white/70" : "text-white/55"}`}>{counts[tab.countKey]}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {failed ? (
        <Notice tone="danger" title="Couldn't load leads">
          The database didn&apos;t respond. Refresh the page to try again.
        </Notice>
      ) : leads.length === 0 ? (
        <EmptyState
          icon={<InboxIcon className="h-8 w-8" />}
          title={activeStatus ? `No ${activeStatus} leads` : "No leads yet"}
          description={activeStatus ? "Leads with this status will appear here." : "Enquiries from the website's forms land here automatically."}
        />
      ) : (
        <LeadList leads={leads} />
      )}
    </>
  );
}
