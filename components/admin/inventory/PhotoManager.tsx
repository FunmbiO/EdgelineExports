"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { prepareImageForUpload } from "@/lib/images/prepare-upload";
import Menu from "@/components/admin/ui/Menu";
import { Button, focusRing } from "@/components/admin/ui/ui";
import { useToast } from "@/components/admin/ui/feedback";
import { ChevronLeftIcon, ChevronRightIcon, ImageIcon, MoreIcon, StarIcon, TrashIcon, UploadIcon } from "@/components/admin/ui/icons";
import type { VehicleImage } from "@/types/vehicle";

const BUCKET = "vehicle-images";
const MAX_PHOTOS = 40;

/**
 * Photo grid for a listing. The first photo is the cover. Uploads are
 * resized in the browser, then stored one by one so a failure part-way
 * keeps everything that already uploaded.
 */
export default function PhotoManager({
  images,
  onChange,
  altBase,
  onBusyChange,
}: {
  images: VehicleImage[];
  onChange: (next: VehicleImage[] | ((prev: VehicleImage[]) => VehicleImage[])) => void;
  altBase: string;
  onBusyChange?: (busy: boolean) => void;
}) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [dropActive, setDropActive] = useState(false);

  const move = (from: number, to: number) =>
    onChange((prev) => {
      if (to < 0 || to >= prev.length || from === to) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });

  const upload = async (fileList: FileList | File[] | null) => {
    const files = Array.from(fileList ?? []).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (files.length === 0) {
      toast({ tone: "error", title: "Only image files can be uploaded." });
      return;
    }
    const room = MAX_PHOTOS - images.length;
    if (room <= 0) {
      toast({ tone: "error", title: `A listing can have up to ${MAX_PHOTOS} photos.` });
      return;
    }
    const batch = files.slice(0, room);
    const supabase = createClient();
    setUploading({ done: 0, total: batch.length });
    onBusyChange?.(true);
    let failed = 0;
    let lastError = "";

    for (let i = 0; i < batch.length; i++) {
      try {
        const prepared = await prepareImageForUpload(batch[i]);
        const path = `${crypto.randomUUID()}-${prepared.fileName}`;
        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(path, prepared.blob, { cacheControl: "31536000", upsert: false, contentType: prepared.contentType });
        if (error) throw error;
        const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
        onChange((prev) => [...prev, { url: data.publicUrl, alt: altBase || undefined }]);
      } catch (err) {
        failed += 1;
        lastError = err instanceof Error ? err.message : "Upload failed.";
      }
      setUploading({ done: i + 1, total: batch.length });
    }

    setUploading(null);
    onBusyChange?.(false);
    const uploaded = batch.length - failed;
    if (failed > 0) {
      toast({
        tone: "error",
        title: `${failed} of ${batch.length} photo${batch.length === 1 ? "" : "s"} didn't upload`,
        description: `${uploaded > 0 ? `${uploaded} uploaded fine. ` : ""}${lastError} Try those again.`,
      });
    } else {
      toast({ tone: "success", title: `${uploaded} photo${uploaded === 1 ? "" : "s"} added`, description: "Save to publish them on the listing." });
    }
    if (files.length > batch.length) {
      toast({ tone: "info", title: `Only ${batch.length} added — listings hold up to ${MAX_PHOTOS} photos.` });
    }
  };

  const openPicker = () => inputRef.current?.click();

  return (
    <div
      onDragOver={(e) => {
        if (dragIndex !== null || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDropActive(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropActive(false);
      }}
      onDrop={(e) => {
        if (dragIndex !== null || e.dataTransfer.files.length === 0) return;
        e.preventDefault();
        setDropActive(false);
        void upload(e.dataTransfer.files);
      }}
      className={`rounded-lg transition-colors ${dropActive ? "bg-white/[0.04] outline outline-2 outline-dashed outline-white/30" : ""}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void upload(e.target.files);
          e.target.value = "";
        }}
      />

      {images.length === 0 && !uploading ? (
        <button
          type="button"
          onClick={openPicker}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 px-6 py-12 text-center transition-colors hover:border-white/30 hover:bg-white/[0.02] ${focusRing}`}
        >
          <UploadIcon className="h-6 w-6 text-white/45" />
          <span className="font-body text-sm font-medium text-white">Add photos</span>
          <span className="font-body text-[13px] text-white/50">Drop images here or tap to choose. The first photo becomes the cover.</span>
        </button>
      ) : (
        <ul className="grid grid-cols-2 gap-3 xs:grid-cols-3 lg:grid-cols-4" aria-label="Listing photos">
          {images.map((img, index) => (
            <li
              key={img.url}
              draggable
              onDragStart={(e) => {
                setDragIndex(index);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(index));
              }}
              onDragOver={(e) => {
                if (dragIndex === null) return;
                e.preventDefault();
                setOverIndex(index);
              }}
              onDrop={(e) => {
                if (dragIndex === null) return;
                e.preventDefault();
                move(dragIndex, index);
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              className={`group relative aspect-[4/3] overflow-hidden rounded-lg bg-white/[0.04] ring-1 transition ${
                index === 0 ? "ring-2 ring-edgeline-red/80" : "ring-white/10"
              } ${dragIndex === index ? "opacity-40" : ""} ${overIndex === index && dragIndex !== index ? "ring-2 ring-white/60" : ""}`}
            >
              <Image
                src={img.url}
                alt={img.alt ?? `Photo ${index + 1}`}
                fill
                sizes="(min-width: 1024px) 200px, (min-width: 375px) 33vw, 50vw"
                className="pointer-events-none object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-1.5">
                {index === 0 ? (
                  <span className="rounded bg-edgeline-red px-1.5 py-0.5 font-body text-[11px] font-semibold text-white shadow">Cover</span>
                ) : (
                  <span className="rounded bg-black/60 px-1.5 py-0.5 font-body text-[11px] font-medium tabular-nums text-white/85">{index + 1}</span>
                )}
              </div>
              <div className="absolute bottom-1.5 right-1.5">
                <Menu
                  label={`Photo ${index + 1} options`}
                  trigger={<MoreIcon className="h-4 w-4" />}
                  triggerClassName="flex h-9 w-9 items-center justify-center rounded-md bg-black/65 text-white backdrop-blur hover:bg-black/80"
                  items={[
                    { label: "Make cover photo", icon: <StarIcon />, disabled: index === 0, onSelect: () => move(index, 0) },
                    { label: "Move earlier", icon: <ChevronLeftIcon />, disabled: index === 0, onSelect: () => move(index, index - 1) },
                    { label: "Move later", icon: <ChevronRightIcon />, disabled: index === images.length - 1, onSelect: () => move(index, index + 1) },
                    {
                      label: "Remove photo",
                      icon: <TrashIcon />,
                      tone: "danger",
                      separated: true,
                      onSelect: () => onChange((prev) => prev.filter((p) => p.url !== img.url)),
                    },
                  ]}
                />
              </div>
            </li>
          ))}

          {uploading &&
            Array.from({ length: uploading.total - uploading.done }, (_, i) => (
              <li key={`pending-${i}`} className="flex aspect-[4/3] items-center justify-center rounded-lg bg-white/[0.04] ring-1 ring-white/10">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/25 border-t-white/80" aria-hidden="true" />
              </li>
            ))}

          {images.length < MAX_PHOTOS && !uploading && (
            <li>
              <button
                type="button"
                onClick={openPicker}
                className={`flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/15 font-body text-[13px] text-white/60 transition-colors hover:border-white/30 hover:text-white ${focusRing}`}
              >
                <UploadIcon className="h-5 w-5" />
                Add photos
              </button>
            </li>
          )}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-body text-[13px] text-white/50" aria-live="polite">
        {uploading ? (
          <span className="inline-flex items-center gap-2 text-white/75">
            <ImageIcon className="h-4 w-4" /> Optimising and uploading {Math.min(uploading.done + 1, uploading.total)} of {uploading.total}…
          </span>
        ) : (
          <span>
            {images.length > 0
              ? `${images.length} photo${images.length === 1 ? "" : "s"} · drag to reorder, or use each photo's menu`
              : "Photos are resized automatically before upload."}
          </span>
        )}
        {images.length > 0 && !uploading && (
          <Button size="sm" variant="ghost" onClick={openPicker}>
            <UploadIcon className="h-4 w-4" /> Upload more
          </Button>
        )}
      </div>
    </div>
  );
}
