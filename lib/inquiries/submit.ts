import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { RATE_LIMIT_MESSAGE, checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email/resend";
import type { EmailMessage } from "@/lib/email/templates";
import { attachPhotosToLead, isUploadId } from "@/lib/inquiries/photos";
import type { LeadSource } from "@/types/lead";

// Every public form goes through here, so they all get the same checks in
// the same order: honeypot, validation, rate limit, save, photos, emails.
// The response says ok only once the inquiry is in the database; an email or
// photo problem after that is logged but doesn't turn a saved inquiry into
// an error the visitor would resubmit.

export const HONEYPOT_REFERENCE = "EDG-000000";

export interface EmailContext {
  reference: string;
  leadId: string;
  photoCount: number;
}

export interface PreparedInquiry {
  category: LeadSource;
  lead: { name: string; email: string; phone?: string | null; province?: string | null };
  payload: Record<string, unknown>;
  uploadId?: string | null;
  emails: (ctx: EmailContext) => EmailMessage[];
}

type Prepare<T> = (data: T, supabase: SupabaseClient) => Promise<PreparedInquiry | NextResponse> | PreparedInquiry | NextResponse;

export function referenceFromId(id: string): string {
  return `EDG-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export async function submitInquiry<S extends z.ZodType>(
  request: NextRequest,
  { schema, prepare, label }: { schema: S; prepare: Prepare<z.output<S>>; label: string },
): Promise<NextResponse> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  // Bots that fill the hidden field get a fake success so they don't learn to
  // avoid it; nothing is stored or emailed.
  if (typeof (body as { hpField?: unknown }).hpField === "string" && (body as { hpField: string }).hpField.length > 0) {
    return NextResponse.json({ ok: true, reference: HONEYPOT_REFERENCE });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const ip = getClientIp(request.headers);
  let supabase: SupabaseClient;
  try {
    supabase = createAdminClient();
  } catch (err) {
    console.error(`${label}: database client unavailable`, err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }

  if (!(await checkRateLimit(supabase, ip))) {
    return NextResponse.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
  }

  let leadId: string | null = null;
  try {
    const prepared = await prepare(parsed.data, supabase);
    if (prepared instanceof NextResponse) return prepared;

    const { data: lead, error: leadError } = await supabase
      .from("leads")
      .insert({
        name: prepared.lead.name,
        email: prepared.lead.email,
        phone: prepared.lead.phone || null,
        province: prepared.lead.province || null,
        source: prepared.category,
        status: "new",
      })
      .select("id")
      .single();
    if (leadError || !lead) throw leadError ?? new Error("Lead insert returned no row");
    leadId = lead.id as string;

    const { data: submission, error: submissionError } = await supabase
      .from("form_submissions")
      .insert({ type: prepared.category, payload: prepared.payload, lead_id: leadId, ip_address: ip })
      .select("id")
      .single();
    if (submissionError || !submission) throw submissionError ?? new Error("Submission insert returned no row");

    const reference = referenceFromId(submission.id as string);
    const { error: referenceError } = await supabase.from("leads").update({ reference }).eq("id", leadId);
    if (referenceError) console.error(`${label}: couldn't save reference`, referenceError.message);

    // Saved. From here on nothing turns this into a failure.
    const savedLeadId = leadId;
    leadId = null;

    let photoCount = 0;
    if (prepared.uploadId && isUploadId(prepared.uploadId)) {
      try {
        photoCount = await attachPhotosToLead(supabase, prepared.uploadId, savedLeadId);
      } catch (err) {
        console.error(`${label}: photos not attached`, err instanceof Error ? err.message : err);
      }
    }

    const results = await Promise.allSettled(
      prepared.emails({ reference, leadId: savedLeadId, photoCount }).map((message) => sendEmail(message)),
    );
    const failed = results.filter((r) => r.status === "rejected" || !r.value.ok).length;
    if (failed) console.error(`${label}: ${failed} email(s) not sent for ${reference}`);

    return NextResponse.json({ ok: true, reference, photoCount });
  } catch (err) {
    // Don't leave a lead with no submission behind it.
    if (leadId) await supabase.from("leads").delete().eq("id", leadId);
    console.error(`${label} failed:`, err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
