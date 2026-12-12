import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { removeUnusedPhotos } from "@/lib/storage-cleanup";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const result = await removeUnusedPhotos(createAdminClient());
    return NextResponse.json(result);
  } catch (err) {
    console.error("Storage cleanup failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Cleanup failed. Please try again." }, { status: 500 });
  }
}
