import type { AutofillResult, Confidence, SourceLink } from "@/lib/ai/vehicle-autofill-schema";
import { SPEC_FIELDS, type SpecKey } from "@/lib/vehicle-specs";

export interface AutofillableValues {
  year: string;
  make: string;
  model: string;
  trim: string;
  description: string;
  specs: Partial<Record<SpecKey, string>>;
}

export type AutofillTarget = "year" | "make" | "model" | "trim" | "description" | `spec:${SpecKey}`;

export type ProposalKind = "fill" | "replace-ai" | "review";

export interface AutofillProposal {
  target: AutofillTarget;
  label: string;
  current: string;
  suggested: string;
  kind: ProposalKind;
  verified: boolean;
  confidence: Confidence | null;
  sources: SourceLink[];
}

const BASE_LABELS: Record<"year" | "make" | "model" | "trim" | "description", string> = {
  year: "Year",
  make: "Make",
  model: "Model",
  trim: "Trim",
  description: "Description",
};

export function targetLabel(target: AutofillTarget): string {
  if (target.startsWith("spec:")) {
    const key = target.slice(5);
    return SPEC_FIELDS.find((f) => f.key === key)?.label ?? key;
  }
  return BASE_LABELS[target as keyof typeof BASE_LABELS];
}

export function readTarget(values: AutofillableValues, target: AutofillTarget): string {
  if (target.startsWith("spec:")) return values.specs[target.slice(5) as SpecKey] ?? "";
  return values[target as keyof Omit<AutofillableValues, "specs">] ?? "";
}

export function writeTarget(values: AutofillableValues, target: AutofillTarget, value: string): AutofillableValues {
  if (target.startsWith("spec:")) {
    return { ...values, specs: { ...values.specs, [target.slice(5)]: value } };
  }
  return { ...values, [target]: value };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * What autofill would change. Empty fields are "fill"; fields autofill set
 * earlier (and the admin hasn't edited since) are "replace-ai" when
 * replaceAiFields is on; anything the admin typed is only ever "review".
 */
export function buildProposals(
  values: AutofillableValues,
  result: AutofillResult,
  aiFilled: ReadonlySet<AutofillTarget>,
  { replaceAiFields }: { replaceAiFields: boolean },
): AutofillProposal[] {
  if (result.status !== "identified" || !result.identification) return [];

  const candidates: Omit<AutofillProposal, "current" | "kind" | "label">[] = [];
  const id = result.identification;
  const identityVerified = result.researched && result.sources.length > 0;
  const identity = (target: AutofillTarget, suggested: string) =>
    candidates.push({ target, suggested, verified: identityVerified, confidence: null, sources: [] });

  identity("year", String(id.year));
  identity("make", id.make);
  identity("model", id.model);
  if (id.trim) identity("trim", id.trim);

  for (const spec of result.specs) {
    candidates.push({
      target: `spec:${spec.key}`,
      suggested: spec.value,
      verified: spec.verified,
      confidence: spec.confidence,
      sources: spec.sources,
    });
  }

  if (result.description) {
    candidates.push({ target: "description", suggested: result.description, verified: false, confidence: null, sources: [] });
  }

  const proposals: AutofillProposal[] = [];
  for (const candidate of candidates) {
    const current = readTarget(values, candidate.target);
    if (current.trim() && same(current, candidate.suggested)) continue;

    let kind: ProposalKind;
    if (!current.trim()) kind = "fill";
    else if (aiFilled.has(candidate.target)) {
      if (!replaceAiFields) continue;
      kind = "replace-ai";
    } else kind = "review";

    proposals.push({ ...candidate, current, kind, label: targetLabel(candidate.target) });
  }
  return proposals;
}

export function applyProposals(values: AutofillableValues, proposals: AutofillProposal[]): AutofillableValues {
  return proposals.reduce((acc, proposal) => writeTarget(acc, proposal.target, proposal.suggested), values);
}
