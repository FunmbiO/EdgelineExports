import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { vehicleInputSchema } from "@/lib/validations/vehicle";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateUniqueVehicleSlug, recordSlugRedirect } from "@/lib/slug";
import { identityChanged } from "@/lib/slug-utils";
import { deleteVehicleImages } from "@/lib/vehicle-storage";
import { VEHICLES_CACHE_TAG, type VehicleRow } from "@/lib/vehicles";

export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const user = await requireAdminUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!UUID_PATTERN.test(params.id)) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = vehicleInputSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const supabase = createAdminClient();
    const { data: current, error: currentError } = await supabase
      .from("vehicles")
      .select("*")
      .eq("id", params.id)
      .maybeSingle();

    if (currentError) throw currentError;
    if (!current) {
      return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
    }

    const existing = current as VehicleRow;
    const update: Record<string, unknown> = { ...parsed.data };
    if ("trim" in parsed.data) update.trim = parsed.data.trim || null;

    const currentIdentity = {
      year: existing.year,
      make: existing.make,
      model: existing.model,
      trim: existing.trim ?? null,
    };
    const nextIdentity = { ...currentIdentity, ...parsed.data, trim: "trim" in parsed.data ? parsed.data.trim || null : currentIdentity.trim };

    let newSlug: string | null = null;
    if (identityChanged(currentIdentity, parsed.data)) {
      newSlug = await generateUniqueVehicleSlug(supabase, nextIdentity, existing.id);
      if (newSlug !== existing.slug) update.slug = newSlug;
      else newSlug = null;
    }

    const { data, error } = await supabase
      .from("vehicles")
      .update(update)
      .eq("id", params.id)
      .select()
      .single();

    if (error || !data) throw error ?? new Error("Vehicle update returned no row");

    if (newSlug) {
      await recordSlugRedirect(supabase, {
        oldSlug: existing.slug,
        newSlug,
        vehicleId: existing.id,
      });
    }

    if (parsed.data.images) {
      const kept = new Set(parsed.data.images.map((img) => img.url));
      const removed = (existing.images ?? []).map((img) => img.url).filter((url) => !kept.has(url));
      await deleteVehicleImages(supabase, removed);
    }

    revalidateTag(VEHICLES_CACHE_TAG);
    return NextResponse.json({ ok: true, vehicle: data });
  } catch (err) {
    console.error("Vehicle update failed:", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  const user = await requireAdminUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!UUID_PATTERN.test(params.id)) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  try {
    const supabase = createAdminClient();
    const { data: existing } = await supabase
      .from("vehicles")
      .select("images")
      .eq("id", params.id)
      .maybeSingle();

    const { error } = await supabase.from("vehicles").delete().eq("id", params.id);
    if (error) throw error;

    const urls = ((existing?.images as { url: string }[] | null) ?? []).map((img) => img.url);
    await deleteVehicleImages(supabase, urls);

    revalidateTag(VEHICLES_CACHE_TAG);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Vehicle delete failed:", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
