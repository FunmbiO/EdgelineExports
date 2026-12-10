"use client";

import { useEffect, useRef, useState } from "react";
import SparkleIcon from "@/components/admin/ai/SparkleIcon";
import { Button, focusRing, inputClass } from "@/components/admin/ui/ui";
import { ChevronDownIcon, RefreshIcon } from "@/components/admin/ui/icons";
import {
  buildProposals,
  type AutofillProposal,
  type AutofillTarget,
  type AutofillableValues,
} from "@/lib/ai/apply-autofill";
import { AI_FIELD_TO_SPEC_KEY, type AiSpecField, type AutofillResult } from "@/lib/ai/vehicle-autofill-schema";
import { SPEC_FIELDS } from "@/lib/vehicle-specs";

function conflictLabel(field: string): string {
  const key = AI_FIELD_TO_SPEC_KEY[field as AiSpecField] ?? field;
  const spec = SPEC_FIELDS.find((f) => f.key === key);
  if (spec) return spec.label;
  const words = field.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
}

const QUICK_STEPS = ["Filling in the details…"];
const VERIFIED_STEPS = [
  "Identifying the exact vehicle…",
  "Checking the model year and trim…",
  "Researching factory specifications…",
  "Cross-checking sources…",
  "Writing the listing description…",
];

/** quick: a few seconds, unverified. verified: live web research with sources, slower. */
type AutofillMode = "quick" | "verified";

type PanelState =
  | { phase: "idle" }
  | { phase: "loading"; mode: AutofillMode }
  | { phase: "error"; message: string }
  | { phase: "result"; mode: AutofillMode; result: AutofillResult; applied: AutofillProposal[]; review: AutofillProposal[] };

interface AutofillPanelProps {
  aiEnabled: boolean;
  /** Collapsed panels show a single "Autofill with AI" row until opened. */
  defaultOpen?: boolean;
  initialVehicleName: string;
  values: AutofillableValues;
  aiFilled: ReadonlySet<AutofillTarget>;
  onRunStart: () => void;
  onApply: (proposals: AutofillProposal[], result: AutofillResult) => void;
  onUndo: () => void;
  canUndo: boolean;
}

function truncate(value: string, max = 80) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export default function AutofillPanel({
  aiEnabled,
  defaultOpen = true,
  initialVehicleName,
  values,
  aiFilled,
  onRunStart,
  onApply,
  onUndo,
  canUndo,
}: AutofillPanelProps) {
  const [vehicleName, setVehicleName] = useState(initialVehicleName);
  const [state, setState] = useState<PanelState>({ phase: "idle" });
  const [replaceAiFields, setReplaceAiFields] = useState(true);
  const [selectedReview, setSelectedReview] = useState<Set<AutofillTarget>>(new Set());
  const [stepIndex, setStepIndex] = useState(0);
  const [open, setOpen] = useState(defaultOpen);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (state.phase !== "loading") return;
    setStepIndex(0);
    const id = window.setInterval(() => setStepIndex((i) => Math.min(i + 1, VERIFIED_STEPS.length - 1)), 4500);
    return () => window.clearInterval(id);
  }, [state.phase]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = async (name: string, refresh = false, mode: AutofillMode = "quick") => {
    const trimmed = name.trim();
    if (trimmed.length < 3) {
      setState({ phase: "error", message: "Enter a vehicle name first, e.g. 2023 Porsche 911 GT3 RS." });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ phase: "loading", mode });
    setSelectedReview(new Set());

    try {
      const res = await fetch("/api/admin/ai/vehicle-autofill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleName: trimmed, refresh, mode }),
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => null)) as { result?: AutofillResult; error?: string } | null;
      if (!res.ok || !json?.result) {
        throw new Error(
          res.status === 401
            ? "Your admin session has expired. Sign in again to use AI autofill."
            : json?.error ?? "Autofill failed. Please try again.",
        );
      }

      const result = json.result;
      const proposals = buildProposals(values, result, aiFilled, { replaceAiFields });
      const applied = proposals.filter((p) => p.kind !== "review");
      const review = proposals.filter((p) => p.kind === "review");

      onRunStart();
      if (applied.length > 0) onApply(applied, result);
      setState({ phase: "result", mode, result, applied, review });
    } catch (err) {
      if (controller.signal.aborted) return;
      setState({ phase: "error", message: err instanceof Error ? err.message : "Autofill failed. Please try again." });
    }
  };

  const applySelectedReview = () => {
    if (state.phase !== "result") return;
    const chosen = state.review.filter((p) => selectedReview.has(p.target));
    if (chosen.length === 0) return;
    onApply(chosen, state.result);
    setState({
      ...state,
      applied: [...state.applied, ...chosen],
      review: state.review.filter((p) => !selectedReview.has(p.target)),
    });
    setSelectedReview(new Set());
  };

  const isLoading = state.phase === "loading";

  if (!open) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-white/[0.08] bg-gradient-to-r from-edgeline-red/[0.08] to-transparent p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="flex items-start gap-3">
          <SparkleIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
          <div>
            <p className="font-body text-sm font-medium text-white">AI autofill</p>
            <p className="font-body text-[13px] text-white/55">Fill missing factory specs and a description from the vehicle name.</p>
          </div>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setOpen(true)} disabled={!aiEnabled} title={aiEnabled ? undefined : "AI isn't configured"}>
          {aiEnabled ? "Open" : "Not configured"}
          {aiEnabled && <ChevronDownIcon className="h-4 w-4" />}
        </Button>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="autofill-heading"
      className="rounded-lg border border-white/[0.08] bg-gradient-to-br from-edgeline-red/[0.08] via-transparent to-transparent p-4"
    >
      <div className="flex items-start gap-3">
        <SparkleIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
        <div className="min-w-0">
          <h3 id="autofill-heading" className="font-body text-sm font-medium text-white">
            AI autofill
          </h3>
          <p className="font-body text-[13px] text-white/55">
            Type the car and AI fills empty factory specs and a description. Price, mileage, colours and condition are never touched, and nothing is saved until you save.
          </p>
        </div>
      </div>

      {/* Not a <form>: this panel sits inside the vehicle form, and forms can't nest. */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="ai-vehicle-name" className="sr-only">
          Vehicle name
        </label>
        <input
          id="ai-vehicle-name"
          value={vehicleName}
          onChange={(e) => setVehicleName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // never submit the surrounding vehicle form
            if (aiEnabled && !isLoading) run(vehicleName);
          }}
          placeholder="e.g. 2023 Porsche 911 GT3 RS"
          maxLength={100}
          autoComplete="off"
          enterKeyHint="go"
          disabled={isLoading || !aiEnabled}
          className={`${inputClass} flex-1`}
        />
        <Button
          variant="primary"
          disabled={!aiEnabled}
          loading={isLoading}
          onClick={() => run(vehicleName)}
          className="shrink-0"
        >
          {!isLoading && <SparkleIcon className="h-4 w-4" />}
          {isLoading ? (state.mode === "verified" ? "Researching…" : "Filling in…") : "Autofill"}
        </Button>
      </div>

      {!aiEnabled && (
        <p className="mt-3 font-body text-[13px] text-white/55">
          AI autofill is off because no AI key is configured (ANTHROPIC_API_KEY in Vercel). You can fill everything in manually.
        </p>
      )}

      <div aria-live="polite" className="mt-4 space-y-4 empty:hidden">
        {state.phase === "loading" && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-body text-sm text-white/75">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-edgeline-red" aria-hidden="true" />
            {(state.mode === "verified" ? VERIFIED_STEPS : QUICK_STEPS)[state.mode === "verified" ? stepIndex : 0]}
            {state.mode === "verified" && <span className="text-white/55">Checking sources can take up to a minute.</span>}
          </div>
        )}

        {state.phase === "error" && (
          <p role="alert" className="rounded-md border border-red-400/30 bg-red-500/[0.08] px-3 py-2.5 font-body text-sm text-red-100/90">
            {state.message}
          </p>
        )}

        {state.phase === "result" && (
          <ResultSummary
            state={state}
            onPickAlternative={(name) => {
              setVehicleName(name);
              run(name);
            }}
            onRegenerate={() => run(vehicleName, true, state.mode)}
            onVerify={() => run(vehicleName, false, "verified")}
            replaceAiFields={replaceAiFields}
            setReplaceAiFields={setReplaceAiFields}
            selectedReview={selectedReview}
            setSelectedReview={setSelectedReview}
            onApplyReview={applySelectedReview}
            onUndo={onUndo}
            canUndo={canUndo}
          />
        )}
      </div>
    </section>
  );
}

function ResultSummary({
  state,
  onPickAlternative,
  onRegenerate,
  onVerify,
  replaceAiFields,
  setReplaceAiFields,
  selectedReview,
  setSelectedReview,
  onApplyReview,
  onUndo,
  canUndo,
}: {
  state: Extract<PanelState, { phase: "result" }>;
  onPickAlternative: (name: string) => void;
  onRegenerate: () => void;
  onVerify: () => void;
  replaceAiFields: boolean;
  setReplaceAiFields: (value: boolean) => void;
  selectedReview: Set<AutofillTarget>;
  setSelectedReview: (value: Set<AutofillTarget>) => void;
  onApplyReview: () => void;
  onUndo: () => void;
  canUndo: boolean;
}) {
  const { result, applied, review } = state;
  const identified = result.status === "identified" && result.identification;
  const verifiedCount = result.specs.filter((s) => s.verified).length;

  return (
    <div className="space-y-4">
      {identified ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-body text-sm text-white">
            Identified{" "}
            <strong className="font-semibold">
              {[result.identification!.year, result.identification!.make, result.identification!.model, result.identification!.trim]
                .filter(Boolean)
                .join(" ")}
            </strong>
            {result.identification!.generation ? ` (${result.identification!.generation})` : ""}
          </p>
          <span
            className={`rounded-full px-2 py-0.5 font-body text-xs font-medium ${
              result.researched ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-500/10 text-amber-300"
            }`}
          >
            {result.researched ? `Sourced · ${verifiedCount}/${result.specs.length} specs verified` : "Unverified suggestions"}
          </span>
          {result.cached && (
            <span className="font-body text-xs text-white/55">From cache</span>
          )}
        </div>
      ) : (
        <div className="rounded-md border border-amber-400/25 bg-amber-500/[0.07] px-3 py-2.5">
          <p className="font-body text-sm font-medium text-amber-200">
            {result.status === "ambiguous"
              ? "Which version is it?"
              : result.status === "invalid"
                ? "That vehicle doesn't appear to exist"
                : "Couldn't identify the vehicle"}
          </p>
          {result.message && <p className="mt-0.5 font-body text-sm text-white/75">{result.message}</p>}
        </div>
      )}

      {result.alternatives.length > 0 && (
        <div>
          <p className="font-body text-[13px] text-white/55">
            {identified ? "Other possible matches" : "Did you mean"}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {result.alternatives.map((alt) => (
              <button
                key={alt.vehicleName}
                type="button"
                onClick={() => onPickAlternative(alt.vehicleName)}
                title={alt.reason}
                className={`min-h-[40px] rounded-md border border-white/12 px-3 py-2 text-left font-body text-[13px] text-white/85 transition-colors hover:border-white/30 hover:bg-white/[0.04] ${focusRing}`}
              >
                {alt.vehicleName}
                {alt.label && alt.label !== alt.vehicleName && (
                  <span className="ml-1 text-white/55">· {alt.label}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {identified && (
        <p className="font-body text-[13px] text-white/65">
          {applied.length > 0
            ? `Filled ${applied.length} field${applied.length === 1 ? "" : "s"} (highlighted below). Review everything before saving.`
            : "No empty fields to fill — your existing entries were kept."}
        </p>
      )}

      {result.warnings.length > 0 && (
        <ul className="space-y-1 border-l-2 border-amber-400/50 pl-3 font-body text-[13px] text-amber-100/85">
          {result.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {result.conflicts.length > 0 && (
        <div className="font-body text-[13px] text-white/70">
          <p className="font-medium text-amber-200">Sources disagree</p>
          <ul className="mt-1 space-y-1">
            {result.conflicts.map((c) => (
              <li key={c.field}>
                <span className="text-white">{conflictLabel(c.field)}:</span> {c.values.join(" vs ")}
                {c.note ? ` — ${c.note}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {review.length > 0 && (
        <div className="rounded-md border border-white/10 p-3">
          <p className="font-body text-sm font-medium text-white">
            You already filled these — replace any?
          </p>
          <ul className="mt-3 space-y-2">
            {review.map((p) => {
              const checked = selectedReview.has(p.target);
              return (
                <li key={p.target}>
                  <label className="flex min-h-[32px] cursor-pointer items-start gap-3 font-body text-[13px] text-white/80">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = new Set(selectedReview);
                        if (checked) next.delete(p.target);
                        else next.add(p.target);
                        setSelectedReview(next);
                      }}
                      className="mt-0.5 h-4 w-4 accent-edgeline-red"
                    />
                    <span>
                      <span className="text-white">{p.label}:</span>{" "}
                      <span className="text-white/55 line-through">{truncate(p.current)}</span>{" "}
                      → {truncate(p.suggested)}
                      {p.target.startsWith("spec:") && (
                        <span className={p.verified ? "text-emerald-300" : "text-amber-300"}>
                          {" "}
                          ({p.verified ? "sourced" : "unverified"})
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <Button size="sm" onClick={onApplyReview} disabled={selectedReview.size === 0} className="mt-3">
            Replace selected
          </Button>
        </div>
      )}

      {result.standardFeatures.length > 0 && (
        <details className="font-body text-[13px] text-white/70">
          <summary className="cursor-pointer text-white/60 hover:text-white">
            Typical standard equipment ({result.standardFeatures.length}) — verify on the car before mentioning
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {result.standardFeatures.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </details>
      )}

      {result.sources.length > 0 && (
        <details className="font-body text-[13px] text-white/70">
          <summary className="cursor-pointer text-white/60 hover:text-white">
            Sources ({result.sources.length})
          </summary>
          <ul className="mt-2 space-y-1">
            {result.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="underline decoration-white/30 underline-offset-2 hover:text-white">
                  {s.title || s.url}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 border-t border-white/[0.08] pt-3">
        {canUndo && (
          <Button size="sm" variant="ghost" onClick={onUndo}>
            Undo autofill
          </Button>
        )}
        {identified && !result.researched && (
          <Button size="sm" variant="secondary" onClick={onVerify}>
            Verify with sources
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={onRegenerate}>
          <RefreshIcon className="h-4 w-4" /> Regenerate
        </Button>
        <label className="ml-1 flex min-h-[32px] items-center gap-2 font-body text-[13px] text-white/55">
          <input
            type="checkbox"
            checked={replaceAiFields}
            onChange={(e) => setReplaceAiFields(e.target.checked)}
            className="h-4 w-4 accent-edgeline-red"
          />
          Refresh fields AI filled earlier
        </label>
      </div>
    </div>
  );
}
