import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLeadById, getLatestSubmissionForLead } from "@/lib/leads";
import { getDisplayableSubmissionFields } from "@/lib/lead-fields";
import { HIGH_INTENT_CATEGORIES, categoryLabel } from "@/lib/inquiries/categories";
import { getLeadPhotos, type InquiryPhoto } from "@/lib/inquiries/photos";
import { provinceName } from "@/lib/provinces";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatRelativeTime } from "@/lib/format";
import LeadDetailPanel from "@/components/admin/leads/LeadDetailPanel";
import { Badge, LinkButton, Notice, PageHeader, Section, buttonClass, focusRing } from "@/components/admin/ui/ui";
import { ExternalIcon, MailIcon, PhoneIcon } from "@/components/admin/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Inquiry" };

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

  let photos: InquiryPhoto[] = [];
  let photosFailed = false;
  try {
    photos = await getLeadPhotos(createAdminClient(), lead.id);
  } catch (err) {
    console.error("Lead photos failed:", err instanceof Error ? err.message : err);
    photosFailed = true;
  }

  const telHref = lead.phone ? `tel:${lead.phone.replace(/[^\d+]/g, "")}` : null;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/leads", label: "Inquiries" }}
        title={lead.name}
        meta={
          <>
            <Badge tone={HIGH_INTENT_CATEGORIES.has(lead.source) ? "brand" : "neutral"}>{categoryLabel(lead.source)}</Badge>
            {lead.archivedAt && <Badge>Archived</Badge>}
          </>
        }
        description={
          <>
            Received {formatRelativeTime(lead.createdAt)}
            {lead.reference && (
              <>
                {" · "}
                <span className="font-mono text-white/75">{lead.reference}</span>
              </>
            )}
          </>
        }
        actions={
          <>
            {telHref && (
              <a href={telHref} className={buttonClass("secondary")}>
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
              {lead.phone && telHref && (
                <div>
                  <dt className="font-body text-[13px] text-white/50">Phone</dt>
                  <dd className="mt-0.5 font-body text-sm">
                    <a href={telHref} className="text-white underline decoration-white/25 underline-offset-2 hover:decoration-white">
                      {lead.phone}
                    </a>
                  </dd>
                </div>
              )}
              {lead.province && (
                <div>
                  <dt className="font-body text-[13px] text-white/50">Province</dt>
                  <dd className="mt-0.5 font-body text-sm text-white">{provinceName(lead.province)}</dd>
                </div>
              )}
            </dl>
          </Section>

          <Section
            title="What they sent"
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
              <p className="font-body text-sm text-white/55">No form details on file for this inquiry.</p>
            )}
          </Section>

          {(photos.length > 0 || photosFailed) && (
            <Section title="Photos" description="Private. These links expire after an hour; reload the page for fresh ones.">
              {photosFailed ? (
                <Notice tone="danger" title="Couldn't load photos">
                  Refresh the page to try again.
                </Notice>
              ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {photos.map((photo, index) => (
                    <li key={photo.id}>
                      {photo.url ? (
                        <a
                          href={photo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`group block overflow-hidden rounded-lg border border-white/10 ${focusRing}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable */}
                          <img
                            src={photo.url}
                            alt={`Photo ${index + 1} from ${lead.name}`}
                            loading="lazy"
                            className="aspect-[4/3] w-full object-cover transition-transform group-hover:scale-[1.02]"
                          />
                        </a>
                      ) : (
                        <div className="flex aspect-[4/3] items-center justify-center rounded-lg border border-white/10 font-body text-xs text-white/50">
                          Unavailable
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}
        </div>

        <LeadDetailPanel lead={lead} />
      </div>
    </>
  );
}
