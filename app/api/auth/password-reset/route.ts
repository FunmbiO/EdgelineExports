import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAllowedAdminEmail } from "@/lib/auth/admin-access";
import { requestContext } from "@/lib/auth/request-context";
import { allow } from "@/lib/auth/throttle";
import { sendEmail } from "@/lib/email/resend";
import { passwordResetEmail } from "@/lib/email/templates";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

const schema = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

// The response is identical whether or not the account exists, so this
// can't be used to find out which emails have dashboard access.
const GENERIC = { ok: true };

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const { email } = parsed.data;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  // Throttle per address and per IP so the form can't flood an inbox.
  if (!allow(`ip:${ip}`, 10, 60 * 60 * 1000) || !allow(`email:${email}`, 3, 15 * 60 * 1000)) {
    return NextResponse.json(GENERIC);
  }
  if (!isAllowedAdminEmail(email)) return NextResponse.json(GENERIC);

  try {
    const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "recovery", email });
    // No such account: say nothing different.
    if (error || !data.properties?.hashed_token) return NextResponse.json(GENERIC);

    // The link opens a page; the one-time token is only spent when the new
    // password is submitted, so email scanners that pre-open links can't use it up.
    const resetUrl = absoluteUrl(`/admin/reset-password?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=recovery`);
    const result = await sendEmail(passwordResetEmail({ to: email, resetUrl, context: requestContext(request.headers) }));
    if (!result.ok) console.error("Password reset email failed:", result.error);
  } catch (err) {
    console.error("Password reset request failed:", err);
  }
  return NextResponse.json(GENERIC);
}
