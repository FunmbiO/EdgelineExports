import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isAllowedAdminEmail } from "@/lib/auth/admin-access";

export async function requireAdminUser() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !isAllowedAdminEmail(user.email)) return null;
    return user;
  } catch (err) {
    console.error("requireAdminUser failed:", err);
    return null;
  }
}
