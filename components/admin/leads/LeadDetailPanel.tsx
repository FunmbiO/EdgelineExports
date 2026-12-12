"use client";

import { useState } from "react";
import { Button, Section, focusRing, inputClass } from "@/components/admin/ui/ui";
import { ArchiveIcon, CheckIcon } from "@/components/admin/ui/icons";
import { useLeadUpdate } from "@/components/admin/leads/useLeadUpdate";
import { useUnsavedChanges } from "@/components/admin/useUnsavedChanges";
import { STATUS_OPTIONS } from "@/lib/lead-status";
import type { Lead, LeadStatus } from "@/types/lead";

export default function LeadDetailPanel({ lead }: { lead: Lead }) {
  const updateLead = useLeadUpdate();
  const [status, setStatus] = useState<LeadStatus>(lead.status);
  const [savingStatus, setSavingStatus] = useState(false);
  const [notes, setNotes] = useState(lead.notes ?? "");
  const [savedNotes, setSavedNotes] = useState(lead.notes ?? "");
  const [savingNotes, setSavingNotes] = useState(false);
  const notesDirty = notes !== savedNotes;
  useUnsavedChanges(notesDirty);

  const changeStatus = async (next: LeadStatus) => {
    if (next === status) return;
    const previous = status;
    setStatus(next);
    setSavingStatus(true);
    const ok = await updateLead(lead.id, { status: next }, `Marked ${STATUS_OPTIONS.find((o) => o.value === next)?.label.toLowerCase()}`);
    if (!ok) setStatus(previous);
    setSavingStatus(false);
  };

  const [archiving, setArchiving] = useState(false);
  const archived = Boolean(lead.archivedAt);
  const toggleArchive = async () => {
    setArchiving(true);
    await updateLead(lead.id, { archived: !archived }, archived ? "Moved back to inquiries" : "Archived");
    setArchiving(false);
  };

  const saveNotes = async () => {
    setSavingNotes(true);
    if (await updateLead(lead.id, { notes }, "Notes saved")) setSavedNotes(notes);
    setSavingNotes(false);
  };

  return (
    <div className="space-y-6">
      <Section title="Status">
        <div className="grid gap-2" role="radiogroup" aria-label="Lead status">
          {STATUS_OPTIONS.map((opt) => {
            const checked = status === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={checked}
                disabled={savingStatus}
                onClick={() => void changeStatus(opt.value)}
                className={`flex min-h-[48px] items-center justify-between gap-3 rounded-lg border px-3 text-left transition-colors disabled:opacity-60 ${focusRing} ${
                  checked ? "border-white/40 bg-white/[0.07]" : "border-white/10 hover:border-white/20"
                }`}
              >
                <span>
                  <span className="block font-body text-sm font-medium text-white">{opt.label}</span>
                  <span className="block font-body text-xs text-white/50">{opt.description}</span>
                </span>
                {checked && <CheckIcon className="h-4 w-4 text-white" />}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Internal notes" description="Only visible to your team.">
        <label htmlFor="lead-notes" className="sr-only">
          Internal notes
        </label>
        <textarea
          id="lead-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={6}
          placeholder="Calls, offers, next steps…"
          className={`${inputClass} resize-y`}
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="font-body text-[13px] text-white/50" aria-live="polite">
            {notesDirty ? "Unsaved changes" : savedNotes ? "Saved" : ""}
          </span>
          <Button variant="primary" onClick={saveNotes} loading={savingNotes} disabled={!notesDirty}>
            Save notes
          </Button>
        </div>
      </Section>

      <Section
        title={archived ? "Archived" : "Archive"}
        description={archived ? "Hidden from the main list. Restore it to bring it back." : "Hide this inquiry from the main list. Nothing is deleted."}
      >
        <Button variant="secondary" onClick={toggleArchive} loading={archiving}>
          <ArchiveIcon className="h-4 w-4" /> {archived ? "Restore inquiry" : "Archive inquiry"}
        </Button>
      </Section>
    </div>
  );
}
