"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import AutofillPanel from "@/components/admin/ai/AutofillPanel";
import SparkleIcon from "@/components/admin/ai/SparkleIcon";
import PhotoManager from "@/components/admin/inventory/PhotoManager";
import { useUnsavedChanges } from "@/components/admin/useUnsavedChanges";
import { RequestError, requestJson, useToast } from "@/components/admin/ui/feedback";
import {
  Button,
  Field,
  Section,
  VEHICLE_STATUS_META,
  checkboxClass,
  describedBy,
  focusRing,
  inputClass,
  selectClass,
} from "@/components/admin/ui/ui";
import { AlertIcon, CheckIcon } from "@/components/admin/ui/icons";
import type { AutofillProposal, AutofillTarget, AutofillableValues } from "@/lib/ai/apply-autofill";
import { applyProposals } from "@/lib/ai/apply-autofill";
import { formatMiles, formatPriceUsd } from "@/lib/format";
import { VIN_ERROR, isValidVin, normalizeVin } from "@/lib/vin";
import { CONDITION_OPTIONS, SPEC_FIELDS, getVehicleTitle, type SpecKey } from "@/lib/vehicle-specs";
import type { Vehicle, VehicleImage, VehicleStatus } from "@/types/vehicle";

const STATUSES: VehicleStatus[] = ["draft", "available", "reserved", "sold"];

const BADGE_OPTIONS = [
  { value: "", label: "None" },
  { value: "Featured", label: "Featured" },
  { value: "Rare", label: "Rare" },
];

const MANUFACTURER_SPECS = SPEC_FIELDS.filter((f) => !f.vehicleSpecific);
const MAX_YEAR = new Date().getFullYear() + 2;

interface FormValues extends AutofillableValues {
  price: string;
  priceOnRequest: boolean;
  mileage: string;
  color: string;
  status: VehicleStatus;
  badge: string;
}

interface AiFieldMeta {
  verified: boolean;
  sources: { url: string; title: string }[];
}

type Errors = Partial<Record<"year" | "make" | "model" | "price" | "mileage" | "vin" | "form", string>>;

function initialValues(vehicle?: Vehicle): FormValues {
  return {
    year: vehicle?.year?.toString() ?? "",
    make: vehicle?.make ?? "",
    model: vehicle?.model ?? "",
    trim: vehicle?.trim ?? "",
    price: vehicle && vehicle.price > 0 ? vehicle.price.toLocaleString("en-US") : "",
    priceOnRequest: vehicle ? vehicle.price <= 0 : false,
    mileage: vehicle ? vehicle.mileage.toLocaleString("en-US") : "",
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

function snapshot(values: FormValues, images: VehicleImage[]) {
  const specs = Object.fromEntries(Object.entries(values.specs).filter(([, v]) => (v ?? "").trim()).sort());
  return JSON.stringify({ ...values, specs, images: images.map((i) => i.url) });
}

function validate(values: FormValues): Errors {
  const errors: Errors = {};
  const year = Number(values.year);
  if (!values.year.trim()) errors.year = "Enter the model year.";
  else if (!Number.isInteger(year) || year < 1900 || year > MAX_YEAR) errors.year = `Enter a year between 1900 and ${MAX_YEAR}.`;
  if (!values.make.trim()) errors.make = "Enter the make, e.g. Porsche.";
  if (!values.model.trim()) errors.model = "Enter the model, e.g. 911.";
  if (!values.priceOnRequest) {
    const price = Number(values.price.replace(/[,\s$]/g, ""));
    if (!values.price.trim()) errors.price = "Enter a price, or choose Price on request.";
    else if (!Number.isFinite(price) || price <= 0) errors.price = "Enter a price above 0.";
  }
  const mileage = Number(values.mileage.replace(/[,\s]/g, ""));
  if (!values.mileage.trim()) errors.mileage = "Enter the mileage in kilometres (0 for a new car).";
  else if (!Number.isInteger(mileage) || mileage < 0) errors.mileage = "Enter whole kilometres, e.g. 84000.";
  if (!isValidVin(values.specs.vin)) errors.vin = VIN_ERROR;
  return errors;
}

export default function VehicleForm({ vehicle, aiEnabled, usdPerCad }: { vehicle?: Vehicle; aiEnabled: boolean; usdPerCad?: number }) {
  const router = useRouter();
  const toast = useToast();
  const isEditing = Boolean(vehicle);

  const [values, setValues] = useState<FormValues>(() => initialValues(vehicle));

  // Everything is entered in Canadian terms; the website also shows miles and US dollars.
  const kmEntered = Number(values.mileage.replace(/[,\s]/g, ""));
  const mileageHint =
    Number.isFinite(kmEntered) && kmEntered > 0
      ? `In kilometres. The website also shows ${formatMiles(kmEntered)}.`
      : "In kilometres. The website also shows miles.";
  const priceEntered = Number(values.price.replace(/[,\s$]/g, ""));
  const priceHint =
    usdPerCad && !values.priceOnRequest && Number.isFinite(priceEntered) && priceEntered > 0
      ? `In Canadian dollars. The website also shows about ${formatPriceUsd(priceEntered, usdPerCad)}.`
      : "In Canadian dollars. The website also shows an approximate US price.";
  const [images, setImages] = useState<VehicleImage[]>(vehicle?.images ?? []);
  const [baseline, setBaseline] = useState(() => snapshot(initialValues(vehicle), vehicle?.images ?? []));
  const [aiFilled, setAiFilled] = useState<Map<AutofillTarget, AiFieldMeta>>(new Map());
  const [undoSnapshot, setUndoSnapshot] = useState<{ values: FormValues; aiFilled: Map<AutofillTarget, AiFieldMeta> } | null>(null);
  // Ref, not state: onRunStart and onApply fire in the same tick.
  const snapshotTaken = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const dirty = snapshot(values, images) !== baseline;
  useUnsavedChanges(dirty && !isSubmitting);

  const aiFilledSet = useMemo(() => new Set(aiFilled.keys()), [aiFilled]);
  const title = getVehicleTitle({
    year: Number(values.year) || 0,
    make: values.make,
    model: values.model,
    trim: values.trim || null,
  }).replace(/^0 /, "");

  const update = (patch: Partial<FormValues>) => {
    setValues((v) => {
      const next = { ...v, ...patch };
      if (submitted) setErrors(validate(next));
      return next;
    });
  };

  // A manual edit means the admin owns the value now: drop its AI marker so
  // a later autofill run treats it as protected.
  const editField = (target: AutofillTarget, patch: (v: FormValues) => FormValues) => {
    setValues((v) => {
      const next = patch(v);
      if (submitted) setErrors(validate(next));
      return next;
    });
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
    const verified = !isSpec || meta.verified;
    return (
      <span
        title={meta.sources.length > 0 ? meta.sources.map((s) => s.url).join("\n") : "Not matched to a live source — please verify"}
        className={`inline-flex items-center gap-1 font-body text-[11px] font-medium ${verified ? "text-red-300" : "text-amber-300"}`}
      >
        <SparkleIcon className="h-3 w-3" />
        {isSpec ? (meta.verified ? "AI · sourced" : "AI · verify") : "AI"}
      </span>
    );
  };

  const aiClass = (target: AutofillTarget) => (aiFilled.has(target) ? "border-edgeline-red/50 bg-edgeline-red/[0.06]" : "");

  const focusFirstError = (errs: Errors) => {
    const order: (keyof Errors)[] = ["year", "make", "model", "mileage", "price", "vin"];
    const first = order.find((k) => errs[k]);
    if (first) {
      const el = document.getElementById(first);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const errs = validate(values);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      focusFirstError(errs);
      return;
    }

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
      price: values.priceOnRequest ? 0 : Number(values.price.replace(/[,\s$]/g, "")),
      mileage: Number(values.mileage.replace(/[,\s]/g, "")),
      // null clears a previously saved value.
      color: values.color.trim() || null,
      status: values.status,
      badge: values.badge || null,
      description: values.description.trim() || null,
      specs,
      images: images.map((img, index) => ({ ...img, sortOrder: index })),
    };

    try {
      const res = await requestJson<{ vehicle: { id: string } }>(
        isEditing ? `/api/admin/vehicles/${vehicle!.id}` : "/api/admin/vehicles",
        {
          method: isEditing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      setBaseline(snapshot(values, images));
      if (isEditing) {
        toast({ tone: "success", title: "Changes saved", description: values.status === "draft" ? "This listing is still a draft." : undefined });
        router.refresh();
        setIsSubmitting(false);
      } else {
        toast({
          tone: "success",
          title: "Vehicle created",
          description: values.status === "draft" ? "Saved as a draft — publish it when it's ready." : "It's now live on the website.",
        });
        router.replace(`/admin/inventory/${res.vehicle.id}/edit`);
        router.refresh();
      }
    } catch (err) {
      const fieldErrors = err instanceof RequestError ? err.fieldErrors : {};
      const mapped: Errors = {};
      for (const key of ["year", "make", "model", "price", "mileage"] as const) {
        if (fieldErrors[key]?.[0]) mapped[key] = fieldErrors[key]![0];
      }
      if (fieldErrors.specs?.[0]) mapped.vin = VIN_ERROR;
      setErrors({ ...mapped, form: err instanceof Error ? err.message : "Something went wrong. Your changes are still here — try again." });
      setIsSubmitting(false);
      if (Object.keys(mapped).length > 0) focusFirstError(mapped);
    }
  };

  const discard = () => {
    const fresh = initialValues(vehicle);
    setValues(fresh);
    setImages(vehicle?.images ?? []);
    setAiFilled(new Map());
    setUndoSnapshot(null);
    setErrors({});
    setSubmitted(false);
  };

  const descriptionWords = wordCount(values.description);
  const errorCount = Object.keys(errors).filter((k) => k !== "form").length;

  const checklist = [
    { label: "Year, make and model", done: Boolean(values.year && values.make.trim() && values.model.trim()) },
    { label: values.priceOnRequest ? "Price on request" : "Price", done: values.priceOnRequest || Number(values.price.replace(/,/g, "")) > 0 },
    { label: images.length >= 5 ? `${images.length} photos` : `Photos (${images.length}/5 recommended)`, done: images.length >= 5, partial: images.length > 0 },
    { label: "Description", done: descriptionWords >= 40, partial: descriptionWords > 0 },
    {
      label: "Key specs",
      done: Boolean(values.specs.engine?.trim() && values.specs.horsepower?.trim() && values.specs.transmission?.trim()),
      partial: MANUFACTURER_SPECS.some((f) => values.specs[f.key]?.trim()),
    },
  ];

  const field = (id: keyof Errors) => ({ error: errors[id] ?? null, ...describedBy(id, { error: errors[id] }) });

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="admin-form">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        {/* Vehicle */}
        <Section id="details" title="Vehicle" className="lg:col-start-1">
          <div className="mb-6">
            <AutofillPanel
              aiEnabled={aiEnabled}
              defaultOpen={!isEditing}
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
          </div>

          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            <Field id="year" label="Year" required error={errors.year} labelAside={aiBadge("year")}>
              <input
                id="year"
                inputMode="numeric"
                autoComplete="off"
                value={values.year}
                onChange={(e) => setBase("year", e.target.value.replace(/[^\d]/g, "").slice(0, 4))}
                placeholder="2023"
                className={`${inputClass} ${aiClass("year")}`}
                {...field("year")}
              />
            </Field>
            <Field id="make" label="Make" required error={errors.make} labelAside={aiBadge("make")}>
              <input id="make" autoComplete="off" value={values.make} onChange={(e) => setBase("make", e.target.value)} placeholder="Porsche" className={`${inputClass} ${aiClass("make")}`} {...field("make")} />
            </Field>
            <Field id="model" label="Model" required error={errors.model} labelAside={aiBadge("model")}>
              <input id="model" autoComplete="off" value={values.model} onChange={(e) => setBase("model", e.target.value)} placeholder="911" className={`${inputClass} ${aiClass("model")}`} {...field("model")} />
            </Field>
            <Field id="trim" label="Trim" optional labelAside={aiBadge("trim")}>
              <input id="trim" autoComplete="off" value={values.trim} onChange={(e) => setBase("trim", e.target.value)} placeholder="GT3 RS" className={`${inputClass} ${aiClass("trim")}`} />
            </Field>
            <Field id="mileage" label="Mileage (km)" required error={errors.mileage} hint={mileageHint}>
              <input
                id="mileage"
                inputMode="numeric"
                autoComplete="off"
                value={values.mileage}
                onChange={(e) => update({ mileage: e.target.value.replace(/[^\d,]/g, "") })}
                placeholder="84,000"
                className={inputClass}
                {...describedBy("mileage", { error: errors.mileage, hint: true })}
              />
            </Field>
            <Field id="color" label="Exterior colour" optional>
              <input id="color" value={values.color} onChange={(e) => update({ color: e.target.value })} placeholder="GT Silver Metallic" className={inputClass} />
            </Field>
            <Field id="spec-interiorColor" label="Interior" optional>
              <input id="spec-interiorColor" value={values.specs.interiorColor ?? ""} onChange={(e) => setSpec("interiorColor", e.target.value)} placeholder="Black / Guards Red" className={inputClass} />
            </Field>
            <Field id="spec-condition" label="Condition" optional>
              <select id="spec-condition" value={values.specs.condition ?? ""} onChange={(e) => setSpec("condition", e.target.value)} className={selectClass}>
                {CONDITION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="vin" label="VIN" optional error={errors.vin} hint="17 characters, no I, O or Q. Shown on the listing.">
              <input
                id="vin"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={20}
                value={values.specs.vin ?? ""}
                onChange={(e) => setSpec("vin", normalizeVin(e.target.value))}
                placeholder="1HGCM82633A004352"
                className={`${inputClass} font-mono tracking-wide`}
                {...describedBy("vin", { error: errors.vin, hint: true })}
              />
            </Field>
            <Field id="spec-location" label="Vehicle location" optional className="sm:col-span-2">
              <input id="spec-location" value={values.specs.location ?? ""} onChange={(e) => setSpec("location", e.target.value)} placeholder="Moncton, NB" className={inputClass} />
            </Field>
          </div>
        </Section>

        {/* Status, price & checklist — a sticky side panel on desktop, second on phones. */}
        <div className="space-y-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-4 lg:row-start-1">
          <Section id="publishing" title="Status & price">
            <fieldset>
              <legend className="mb-2 font-body text-sm font-medium text-white/85">Status</legend>
              <div className="grid grid-cols-2 gap-2">
                {STATUSES.map((status) => {
                  const meta = VEHICLE_STATUS_META[status];
                  const checked = values.status === status;
                  return (
                    <label
                      key={status}
                      className={`relative flex min-h-[52px] cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white/80 ${
                        checked ? "border-white/40 bg-white/[0.07]" : "border-white/10 hover:border-white/20"
                      }`}
                    >
                      <input type="radio" name="status" value={status} checked={checked} onChange={() => update({ status })} className="sr-only" />
                      <span className="flex items-center gap-2 font-body text-sm font-medium text-white">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full ${
                            { draft: "bg-white/50", available: "bg-emerald-400", reserved: "bg-amber-400", sold: "bg-edgeline-red" }[status]
                          }`}
                        />
                        {meta.label}
                      </span>
                      <span className="mt-0.5 font-body text-xs text-white/50">{meta.description}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-5 space-y-4">
              <Field id="price" label="Price (CAD)" required={!values.priceOnRequest} error={errors.price} hint={priceHint}>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-body text-sm text-white/55">$</span>
                  <input
                    id="price"
                    inputMode="numeric"
                    autoComplete="off"
                    value={values.priceOnRequest ? "" : values.price}
                    disabled={values.priceOnRequest}
                    onChange={(e) => update({ price: e.target.value.replace(/[^\d,]/g, "") })}
                    placeholder={values.priceOnRequest ? "On request" : "45,000"}
                    className={`${inputClass} pl-7`}
                    {...field("price")}
                  />
                </div>
              </Field>
              <label className="flex min-h-[32px] cursor-pointer items-center gap-2.5 font-body text-sm text-white/80">
                <input
                  type="checkbox"
                  checked={values.priceOnRequest}
                  onChange={(e) => update({ priceOnRequest: e.target.checked })}
                  className={checkboxClass}
                />
                Price on request
              </label>
              <Field id="badge" label="Badge" optional hint="Featured cars appear as the homepage pick.">
                <select id="badge" value={values.badge} onChange={(e) => update({ badge: e.target.value })} className={selectClass} aria-describedby="badge-hint">
                  {BADGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Section>

          <Section title="Listing checklist" className="hidden lg:block">
            <ul className="space-y-2.5">
              {checklist.map((item) => (
                <li key={item.label} className="flex items-center gap-2.5 font-body text-sm">
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                      item.done ? "bg-emerald-500/15 text-emerald-300" : item.partial ? "bg-amber-500/15 text-amber-300" : "bg-white/[0.06] text-white/30"
                    }`}
                  >
                    {item.done ? <CheckIcon className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                  </span>
                  <span className={item.done ? "text-white/80" : "text-white/55"}>
                    {item.label}
                    <span className="sr-only">{item.done ? " — done" : " — to do"}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </div>

        <Section id="photos" title="Photos" description="The first photo is the cover on the website and in Instagram posts." className="lg:col-start-1">
          <PhotoManager images={images} onChange={setImages} altBase={title} onBusyChange={setUploading} />
        </Section>

        <Section id="description-section" title="Description" className="lg:col-start-1">
          <Field
            id="description"
            label="Listing description"
            optional
            labelAside={aiBadge("description")}
            hint={`${descriptionWords} words · separate paragraphs with a blank line. 100–180 words reads best.`}
          >
            <textarea
              id="description"
              rows={8}
              value={values.description}
              onChange={(e) => setBase("description", e.target.value)}
              aria-describedby="description-hint"
              className={`${inputClass} min-h-[11rem] resize-y leading-relaxed ${aiClass("description")}`}
            />
          </Field>
        </Section>

        <Section id="specs" title="Specifications" description="Factory figures. AI autofill can complete these from the vehicle name." className="lg:col-start-1">
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
            {MANUFACTURER_SPECS.map((f) => (
              <Field key={f.key} id={`spec-${f.key}`} label={f.label} labelAside={aiBadge(`spec:${f.key}`)}>
                <input
                  id={`spec-${f.key}`}
                  value={values.specs[f.key] ?? ""}
                  onChange={(e) => setSpec(f.key, e.target.value)}
                  placeholder={f.placeholder}
                  className={`${inputClass} ${aiClass(`spec:${f.key}`)}`}
                />
              </Field>
            ))}
          </div>
        </Section>
      </div>

      {/* Save bar: sticks to the bottom of the viewport while the form is on screen. */}
      <div className="sticky bottom-0 z-30 -mx-4 mt-6 border-t border-white/[0.08] bg-[#0a0a0a]/92 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur supports-[backdrop-filter]:bg-[#0a0a0a]/80 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="min-w-0 font-body text-sm" aria-live="polite">
            {errors.form ? (
              <span className="inline-flex items-center gap-2 text-red-300">
                <AlertIcon className="h-4 w-4 shrink-0" /> {errors.form}
              </span>
            ) : errorCount > 0 ? (
              <span className="inline-flex items-center gap-2 text-red-300">
                <AlertIcon className="h-4 w-4 shrink-0" /> Fix {errorCount} field{errorCount === 1 ? "" : "s"} to save
              </span>
            ) : uploading ? (
              <span className="text-white/60">Uploading photos…</span>
            ) : dirty ? (
              <span className="inline-flex items-center gap-2 text-white/75">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" /> Unsaved changes
              </span>
            ) : isEditing ? (
              <span className="text-white/55">All changes saved</span>
            ) : (
              <span className="text-white/55">Fill in the required fields to create the listing</span>
            )}
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            {isEditing && dirty && (
              <Button variant="ghost" onClick={discard} disabled={isSubmitting} className="flex-1 sm:flex-none">
                Discard
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              loading={isSubmitting}
              disabled={uploading || (isEditing && !dirty)}
              className={`flex-[2] sm:flex-none sm:min-w-[9rem] ${focusRing}`}
            >
              {isSubmitting ? "Saving…" : isEditing ? "Save changes" : values.status === "draft" ? "Save draft" : "Create & publish"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
