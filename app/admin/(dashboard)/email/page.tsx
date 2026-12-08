import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import EmailComposer from "@/components/admin/EmailComposer";
import { Badge, PageHeader, Section } from "@/components/admin/ui/ui";
import { formatRelativeTime } from "@/lib/format";
import type { SentEmail } from "@/types/sent-email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Email" };

interface SentEmailRow {
  id: string;
  recipient_email: string;
  subject: string;
  message: string;
  status: "sent" | "failed";
  error: string | null;
  created_at: string;
}

async function getRecentSentEmails(): Promise<SentEmail[] | null> {
  try {
    const { data, error } = await createAdminClient()
      .from("sent_emails")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw error;
    return ((data as SentEmailRow[] | null) ?? []).map((row) => ({
      id: row.id,
      recipientEmail: row.recipient_email,
      subject: row.subject,
      message: row.message,
      status: row.status,
      error: row.error,
      createdAt: row.created_at,
    }));
  } catch (err) {
    console.error("Failed to load sent email history:", err);
    return null;
  }
}

export default async function AdminEmailPage({ searchParams }: { searchParams: { to?: string; name?: string } }) {
  const sentEmails = await getRecentSentEmails();
  const replyTo = process.env.EDGELINE_REPLY_TO_EMAIL ?? "edgelineexports@gmail.com";

  return (
    <>
      <PageHeader title="Email" description={`Send a branded email to a client. Replies go to ${replyTo}.`} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <EmailComposer initialTo={searchParams.to ?? ""} initialName={searchParams.name ?? ""} />
        <Section title="Recently sent">
          {sentEmails === null ? (
            <p className="font-body text-sm text-white/55">Couldn&apos;t load the history right now.</p>
          ) : sentEmails.length === 0 ? (
            <p className="font-body text-sm text-white/55">Nothing sent yet.</p>
          ) : (
            <ul className="-my-3 divide-y divide-white/[0.06]">
              {sentEmails.map((email) => (
                <li key={email.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 truncate font-body text-sm font-medium text-white">{email.subject}</p>
                    {email.status === "failed" && <Badge tone="danger">Failed</Badge>}
                  </div>
                  <p className="mt-0.5 truncate font-body text-[13px] text-white/55">{email.recipientEmail}</p>
                  <p className="mt-0.5 font-body text-xs text-white/55">
                    {formatRelativeTime(email.createdAt)}
                    {email.status === "failed" && email.error ? ` · ${email.error}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
