"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import AutofillPanel from "@/components/admin/ai/AutofillPanel";
import SparkleIcon from "@/components/admin/ai/SparkleIcon";
import { prepareImageForUpload } from "@/lib/images/prepare-upload";
import type { AutofillProposal, AutofillTarget, AutofillableValues } from "@/lib/ai/apply-autofill";
import { applyProposals } from "@/lib/ai/apply-autofill";
import { CONDITION_OPTIONS, SPEC_FIELDS, getVehicleTitle, type SpecKey } from "@/lib/vehicle-specs";
import type { Vehicle, VehicleImage, VehicleStatus } from "@/types/vehicle";

const STATUS_OPTIONS: { value: VehicleStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "available", label: "Available" },
  { value: "reserved", label: "Reserved" },
  { value: "sold", label: "Sold" },
];

const BADGE_OPTIONS = [
  { value: "", label: "None" },
  { value: "Featured", label: "Featured" },
  { value: "Rare", label: "Rare" },
];

const inputClass =
  "mt-2 w-full border border-edgeline-border bg-edgeline-black px-4 py-3 font-body text-edgeline-white placeholder:text-edgeline-white/30 focus:border-edgeline-red focus:outline-none";
const aiInputClass = "border-edgeline-red/60 bg-edgeline-red/[0.06]";
const labelClass = "block font-condensed text-xs uppercase tracking-wider text-edgeline-white/70";

const MANUFACTURER_SPECS = SPEC_FIELDS.filter((f) => !f.vehicleSpecific);

interface FormValues extends AutofillableValues {
  price: string;
  mileage: string;
  color: string;
  status: VehicleStatus;
  badge: string;
}

interface AiFieldMeta {
  verified: boolean;
  sources: { url: string; title: string }[];
}

function initialValues(vehicle?: Vehicle): FormValues {
  return {
    year: vehicle?.year?.toString() ?? "",
    make: vehicle?.make ?? "",
    model: vehicle?.model ?? "",
    trim: vehicle?.trim ?? "",
    price: vehicle?.price?.toString() ?? "",
    mileage: vehicle?.mileage?.toString() ?? "",
    color: vehicle?.color ?? "",
    status: vehicle?.status ?? "draft",
    badge: vehicle?.badge ?? "",
    description: vehicle?.description ?? "",
    specs: { ...(vehicle?.specs ?? {}) } as Partial<Record<SpecKey, string>>,
  };
}

function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export default function VehicleForm({ vehicle, aiEnabled }: { vehicle?: Vehicle; aiEnabled: boolean }) {
  const router = useRouter();
  const isEditing = Boolean(vehicle);

  const [values, setValues] = useState<FormValues>(() => initialValues(vehicle));
  const [images, setImages] = useState<VehicleImage[]>(vehicle?.images ?? []);
  const [aiFilled, setAiFilled] = useState<Map<AutofillTarget, AiFieldMeta>>(new Map());
  const [undoSnapshot, setUndoSnapshot] = useState<{ values: FormValues; aiFilled: Map<AutofillTarget, AiFieldMeta> } | null>(null);
  // Ref, not state: onRunStart and onApply fire in the same tick.
  const snapshotTaken = useRef(false);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const aiFilledSet = new Set(aiFilled.keys());

  // A manual edit means the admin owns the value now: drop its AI marker so
  // a later autofill run treats it as protected.
  const editField = (target: AutofillTarget, update: (v: FormValues) => FormValues) => {
    setValues(update);
    if (aiFilled.has(target)) {
      setAiFilled((prev) => {
        const next = new Map(prev);
        next.delete(target);
        return next;
      });
    }
  };

  const setBase = (key: "year" | "make" | "model" | "trim" | "description", value: string) =>
    editField(key, (v) => ({ ...v, [key]: value }));
  const setSpec = (key: SpecKey, value: string) =>
    editField(`spec:${key}`, (v) => ({ ...v, specs: { ...v.specs, [key]: value } }));

  const handleAutofill = (proposals: AutofillProposal[]) => {
    if (!snapshotTaken.current) {
      setUndoSnapshot({ values, aiFilled: new Map(aiFilled) });
      snapshotTaken.current = true;
    }
    setValues((v) => ({ ...v, ...applyProposals(v, proposals) }));
    setAiFilled((prev) => {
      const next = new Map(prev);
      proposals.forEach((p) => next.set(p.target, { verified: p.verified, sources: p.sources }));
      return next;
    });
  };

  const undoAutofill = () => {
    if (!undoSnapshot) return;
    setValues(undoSnapshot.values);
    setAiFilled(undoSnapshot.aiFilled);
    setUndoSnapshot(null);
  };

  const aiBadge = (target: AutofillTarget) => {
    const meta = aiFilled.get(target);
    if (!meta) return null;
    const isSpec = target.startsWith("spec:");
    return (
      <span
        title={meta.sources.length > 0 ? meta.sources.map((s) => s.url).join("\n") : "Not matched to a live source — verify"}
        className={`ml-2 inline-flex items-center gap-1 align-middle font-condensed text-[10px] uppercase tracking-wider ${
          !isSpec || meta.verified ? "text-edgeline-red" : "text-amber-400"
        }`}
      >
        <SparkleIcon className="h-3 w-3" />
        {isSpec ? (meta.verified ? "AI · sourced" : "AI · verify") : "AI"}
      </span>
    );
  };

  const fieldClass = (target: AutofillTarget) => `${inputClass} ${aiFilled.has(target) ? aiInputClass : ""}`;

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileList = Array.from(files).filter((file) => file.type.startsWith("image/"));
    if (fileList.length === 0) {
      setError("Only image files can be uploaded.");
      return;
    }
    setUploading(true);
    setUploadProgress({ done: 0, total: fileList.length });
    setError(null);
    const supabase = createClient();
    const altBase = getVehicleTitle({
      year: Number(values.year) || 0,
      make: values.make,
      model: values.model,
      trim: values.trim || null,
    }).replace(/^0 /, "");

    try {
      const uploaded: VehicleImage[] = [];
      for (let i = 0; i < fileList.length; i++) {
        const prepared = await prepareImageForUpload(fileList[i]);
        const path = `${crypto.randomUUID()}-${prepared.fileName}`;
        const { error: uploadError } = await supabase.storage
          .from("vehicle-images")
          .upload(path, prepared.blob, { cacheControl: "31536000", upsert: false, contentType: prepared.contentType });
        if (uploadError) throw uploadError;

        const { data } = supabase.storage.from("vehicle-images").getPublicUrl(path);
        uploaded.push({ url: data.publicUrl, alt: altBase || undefined });
        setUploadProgress({ done: i + 1, total: fileList.length });
      }
      setImages((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const moveImage = (index: number, delta: number) => {
    setImages((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const makeCover = (index: number) => {
    setImages((prev) => [prev[index], ...prev.filter((_, i) => i !== index)]);
  };

  const removeImage = (url: string) => setImages((prev) => prev.filter((img) => img.url !== url));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const specs = Object.fromEntries(
      Object.entries(values.specs)
        .map(([k, v]) => [k, (v ?? "").trim()])
        .filter(([, v]) => v),
    );

    const payload = {
      make: values.make.trim(),
      model: values.model.trim(),
      trim: values.trim.trim() || null,
      year: Number(values.year),
      price: Number(values.price || 0),
      mileage: Number(values.mileage || 0),
      color: values.color.trim() || undefined,
      status: values.status,
      badge: values.badge || undefined,
      description: values.description.trim() || undefined,
      specs,
      images: images.map((img, index) => ({ ...img, sortOrder: index })),
    };

    try {
      const res = await fetch(isEditing ? `/api/admin/vehicles/${vehicle!.id}` : "/api/admin/vehicles", {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(typeof json.error === "string" ? json.error : "Please check the highlighted fields and try again.");
      }

      router.push("/admin/inventory");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setIsSubmitting(false);
    }
  };

  const descriptionWords = wordCount(values.description);

  return (
    <div className="space-y-6">
      <AutofillPanel
        aiEnabled={aiEnabled}
        initialVehicleName={vehicle ? getVehicleTitle(vehicle) : ""}
        values={values}
        aiFilled={aiFilledSet}
        onRunStart={() => {
          snapshotTaken.current = false;
        }}
        onApply={handleAutofill}
        onUndo={undoAutofill}
        canUndo={Boolean(undoSnapshot)}
      />

      <form onSubmit={onSubmit} className="space-y-10 border border-edgeline-border bg-edgeline-black p-4 sm:p-8">
        <fieldset>
          <legend className="font-condensed text-sm uppercase tracking-wider text-edgeline-red">Vehicle</legend>
          <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelClass} htmlFor="year">Year{aiBadge("year")}</label>
              <input id="year" type="number" inputMode="numeric" required min={1900} max={2100} value={values.year} onChange={(e) => setBase("year", e.target.value)} className={fieldClass("year")} />
            </div>
            <div>
              <label className={labelClass} htmlFor="make">Make{aiBadge("make")}</label>
              <input id="make" required value={values.make} onChange={(e) => setBase("make", e.target.value)} className={fieldClass("make")} placeholder="Porsche" />
            </div>
            <div>
              <label className={labelClass} htmlFor="model">Model{aiBadge("model")}</label>
              <input id="model" required value={values.model} onChange={(e) => setBase("model", e.target.value)} className={fieldClass("model")} placeholder="911" />
            </div>
            <div>
              <label className={labelClass} htmlFor="trim">Trim{aiBadge("trim")}</label>
              <input id="trim" value={values.trim} onChange={(e) => setBase("trim", e.target.value)} className={fieldClass("trim")} placeholder="GT3 RS" />
            </div>
            <div>
              <label className={labelClass} htmlFor="price">Price (USD)</label>
              <input id="price" type="number" inputMode="numeric" min={0} required value={values.price} onChange={(e) => setValues((v) => ({ ...v, price: e.target.value }))} className={inputClass} />
              <p className="mt-1 font-body text-[11px] text-edgeline-white/40">Enter 0 to show &ldquo;Price on Request&rdquo;.</p>
            </div>
            <div>
              <label className={labelClass} htmlFor="mileage">Mileage (mi)</label>
              <input id="mileage" type="number" inputMode="numeric" min={0} required value={values.mileage} onChange={(e) => setValues((v) => ({ ...v, mileage: e.target.value }))} className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="color">Exterior Colour</label>
              <input id="color" value={values.color} onChange={(e) => setValues((v) => ({ ...v, color: e.target.value }))} className={inputClass} placeholder="GT Silver Metallic" />
            </div>
            <div>
              <label className={labelClass} htmlFor="status">Status</label>
              <select id="status" value={values.status} onChange={(e) => setValues((v) => ({ ...v, status: e.target.value as VehicleStatus }))} className={inputClass}>
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="badge">Badge</label>
              <select id="badge" value={values.badge} onChange={(e) => setValues((v) => ({ ...v, badge: e.target.value }))} className={inputClass}>
                {BADGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-condensed text-sm uppercase tracking-wider text-edgeline-red">Factory Specifications</legend>
          <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {MANUFACTURER_SPECS.map((field) => (
              <div key={field.key}>
                <label className={labelClass} htmlFor={`spec-${field.key}`}>
                  {field.label}
                  {aiBadge(`spec:${field.key}`)}
                </label>
                <input
                  id={`spec-${field.key}`}
                  value={values.specs[field.key] ?? ""}
                  onChange={(e) => setSpec(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className={fieldClass(`spec:${field.key}`)}
                />
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-condensed text-sm uppercase tracking-wider text-edgeline-red">This Vehicle</legend>
          <p className="mt-1 font-body text-xs text-edgeline-white/40">Details specific to the car you&apos;re selling. AI never fills these.</p>
          <div className="mt-4 grid gap-6 sm:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="spec-interiorColor">Interior Colour</label>
              <input id="spec-interiorColor" value={values.specs.interiorColor ?? ""} onChange={(e) => setSpec("interiorColor", e.target.value)} placeholder="Black / Guards Red" className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="spec-condition">Condition</label>
              <select id="spec-condition" value={values.specs.condition ?? ""} onChange={(e) => setSpec("condition", e.target.value)} className={inputClass}>
                {CONDITION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="spec-location">Vehicle Location</label>
              <input id="spec-location" value={values.specs.location ?? ""} onChange={(e) => setSpec("location", e.target.value)} placeholder="Moncton, NB" className={inputClass} />
            </div>
          </div>
        </fieldset>

        <div>
          <label className={labelClass} htmlFor="description">Description{aiBadge("description")}</label>
          <textarea
            id="description"
            rows={8}
            value={values.description}
            onChange={(e) => setBase("description", e.target.value)}
            className={`${fieldClass("description")} resize-y`}
          />
          <p className="mt-1 font-body text-[11px] text-edgeline-white/40">
            {descriptionWords} words · separate paragraphs with a blank line.
          </p>
        </div>

        <div>
          <h3 className="font-condensed text-sm uppercase tracking-wider text-edgeline-red">Photos</h3>
          <p className="mt-1 font-body text-xs text-edgeline-white/40">
            The first photo is the cover. Photos are resized and optimised automatically on upload.
          </p>

          {images.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-4">
              {images.map((img, index) => (
                <li key={img.url} className="w-36">
                  <div className={`relative h-24 w-36 overflow-hidden border ${index === 0 ? "border-edgeline-red" : "border-edgeline-border"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt={img.alt ?? ""} className="h-full w-full object-cover" />
                    {index === 0 && (
                      <span className="absolute left-1 top-1 bg-edgeline-red px-1.5 py-0.5 font-condensed text-[10px] uppercase tracking-wider text-edgeline-white">
                        Cover
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(img.url)}
                      aria-label={`Remove photo ${index + 1}`}
                      className="absolute right-1 top-1 bg-edgeline-black/80 px-1.5 py-0.5 text-xs text-edgeline-white hover:text-edgeline-red"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="mt-1 flex items-center justify-between font-condensed text-[11px] uppercase tracking-wider text-edgeline-white/60">
                    <button type="button" onClick={() => moveImage(index, -1)} disabled={index === 0} aria-label={`Move photo ${index + 1} earlier`} className="px-1 hover:text-edgeline-red disabled:opacity-30">←</button>
                    {index !== 0 ? (
                      <button type="button" onClick={() => makeCover(index)} className="hover:text-edgeline-red">Make cover</button>
                    ) : (
                      <span>{index + 1}</span>
                    )}
                    <button type="button" onClick={() => moveImage(index, 1)} disabled={index === images.length - 1} aria-label={`Move photo ${index + 1} later`} className="px-1 hover:text-edgeline-red disabled:opacity-30">→</button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <label
            htmlFor="photo-upload"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingOver(false);
              handleImageUpload(e.dataTransfer.files);
            }}
            className={`mt-4 flex cursor-pointer flex-col items-center justify-center border-2 border-dashed px-6 py-10 text-center transition-colors ${
              isDraggingOver ? "border-edgeline-red bg-edgeline-red/5" : "border-edgeline-border"
            } ${uploading ? "pointer-events-none opacity-50" : ""}`}
          >
            <p className="font-condensed text-sm uppercase tracking-wider text-edgeline-white/70">
              Drag photos here or click to browse
            </p>
            <p className="mt-1 font-body text-xs text-edgeline-white/40">You can select multiple photos at once</p>
            <input
              id="photo-upload"
              type="file"
              accept="image/*"
              multiple
              disabled={uploading}
              onChange={(e) => {
                handleImageUpload(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
          </label>

          {uploadProgress && (
            <p className="mt-2 text-xs text-edgeline-white/50" aria-live="polite">
              Optimising and uploading {uploadProgress.done} of {uploadProgress.total}…
            </p>
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm text-edgeline-red">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting || uploading}
          className="bg-edgeline-red px-8 py-4 font-condensed text-sm uppercase tracking-wider text-edgeline-white transition-colors hover:bg-edgeline-red-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isSubmitting ? "Saving..." : isEditing ? "Save Changes" : "Create Vehicle"}
        </button>
      </form>
    </div>
  );
}
