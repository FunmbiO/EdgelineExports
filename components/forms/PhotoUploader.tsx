"use client";

import { useEffect, useId, useRef, useState } from "react";
import { prepareImageForUpload } from "@/lib/images/prepare-upload";
import {
  ACCEPTED_PHOTO_TYPES,
  MAX_INQUIRY_PHOTOS,
  MAX_INQUIRY_PHOTO_BYTES,
  isAcceptedPhotoType,
} from "@/lib/inquiries/photo-limits";
import type { Dictionary } from "@/lib/i18n/dictionary";

// Optional vehicle photos for the sell and dealer forms. Each photo is
// resized in the browser, then uploaded straight to private storage through
// a one-time URL, so the form itself stays small. The parent receives the
// upload folder id to send with the form.

type Status = "preparing" | "uploading" | "done" | "error";

interface Photo {
  key: string;
  file: File;
  preview: string;
  status: Status;
  progress: number;
  path?: string;
}

export interface PhotoState {
  uploadId: string | null;
  busy: boolean;
  failed: number;
  count: number;
}

const HEIC_EXT = /\.(heic|heif)$/i;

function declaredType(file: File): string {
  if (file.type) return file.type;
  return HEIC_EXT.test(file.name) ? "image/heic" : "";
}

function putWithProgress(url: string, blob: Blob, fileName: string, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("x-upsert", "false");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (key) xhr.setRequestHeader("apikey", key);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Network error"));
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", blob, fileName);
    xhr.send(body);
  });
}

export default function PhotoUploader({
  labels,
  onChange,
}: {
  labels: Dictionary["photos"];
  onChange: (state: PhotoState) => void;
}) {
  const inputId = useId();
  const hintId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const uploadId = useRef<string | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const photosRef = useRef<Photo[]>([]);
  photosRef.current = photos;

  const fill = (text: string, values: Record<string, string | number>) =>
    Object.entries(values).reduce((s, [k, v]) => s.replace(`{${k}}`, String(v)), text);

  useEffect(() => {
    onChange({
      uploadId: uploadId.current,
      busy: photos.some((p) => p.status === "preparing" || p.status === "uploading"),
      failed: photos.filter((p) => p.status === "error").length,
      count: photos.filter((p) => p.status === "done").length,
    });
  }, [photos, onChange]);

  // Free preview memory when the form goes away.
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  const update = (key: string, patch: Partial<Photo>) =>
    setPhotos((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  const upload = async (photo: Photo) => {
    update(photo.key, { status: "preparing", progress: 0 });
    try {
      const prepared = await prepareImageForUpload(photo.file);
      const type = prepared.contentType === "application/octet-stream" ? declaredType(photo.file) : prepared.contentType;
      if (prepared.blob.size > MAX_INQUIRY_PHOTO_BYTES) throw new Error("too large");

      const res = await fetch("/api/inquiry-uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uploadId: uploadId.current ?? undefined, type, size: prepared.blob.size }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof json.error === "string" ? json.error : "upload");
      uploadId.current = json.uploadId;

      update(photo.key, { status: "uploading" });
      await putWithProgress(json.signedUrl, prepared.blob, prepared.fileName, (progress) => update(photo.key, { progress }));
      update(photo.key, { status: "done", progress: 100, path: json.path });
    } catch {
      update(photo.key, { status: "error" });
    }
  };

  // One at a time: the first upload creates the folder the others join.
  const enqueue = (photo: Photo) => {
    queue.current = queue.current.then(() => upload(photo));
  };

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    setNotice(null);
    const room = MAX_INQUIRY_PHOTOS - photosRef.current.length;
    const accepted: Photo[] = [];
    for (const file of Array.from(list)) {
      if (!isAcceptedPhotoType(declaredType(file))) {
        setNotice(fill(labels.wrongType, { name: file.name }));
        continue;
      }
      if (file.size > 40 * 1024 * 1024) {
        // Far too big even before resizing (a raw camera file can be large; 40 MB is generous).
        setNotice(fill(labels.tooLarge, { name: file.name }));
        continue;
      }
      if (accepted.length >= room) {
        setNotice(fill(labels.limitReached, { max: MAX_INQUIRY_PHOTOS }));
        break;
      }
      accepted.push({
        key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        preview: URL.createObjectURL(file),
        status: "preparing",
        progress: 0,
      });
    }
    if (!accepted.length) return;
    setPhotos((prev) => [...prev, ...accepted]);
    accepted.forEach(enqueue);
  };

  const remove = (photo: Photo) => {
    setPhotos((prev) => prev.filter((p) => p.key !== photo.key));
    URL.revokeObjectURL(photo.preview);
    setNotice(null);
    if (photo.path && uploadId.current) {
      // Best effort; anything left behind is cleared with the unsent uploads.
      fetch("/api/inquiry-uploads", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uploadId: uploadId.current, path: photo.path }),
      }).catch(() => {});
    }
  };

  const full = photos.length >= MAX_INQUIRY_PHOTOS;

  return (
    <div>
      <p id={hintId} className="max-w-[60ch] text-sm text-ink-muted">
        {fill(labels.hint, { max: MAX_INQUIRY_PHOTOS })}
      </p>

      {photos.length > 0 && (
        <ul className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4" aria-live="polite">
          {photos.map((photo, index) => (
            <li key={photo.key} className="relative">
              <div className="relative aspect-square overflow-hidden bg-paper">
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                <img
                  src={photo.preview}
                  alt=""
                  className={`h-full w-full object-cover transition-opacity ${photo.status === "done" ? "" : "opacity-60"}`}
                />
                {(photo.status === "preparing" || photo.status === "uploading") && (
                  <div className="absolute inset-x-0 bottom-0 h-1 bg-ink/20">
                    <div className="h-full bg-edgeline-red transition-[width]" style={{ width: `${Math.max(photo.progress, 6)}%` }} />
                  </div>
                )}
                {photo.status === "error" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-surface/85 p-1 text-center">
                    <span className="text-[11px] font-semibold text-edgeline-red">{labels.failed}</span>
                    <button
                      type="button"
                      onClick={() => enqueue(photo)}
                      className="min-h-[32px] px-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink underline underline-offset-2"
                    >
                      {labels.retry}
                    </button>
                  </div>
                )}
              </div>
              <span className="sr-only">
                {photo.status === "done" ? labels.uploaded : photo.status === "error" ? labels.failed : `${labels.uploading} ${photo.progress}%`}
              </span>
              <button
                type="button"
                onClick={() => remove(photo)}
                aria-label={fill(labels.remove, { n: index + 1 })}
                className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-sm hover:border-ink"
              >
                <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={[...ACCEPTED_PHOTO_TYPES, ".heic", ".heif"].join(",")}
          multiple
          className="peer sr-only"
          aria-describedby={hintId}
          disabled={full}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <label
          htmlFor={inputId}
          className={`btn min-h-[48px] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink ${full ? "pointer-events-none opacity-40" : "cursor-pointer"}`}
          aria-disabled={full}
        >
          {photos.length ? labels.addMore : labels.add}
        </label>
        {photos.length > 0 && (
          <span className="text-sm tabular-nums text-ink-muted">
            {fill(labels.count, { count: photos.length, max: MAX_INQUIRY_PHOTOS })}
          </span>
        )}
      </div>
      {notice && (
        <p role="status" className="mt-2 text-sm text-edgeline-red">
          {notice}
        </p>
      )}
    </div>
  );
}
