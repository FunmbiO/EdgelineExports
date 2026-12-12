import "server-only";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  INQUIRY_PHOTO_BUCKET,
  MAX_INQUIRY_PHOTOS,
  MAX_INQUIRY_PHOTO_BYTES,
  PHOTO_EXTENSIONS,
  isAcceptedPhotoType,
  sniffImageType,
} from "@/lib/inquiries/photo-limits";

// Customer photos go straight from the browser to the private bucket through
// one-time signed upload URLs (Vercel functions cap request bodies at 4.5 MB,
// too small for several phone photos). They land in pending/<uploadId>/ and
// only move under leads/<leadId>/ once the inquiry is saved and each file's
// bytes check out. Nothing in the bucket is public.

const PENDING = "pending";
const STALE_AFTER_MS = 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class PhotoUploadError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

function bucket(supabase: SupabaseClient) {
  return supabase.storage.from(INQUIRY_PHOTO_BUCKET);
}

export function isUploadId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** One signed upload URL for one photo. Starts a new upload folder when uploadId is absent. */
export async function createPhotoUpload(
  supabase: SupabaseClient,
  { uploadId, type, size }: { uploadId?: string; type: string; size: number },
): Promise<{ uploadId: string; path: string; signedUrl: string; token: string }> {
  if (!isAcceptedPhotoType(type)) throw new PhotoUploadError("Use a JPEG, PNG, WebP or HEIC photo.");
  if (!Number.isFinite(size) || size <= 0) throw new PhotoUploadError("That file is empty.");
  if (size > MAX_INQUIRY_PHOTO_BYTES) throw new PhotoUploadError("Each photo must be under 10 MB.");

  let id = uploadId;
  if (id) {
    if (!isUploadId(id)) throw new PhotoUploadError("Invalid upload.");
    const { data, error } = await bucket(supabase).list(`${PENDING}/${id}`, { limit: MAX_INQUIRY_PHOTOS + 1 });
    if (error) throw error;
    if ((data ?? []).length >= MAX_INQUIRY_PHOTOS) {
      throw new PhotoUploadError(`You can add up to ${MAX_INQUIRY_PHOTOS} photos.`);
    }
  } else {
    id = crypto.randomUUID();
  }

  const path = `${PENDING}/${id}/${crypto.randomBytes(6).toString("hex")}.${PHOTO_EXTENSIONS[type]}`;
  const { data, error } = await bucket(supabase).createSignedUploadUrl(path);
  if (error || !data) throw error ?? new Error("No signed upload URL returned");
  return { uploadId: id, path: data.path, signedUrl: data.signedUrl, token: data.token };
}

/** The browser removed a photo before sending the form. */
export async function removePendingPhoto(supabase: SupabaseClient, uploadId: string, path: string): Promise<void> {
  if (!isUploadId(uploadId) || !path.startsWith(`${PENDING}/${uploadId}/`) || path.includes("..")) {
    throw new PhotoUploadError("Invalid photo.");
  }
  const { error } = await bucket(supabase).remove([path]);
  if (error) throw error;
}

/**
 * Moves an upload folder's photos to the lead once the inquiry is saved.
 * Each file is downloaded and checked by its first bytes; anything that isn't
 * a real image, is too big, or is past the limit is deleted instead.
 * Returns how many photos were attached.
 */
export async function attachPhotosToLead(supabase: SupabaseClient, uploadId: string, leadId: string): Promise<number> {
  const storage = bucket(supabase);
  const folder = `${PENDING}/${uploadId}`;
  const { data: listed, error } = await storage.list(folder, { limit: 100, sortBy: { column: "created_at", order: "asc" } });
  if (error) throw error;

  const files = (listed ?? []).filter((f) => f.id);
  const rejected: string[] = [];
  const rows: { lead_id: string; storage_path: string; content_type: string; size_bytes: number }[] = [];

  for (const file of files) {
    const source = `${folder}/${file.name}`;
    if (rows.length >= MAX_INQUIRY_PHOTOS) {
      rejected.push(source);
      continue;
    }
    const { data: blob, error: downloadError } = await storage.download(source);
    if (downloadError || !blob) {
      rejected.push(source);
      continue;
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const type = sniffImageType(bytes.subarray(0, 16));
    if (!type || bytes.length === 0 || bytes.length > MAX_INQUIRY_PHOTO_BYTES) {
      rejected.push(source);
      continue;
    }
    const destination = `leads/${leadId}/${file.name}`;
    const { error: moveError } = await storage.move(source, destination);
    if (moveError) {
      rejected.push(source);
      continue;
    }
    rows.push({ lead_id: leadId, storage_path: destination, content_type: type, size_bytes: bytes.length });
  }

  if (rejected.length) await storage.remove(rejected);
  if (rows.length) {
    const { error: insertError } = await supabase.from("inquiry_photos").insert(rows);
    if (insertError) throw insertError;
  }
  return rows.length;
}

/** Deletes upload folders nobody submitted. Runs opportunistically; bounded so it stays quick. */
export async function cleanupStalePendingUploads(
  supabase: SupabaseClient,
  { olderThanMs = STALE_AFTER_MS, maxFolders = 25, now = Date.now() } = {},
): Promise<number> {
  const storage = bucket(supabase);
  const { data: folders, error } = await storage.list(PENDING, { limit: maxFolders });
  if (error) throw error;

  const stale: string[] = [];
  for (const folder of folders ?? []) {
    if (folder.id) {
      // A stray file directly under pending/.
      if (folder.created_at && now - new Date(folder.created_at).getTime() > olderThanMs) stale.push(`${PENDING}/${folder.name}`);
      continue;
    }
    const { data: entries } = await storage.list(`${PENDING}/${folder.name}`, { limit: 100 });
    const items = (entries ?? []).filter((f) => f.id);
    const newest = Math.max(0, ...items.map((f) => new Date(f.created_at ?? 0).getTime()));
    if (items.length && now - newest > olderThanMs) stale.push(...items.map((f) => `${PENDING}/${folder.name}/${f.name}`));
  }
  if (stale.length) {
    const { error: removeError } = await storage.remove(stale);
    if (removeError) throw removeError;
  }
  return stale.length;
}

export interface InquiryPhoto {
  id: string;
  url: string | null;
  contentType: string;
  sizeBytes: number;
}

/** Short-lived links for the admin. The bucket itself stays private. */
export async function getLeadPhotos(supabase: SupabaseClient, leadId: string, expiresIn = 60 * 60): Promise<InquiryPhoto[]> {
  const { data, error } = await supabase
    .from("inquiry_photos")
    .select("id, storage_path, content_type, size_bytes")
    .eq("lead_id", leadId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  const rows = (data ?? []) as { id: string; storage_path: string; content_type: string; size_bytes: number }[];
  if (!rows.length) return [];

  const { data: signed } = await bucket(supabase).createSignedUrls(
    rows.map((r) => r.storage_path),
    expiresIn,
  );
  return rows.map((row, i) => ({
    id: row.id,
    url: signed?.[i]?.signedUrl ?? null,
    contentType: row.content_type,
    sizeBytes: row.size_bytes,
  }));
}
