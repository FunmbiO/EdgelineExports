import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAllowedAdminEmail } from "@/lib/auth/admin-access";
import { requestContext } from "@/lib/auth/request-context";
import { sessionClaims } from "@/lib/auth/session-claims";
import { sendEmail } from "@/lib/email/resend";
import { signInAlertEmail } from "@/lib/email/templates";

export const dynamic = "force-dynamic";

/**
 * Called by the middleware the first time a new session opens the
 * dashboard. Each session is alerted once: its id is recorded on the
 * account (app_metadata), which holds across server instances.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email || !isAllowedAdminEmail(user.email)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const {
    data: { session },
  } = await supabase.auth.getSession();
  const { sessionId } = sessionClaims(session?.access_token);
  if (!sessionId) return NextResponse.json({ ok: true, skipped: "no session id" });

  try {
    const admin = createAdminClient();
    const { data } = await admin.auth.admin.getUserById(user.id);
    const appMetadata = data.user?.app_metadata ?? {};
    if (appMetadata.last_sign_in_alert_session === sessionId) return NextResponse.json({ ok: true, skipped: "already alerted" });
    await admin.auth.admin.updateUserById(user.id, { app_metadata: { ...appMetadata, last_sign_in_alert_session: sessionId } });

    const result = await sendEmail(signInAlertEmail({ to: user.email, context: requestContext(request.headers) }));
    if (!result.ok) console.error("Sign-in alert email failed:", result.error);
  } catch (err) {
    console.error("Sign-in alert failed:", err);
  }
  return NextResponse.json({ ok: true });
}
