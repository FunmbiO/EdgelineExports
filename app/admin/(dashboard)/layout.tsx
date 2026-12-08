import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminShell from "@/components/admin/AdminShell";
import { getNewLeadCount } from "@/lib/leads";

// Every admin page depends on the signed-in user, so never try to prerender
// them at build time. (Without this, the build's static pass reaches the
// cookie read below, and the catch logs Next's dynamic-rendering signal as an
// error on every deploy.)
export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  let userEmail: string | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userEmail = user?.email ?? null;
  } catch (err) {
    console.error("Admin layout session check failed:", err);
  }

  if (!userEmail) redirect("/admin/login");

  const newLeads = await getNewLeadCount();

  return (
    <AdminShell email={userEmail} newLeads={newLeads}>
      {children}
    </AdminShell>
  );
}
