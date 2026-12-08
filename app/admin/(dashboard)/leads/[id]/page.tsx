import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLeadById, getLatestSubmissionForLead } from "@/lib/leads";
import { HIGH_INTENT_SOURCES, SOURCE_LABELS, getDisplayableSubmissionFields } from "@/lib/lead-fields";
import { formatRelativeTime } from "@/lib/format";
import LeadDetailPanel from "@/components/admin/leads/LeadDetailPanel";
import { Badge, LinkButton, PageHeader, Section, buttonClass } from "@/components/admin/ui/ui";
import { ExternalIcon, MailIcon, PhoneIcon } from "@/components/admin/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lead" };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminLeadDetailPage({ params }: { params: { id: string } }) {
  const lead = UUID_PATTERN.test(params.id) ? await getLeadById(params.id) : null;
  if (!lead) notFound();

  const submission = await getLatestSubmissionForLead(lead.id);
  const fields = submission ? getDisplayableSubmissionFields(submission.payload) : [];
  const vehicleSlug =
    (submission?.type === "inquiry" || submission?.type === "report") && typeof submission.payload.vehicleSlug === "string"
      ? submission.payload.vehicleSlug
      : null;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/leads", label: "Leads" }}
        title={lead.name}
        meta={<Badge tone={HIGH_INTENT_SOURCES.has(lead.source) ? "brand" : "neutral"}>{SOURCE_LABELS[lead.source] ?? lead.source}</Badge>}
        description={`Received ${formatRelativeTime(lead.createdAt)}`}
        actions={
          <>
            {lead.phone && (
              <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className={buttonClass("secondary")}>
                <PhoneIcon className="h-4 w-4" /> Call
              </a>
            )}
            <LinkButton href={`/admin/email?to=${encodeURIComponent(lead.email)}&name=${encodeURIComponent(lead.name)}`} variant="primary">
              <MailIcon className="h-4 w-4" /> Send email
            </LinkButton>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-6">
          <Section title="Contact">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="font-body text-[13px] text-white/50">Email</dt>
                <dd className="mt-0.5 break-words font-body text-sm">
                  <a href={`mailto:${lead.email}`} className="text-white underline decoration-white/25 underline-offset-2 hover:decoration-white">
                    {lead.email}
                  </a>
                </dd>
              </div>
              {lead.phone && (
                <div>
                  <dt className="font-body text-[13px] text-white/50">Phone</dt>
                  <dd className="mt-0.5 font-body text-sm">
                    <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className="text-white underline decoration-white/25 underline-offset-2 hover:decoration-white">
                      {lead.phone}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </Section>

          <Section
            title="What they asked"
            actions={
              vehicleSlug && (
                <a href={`/inventory/${vehicleSlug}`} target="_blank" rel="noopener" className={buttonClass("ghost", "sm")}>
                  View vehicle <ExternalIcon className="h-4 w-4" />
                </a>
              )
            }
          >
            {fields.length > 0 ? (
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                {fields.map((field) => (
                  <div key={field.label} className={`min-w-0 ${field.multiline ? "sm:col-span-2" : ""}`}>
                    <dt className="font-body text-[13px] text-white/50">{field.label}</dt>
                    <dd className="mt-0.5 whitespace-pre-line break-words font-body text-sm text-white">{field.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="font-body text-sm text-white/55">No form details on file for this lead.</p>
            )}
          </Section>
        </div>

        <LeadDetailPanel lead={lead} />
      </div>
    </>
  );
}
