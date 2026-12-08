"use client";

import { useEffect, useRef, useState } from "react";
import SparkleIcon from "@/components/admin/ai/SparkleIcon";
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

const LOADING_STEPS = [
  "Identifying the exact vehicle…",
  "Checking the model year and trim…",
  "Researching factory specifications…",
  "Cross-checking sources…",
  "Writing the listing description…",
];

type PanelState =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "error"; message: string }
  | { phase: "result"; result: AutofillResult; applied: AutofillProposal[]; review: AutofillProposal[] };

interface AutofillPanelProps {
  aiEnabled: boolean;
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
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (state.phase !== "loading") return;
    setStepIndex(0);
    const id = window.setInterval(() => setStepIndex((i) => Math.min(i + 1, LOADING_STEPS.length - 1)), 4500);
    return () => window.clearInterval(id);
  }, [state.phase]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = async (name: string, refresh = false) => {
    const trimmed = name.trim();
    if (trimmed.length < 3) {
      setState({ phase: "error", message: "Enter a vehicle name first, e.g. 2023 Porsche 911 GT3 RS." });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ phase: "loading" });
    setSelectedReview(new Set());

    try {
      const res = await fetch("/api/admin/ai/vehicle-autofill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleName: trimmed, refresh }),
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
      setState({ phase: "result", result, applied, review });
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

  return (
    <section
      aria-labelledby="autofill-heading"
      className="border border-edgeline-border bg-gradient-to-br from-edgeline-red/[0.07] via-transparent to-transparent p-4 sm:p-6"
    >
      <div className="flex items-center gap-2">
        <SparkleIcon className="h-4 w-4 text-edgeline-red" />
        <h2 id="autofill-heading" className="font-condensed text-sm uppercase tracking-wider text-edgeline-white">
          AI Listing Assistant
        </h2>
      </div>
      <p className="mt-1 font-body text-xs text-edgeline-white/50">
        Type the vehicle and let AI fill in factory specs and a description. Price, mileage, colours, condition and
        options are never filled — and nothing is saved until you press Save.
      </p>

      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          if (aiEnabled && !isLoading) run(vehicleName);
        }}
      >
        <div className="flex-1">
          <label htmlFor="ai-vehicle-name" className="block font-condensed text-xs uppercase tracking-wider text-edgeline-white/70">
            Vehicle Name
          </label>
          <input
            id="ai-vehicle-name"
            value={vehicleName}
            onChange={(e) => setVehicleName(e.target.value)}
            placeholder="2023 Porsche 911 GT3 RS"
            maxLength={100}
            autoComplete="off"
            disabled={isLoading}
            className="mt-2 w-full border border-edgeline-border bg-edgeline-black px-4 py-3 font-body text-edgeline-white placeholder:text-edgeline-white/30 focus:border-edgeline-red focus:outline-none disabled:opacity-60"
          />
        </div>
        <button
          type="submit"
          disabled={!aiEnabled || isLoading}
          aria-busy={isLoading}
          className="inline-flex items-center justify-center gap-2 bg-edgeline-red px-5 py-3 font-condensed text-sm uppercase tracking-wider text-edgeline-white transition-colors hover:bg-edgeline-red-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isLoading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-edgeline-white/30 border-t-edgeline-white" aria-hidden="true" />
          ) : (
            <SparkleIcon />
          )}
          {isLoading ? "Working…" : "Autofill with AI"}
        </button>
      </form>

      {!aiEnabled && (
        <p className="mt-3 font-body text-xs text-edgeline-white/50">
          AI autofill is turned off because no AI API key is configured (ANTHROPIC_API_KEY). Manual entry works as normal.
        </p>
      )}

      <div aria-live="polite" className="mt-4 space-y-4 empty:hidden">
        {state.phase === "loading" && (
          <div className="flex items-center gap-3 font-body text-sm text-edgeline-white/70">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-edgeline-red" aria-hidden="true" />
            {LOADING_STEPS[stepIndex]}
            <span className="text-edgeline-white/40">This can take up to a minute.</span>
          </div>
        )}

        {state.phase === "error" && (
          <p role="alert" className="border-l-2 border-edgeline-red bg-edgeline-red/10 px-4 py-3 font-body text-sm text-edgeline-white">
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
            onRegenerate={() => run(vehicleName, true)}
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
          <p className="font-body text-sm text-edgeline-white">
            Identified{" "}
            <strong className="font-semibold">
              {[result.identification!.year, result.identification!.make, result.identification!.model, result.identification!.trim]
                .filter(Boolean)
                .join(" ")}
            </strong>
            {result.identification!.generation ? ` (${result.identification!.generation})` : ""}
          </p>
          <span
            className={`px-2 py-0.5 font-condensed text-[11px] uppercase tracking-wider ${
              result.researched ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400"
            }`}
          >
            {result.researched ? `Sourced · ${verifiedCount}/${result.specs.length} specs verified` : "Unverified suggestions"}
          </span>
          {result.cached && (
            <span className="font-condensed text-[11px] uppercase tracking-wider text-edgeline-white/40">From cache</span>
          )}
        </div>
      ) : (
        <div className="border-l-2 border-amber-500 bg-amber-500/10 px-4 py-3">
          <p className="font-condensed text-xs uppercase tracking-wider text-amber-400">
            {result.status === "ambiguous"
              ? "Which version is it?"
              : result.status === "invalid"
                ? "That vehicle doesn't appear to exist"
                : "Couldn't identify the vehicle"}
          </p>
          {result.message && <p className="mt-1 font-body text-sm text-edgeline-white/80">{result.message}</p>}
        </div>
      )}

      {result.alternatives.length > 0 && (
        <div>
          <p className="font-condensed text-xs uppercase tracking-wider text-edgeline-white/50">
            {identified ? "Other possible matches" : "Did you mean"}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {result.alternatives.map((alt) => (
              <button
                key={alt.vehicleName}
                type="button"
                onClick={() => onPickAlternative(alt.vehicleName)}
                title={alt.reason}
                className="border border-edgeline-border px-3 py-2 text-left font-body text-xs text-edgeline-white/80 transition-colors hover:border-edgeline-red hover:text-edgeline-white"
              >
                {alt.vehicleName}
                {alt.label && alt.label !== alt.vehicleName && (
                  <span className="ml-1 text-edgeline-white/40">· {alt.label}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {identified && (
        <p className="font-body text-xs text-edgeline-white/60">
          {applied.length > 0
            ? `Filled ${applied.length} field${applied.length === 1 ? "" : "s"} (highlighted below). Review everything before saving.`
            : "No empty fields to fill — your existing entries were kept."}
        </p>
      )}

      {result.warnings.length > 0 && (
        <ul className="space-y-1 border-l-2 border-amber-500/60 pl-3 font-body text-xs text-amber-200/90">
          {result.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {result.conflicts.length > 0 && (
        <div className="font-body text-xs text-edgeline-white/70">
          <p className="font-condensed uppercase tracking-wider text-amber-400">Sources disagree</p>
          <ul className="mt-1 space-y-1">
            {result.conflicts.map((c) => (
              <li key={c.field}>
                <span className="text-edgeline-white">{conflictLabel(c.field)}:</span> {c.values.join(" vs ")}
                {c.note ? ` — ${c.note}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {review.length > 0 && (
        <div className="border border-edgeline-border p-4">
          <p className="font-condensed text-xs uppercase tracking-wider text-edgeline-white">
            You already filled these — replace any?
          </p>
          <ul className="mt-3 space-y-2">
            {review.map((p) => {
              const checked = selectedReview.has(p.target);
              return (
                <li key={p.target}>
                  <label className="flex cursor-pointer items-start gap-3 font-body text-xs text-edgeline-white/80">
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
                      <span className="text-edgeline-white">{p.label}:</span>{" "}
                      <span className="text-edgeline-white/40 line-through">{truncate(p.current)}</span>{" "}
                      → {truncate(p.suggested)}
                      {p.target.startsWith("spec:") && (
                        <span className={p.verified ? "text-emerald-400" : "text-amber-400"}>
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
          <button
            type="button"
            onClick={onApplyReview}
            disabled={selectedReview.size === 0}
            className="mt-3 border border-edgeline-white/30 px-4 py-2 font-condensed text-xs uppercase tracking-wider text-edgeline-white transition-colors hover:border-edgeline-red hover:text-edgeline-red disabled:cursor-not-allowed disabled:opacity-40"
          >
            Replace selected
          </button>
        </div>
      )}

      {result.standardFeatures.length > 0 && (
        <details className="font-body text-xs text-edgeline-white/70">
          <summary className="cursor-pointer font-condensed uppercase tracking-wider text-edgeline-white/60">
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
        <details className="font-body text-xs text-edgeline-white/70">
          <summary className="cursor-pointer font-condensed uppercase tracking-wider text-edgeline-white/60">
            Sources ({result.sources.length})
          </summary>
          <ul className="mt-2 space-y-1">
            {result.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="underline decoration-edgeline-white/30 hover:text-edgeline-red">
                  {s.title || s.url}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="flex flex-wrap items-center gap-4 border-t border-edgeline-border pt-3">
        {canUndo && (
          <button
            type="button"
            onClick={onUndo}
            className="font-condensed text-xs uppercase tracking-wider text-edgeline-white/70 hover:text-edgeline-red"
          >
            ↺ Undo autofill
          </button>
        )}
        <button
          type="button"
          onClick={onRegenerate}
          className="font-condensed text-xs uppercase tracking-wider text-edgeline-white/70 hover:text-edgeline-red"
        >
          Regenerate
        </button>
        <label className="flex items-center gap-2 font-body text-xs text-edgeline-white/60">
          <input
            type="checkbox"
            checked={replaceAiFields}
            onChange={(e) => setReplaceAiFields(e.target.checked)}
            className="h-3.5 w-3.5 accent-edgeline-red"
          />
          On regenerate, refresh fields AI filled earlier
        </label>
      </div>
    </div>
  );
}
