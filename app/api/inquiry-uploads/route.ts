import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { RATE_LIMIT_MESSAGE, checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  PhotoUploadError,
  cleanupStalePendingUploads,
  createPhotoUpload,
  removePendingPhoto,
} from "@/lib/inquiries/photos";
import { allowUploadRequest } from "@/lib/inquiries/upload-throttle";

export const dynamic = "force-dynamic";

// Hands the browser a one-time URL to upload one photo straight into the
// private bucket. The photo is checked again, by its bytes, when the form is
// submitted (see attachPhotosToLead).

const createSchema = z.object({
  uploadId: z.uuid().optional(),
  type: z.string().max(40),
  size: z.number().int().positive(),
});

const removeSchema = z.object({
  uploadId: z.uuid(),
  path: z.string().max(200),
});

async function guard(request: NextRequest) {
  const ip = getClientIp(request.headers);
  if (!allowUploadRequest(ip)) return { error: NextResponse.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 }) };
  const supabase = createAdminClient();
  if (!(await checkRateLimit(supabase, ip))) return { error: NextResponse.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 }) };
  return { supabase };
}

function failure(err: unknown, action: string) {
  if (err instanceof PhotoUploadError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error(`Photo ${action} failed:`, err instanceof Error ? err.message : err);
  return NextResponse.json({ error: "The photo couldn't be uploaded. Please try again." }, { status: 500 });
}

export async function POST(request: NextRequest) {
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid photo." }, { status: 400 });

  try {
    const { supabase, error } = await guard(request);
    if (error) return error;

    // A new upload folder is a natural moment to clear out abandoned ones.
    if (!parsed.data.uploadId) {
      await cleanupStalePendingUploads(supabase).catch((err) =>
        console.error("Pending upload cleanup failed:", err instanceof Error ? err.message : err),
      );
    }

    const upload = await createPhotoUpload(supabase, parsed.data);
    return NextResponse.json(upload);
  } catch (err) {
    return failure(err, "upload");
  }
}

export async function DELETE(request: NextRequest) {
  const parsed = removeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid photo." }, { status: 400 });

  try {
    const { supabase, error } = await guard(request);
    if (error) return error;
    await removePendingPhoto(supabase, parsed.data.uploadId, parsed.data.path);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failure(err, "removal");
  }
}
