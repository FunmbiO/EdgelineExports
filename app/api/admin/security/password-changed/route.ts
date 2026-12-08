import { NextResponse, type NextRequest } from "next/server";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { requestContext } from "@/lib/auth/request-context";
import { allow } from "@/lib/auth/throttle";
import { sendEmail } from "@/lib/email/resend";
import { passwordChangedEmail } from "@/lib/email/templates";

export const dynamic = "force-dynamic";

/** Confirmation email after the signed-in user sets a new password. */
export async function POST(request: NextRequest) {
  const user = await requireAdminUser();
  if (!user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!allow(`changed:${user.id}`, 3, 10 * 60 * 1000)) return NextResponse.json({ ok: true });

  const result = await sendEmail(passwordChangedEmail({ to: user.email, context: requestContext(request.headers) }));
  if (!result.ok) console.error("Password changed email failed:", result.error);
  return NextResponse.json({ ok: true });
}
