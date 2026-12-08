import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminTopBar from "@/components/admin/AdminTopBar";
import AdminMobileNav from "@/components/admin/AdminMobileNav";

// Every admin page depends on the signed-in user, so never try to prerender
// them at build time. (Without this, the build's static pass reaches the
// cookie read below, and the catch logs Next's dynamic-rendering signal as an
// error on every deploy.)
export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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

  return (
    <div className="flex min-h-screen bg-edgeline-black">
      <AdminSidebar />
      <div className="min-w-0 flex-1">
        <AdminTopBar email={userEmail} />
        <AdminMobileNav />
        <main className="p-4 sm:p-6 md:p-10">{children}</main>
      </div>
    </div>
  );
}
