import "server-only";
import { Resend } from "resend";
import { BUSINESS_INBOX } from "@/lib/email/inbox";
import { EMAIL_LOGO } from "@/lib/email/logo";
import { SITE_NAME } from "@/lib/site";

let client: Resend | null = null;

function getClient(): Resend | null {
  if (!process.env.RESEND_API_KEY) return null;
  if (!client) client = new Resend(process.env.RESEND_API_KEY);
  return client;
}

/** Show the brand name in inboxes ("Edgeline Exports <leads@…>") unless the variable already names a sender. */
function fromAddress(): string {
  const raw = process.env.RESEND_FROM_EMAIL?.trim() || "leads@edgelineexports.com";
  return raw.includes("<") ? raw : `${SITE_NAME} <${raw}>`;
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const resend = getClient();

  if (!resend) {
    const warning = `RESEND_API_KEY not set — skipping email "${params.subject}" to ${params.to}`;
    console.warn(warning);
    return { ok: false, error: warning };
  }

  try {
    const { error } = await resend.emails.send({
      from: fromAddress(),
      to: params.to,
      subject: params.subject,
      html: params.html,
      ...(params.text ? { text: params.text } : {}),
      // Replies reach the business inbox (or, on team notifications, the customer), never the sending address.
      replyTo: params.replyTo ?? BUSINESS_INBOX,
      // The header logo travels inside the email (cid:), so it shows even when
      // the mail app blocks remote images.
      ...(params.html.includes(`cid:${EMAIL_LOGO.contentId}`)
        ? {
            attachments: [
              {
                filename: EMAIL_LOGO.filename,
                content: Buffer.from(EMAIL_LOGO.base64, "base64"),
                contentType: "image/png",
                contentId: EMAIL_LOGO.contentId,
              },
            ],
          }
        : {}),
    });
    if (error) throw error;
    return { ok: true };
  } catch (err) {
    console.error("Failed to send email:", err);
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send email" };
  }
}
