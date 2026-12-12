"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, focusRing, selectClass } from "@/components/admin/ui/ui";
import { MailIcon, PhoneIcon } from "@/components/admin/ui/icons";
import { useLeadUpdate } from "@/components/admin/leads/useLeadUpdate";
import { HIGH_INTENT_SOURCES, SOURCE_LABELS } from "@/lib/lead-fields";
import { STATUS_OPTIONS } from "@/lib/lead-status";
import { formatRelativeTime } from "@/lib/format";
import type { Lead, LeadStatus } from "@/types/lead";

function StatusSelect({ lead, onChange }: { lead: Lead; onChange: (status: LeadStatus) => void }) {
  return (
    <>
      <label htmlFor={`status-${lead.id}`} className="sr-only">
        Status for {lead.name}
      </label>
      <select
        id={`status-${lead.id}`}
        value={lead.status}
        onChange={(e) => onChange(e.target.value as LeadStatus)}
        className={`${selectClass} relative z-10 w-[9.5rem] py-2 sm:text-[13px]`}
      >
        {STATUS_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </>
  );
}

function ContactActions({ lead }: { lead: Lead }) {
  const cls = `relative z-10 flex h-10 w-10 items-center justify-center rounded-md text-white/55 transition-colors hover:bg-white/[0.07] hover:text-white ${focusRing}`;
  return (
    <div className="flex items-center gap-1">
      <a href={`mailto:${lead.email}`} className={cls} aria-label={`Email ${lead.name}`} title={lead.email}>
        <MailIcon className="h-[18px] w-[18px]" />
      </a>
      {lead.phone && (
        <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className={cls} aria-label={`Call ${lead.name}`} title={lead.phone}>
          <PhoneIcon className="h-[18px] w-[18px]" />
        </a>
      )}
    </div>
  );
}

export default function LeadList({ leads: initial }: { leads: Lead[] }) {
  const [leads, setLeads] = useState(initial);
  useEffect(() => setLeads(initial), [initial]);
  const updateLead = useLeadUpdate();

  const changeStatus = async (lead: Lead, status: LeadStatus) => {
    const previous = lead.status;
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, status } : l)));
    const ok = await updateLead(lead.id, { status }, `${lead.name} marked ${STATUS_OPTIONS.find((o) => o.value === status)?.label.toLowerCase()}`);
    if (!ok) setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, status: previous } : l)));
  };

  return (
    <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08]">
      {leads.map((lead) => (
        <li key={lead.id} className="relative flex flex-col gap-3 bg-white/[0.015] p-4 transition-colors hover:bg-white/[0.03] md:flex-row md:items-center md:gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              {lead.status === "new" && <span className="h-2 w-2 shrink-0 rounded-full bg-edgeline-red" role="img" aria-label="New" />}
              <Link
                href={`/admin/leads/${lead.id}`}
                className={`rounded font-body text-[15px] font-medium text-white after:absolute after:inset-0 after:content-[''] ${focusRing}`}
              >
                {lead.name}
              </Link>
              <Badge tone={HIGH_INTENT_SOURCES.has(lead.source) ? "brand" : "neutral"}>{SOURCE_LABELS[lead.source] ?? lead.source}</Badge>
            </div>
            <p className="mt-1 truncate font-body text-[13px] text-white/55">
              {lead.email}
              {lead.phone ? ` · ${lead.phone}` : ""}
              {lead.province ? ` · ${lead.province}` : ""}
              {lead.reference ? <span className="font-mono"> · {lead.reference}</span> : null}
            </p>
            {lead.notes && <p className="mt-1.5 line-clamp-1 font-body text-[13px] text-white/55">“{lead.notes}”</p>}
          </div>
          <div className="flex items-center justify-between gap-3 md:justify-end">
            <time dateTime={lead.createdAt} className="font-body text-[13px] text-white/55 md:w-28 md:text-right">
              {formatRelativeTime(lead.createdAt)}
            </time>
            <div className="flex items-center gap-2">
              <ContactActions lead={lead} />
              <StatusSelect lead={lead} onChange={(status) => void changeStatus(lead, status)} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
