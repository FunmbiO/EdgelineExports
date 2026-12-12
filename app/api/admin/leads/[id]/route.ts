import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { STATUS_VALUES } from "@/lib/inquiries/categories";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const updateLeadSchema = z
  .object({
    status: z.enum(STATUS_VALUES).optional(),
    notes: z.string().max(10000).optional(),
    archived: z.boolean().optional(),
  })
  .refine((v) => v.status !== undefined || v.notes !== undefined || v.archived !== undefined, "Nothing to update");

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!UUID.test(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });

  const parsed = updateLeadSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { archived, ...rest } = parsed.data;
  const patch: Record<string, unknown> = { ...rest };
  if (archived !== undefined) patch.archived_at = archived ? new Date().toISOString() : null;

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.from("leads").update(patch).eq("id", params.id).select().single();
    if (error || !data) throw error ?? new Error("Lead update returned no row");
    return NextResponse.json({ ok: true, lead: data });
  } catch (err) {
    console.error("Lead update failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
