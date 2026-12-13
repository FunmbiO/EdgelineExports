import { test } from "node:test";
import assert from "node:assert/strict";
import { autofillCacheKeys, generateAutofill, generateAutofillWithFallback, parseAutofillMode } from "@/lib/ai/vehicle-autofill";
import { AiError } from "@/lib/ai/errors";
import { emptyUsage, type AiProvider } from "@/lib/ai/provider";
import {
  AUTOFILL_JSON_SCHEMA,
  autofillModelOutputSchema,
  buildAutofillResult,
  cacheKeyForVehicleName,
  isPlausibleModelYear,
  normalizeSpecValue,
  parseLeadingYear,
  sanitizeDescription,
  vehicleNameSchema,
  type AutofillModelOutput,
} from "@/lib/ai/vehicle-autofill-schema";
import { applyProposals, buildProposals, type AutofillableValues } from "@/lib/ai/apply-autofill";

const NOW = new Date("2026-12-08T00:00:00Z");

function modelOutput(overrides: Partial<AutofillModelOutput> = {}): AutofillModelOutput {
  return {
    status: "identified",
    message: null,
    identification: { year: 2023, make: "Porsche", model: "911", trim: "GT3 RS", generation: "992" },
    alternatives: [],
    fields: [
      { field: "horsepower", value: "518 hp", confidence: "high", sourceUrls: ["https://newsroom.porsche.com/gt3rs"] },
      { field: "torque", value: "342", confidence: "high", sourceUrls: ["https://made-up.example.com/fake"] },
      { field: "drivetrain", value: "Rear-wheel drive", confidence: "high", sourceUrls: [] },
    ],
    description: "The 911 GT3 RS is a focused, naturally aspirated track car. ".repeat(12),
    standardFeatures: ["Carbon-fibre roof"],
    warnings: [],
    conflicts: [],
    ...overrides,
  };
}

const SOURCES = [{ url: "https://newsroom.porsche.com/gt3rs", title: "Porsche Newsroom" }];

test("vehicle name validation trims, collapses whitespace and rejects junk", () => {
  assert.equal(vehicleNameSchema.parse("  2018  Lamborghini   Huracán Performante "), "2018 Lamborghini Huracán Performante");
  assert.equal(vehicleNameSchema.safeParse("ab").success, false);
  assert.equal(vehicleNameSchema.safeParse("<script>alert(1)</script>").success, false);
  assert.equal(vehicleNameSchema.safeParse("x".repeat(120)).success, false);
});

test("leading year parsing and plausibility", () => {
  assert.equal(parseLeadingYear("2023 Porsche 911"), 2023);
  assert.equal(parseLeadingYear("Porsche 911 2023"), null);
  assert.equal(isPlausibleModelYear(2028, NOW), true);
  assert.equal(isPlausibleModelYear(2029, NOW), false);
  assert.equal(isPlausibleModelYear(1850, NOW), false);
});

test("cache keys ignore case, accents and punctuation", () => {
  assert.equal(cacheKeyForVehicleName("2018 Lamborghini Huracán"), cacheKeyForVehicleName("2018  lamborghini huracan!"));
});

test("spec values are normalised to the site's unit conventions", () => {
  assert.equal(normalizeSpecValue("horsepower", "518"), "518 hp");
  assert.equal(normalizeSpecValue("horsepower", "380 kW (518 bhp)"), "518 hp");
  assert.equal(normalizeSpecValue("torque", "342 lb-ft"), "342 lb-ft");
  assert.equal(normalizeSpecValue("topSpeed", "184"), "296 km/h (184 mph)", "a bare number is read as mph");
  assert.equal(normalizeSpecValue("topSpeed", "184 mph"), "296 km/h (184 mph)");
  assert.equal(normalizeSpecValue("topSpeed", "296 km/h"), "296 km/h (184 mph)");
  assert.equal(normalizeSpecValue("topSpeed", "296 km/h (184 mph)"), "296 km/h (184 mph)");
  assert.equal(normalizeSpecValue("topSpeed", "155 mph (limited)"), "249 km/h (155 mph)");
  assert.equal(normalizeSpecValue("topSpeed", "electronically limited"), "electronically limited");
  assert.equal(normalizeSpecValue("zeroToSixty", "3.0 seconds"), "3.0s");
  assert.equal(normalizeSpecValue("drivetrain", "All-wheel drive"), "AWD");
  assert.equal(normalizeSpecValue("doors", "2-door"), "2");
  assert.equal(normalizeSpecValue("engine", "N/A"), null);
});

test("the structured-output schema stays small enough for Anthropic to compile", () => {
  // Anthropic compiles this schema into a grammar and rejects it with
  // "compiled grammar is too large" when it is too branchy (it was, with one
  // nullable object per specification). Keep unions and size well below that.
  const json = JSON.stringify(AUTOFILL_JSON_SCHEMA);
  const unions = (json.match(/"anyOf"/g) ?? []).length;
  assert.ok(unions <= 5, `${unions} anyOf unions`);
  assert.ok(json.length < 2600, `schema is ${json.length} characters`);
  const fields = (AUTOFILL_JSON_SCHEMA.properties as Record<string, { type: string }>).fields;
  assert.equal(fields.type, "array", "spec fields are one repeated item, not one object per field");
});

test("a specification the model leaves out is simply missing from the result", () => {
  const output = modelOutput({ fields: [{ field: "horsepower", value: "518", confidence: "high", sourceUrls: [] }] });
  const result = buildAutofillResult(output, { verifiedSources: SOURCES, researched: true, model: "m", now: NOW });
  assert.deepEqual(result.specs.map((spec) => spec.key), ["horsepower"]);
  assert.equal(result.specs[0].value, "518 hp");
});

test("model output schema rejects malformed data", () => {
  assert.equal(autofillModelOutputSchema.safeParse({ status: "identified" }).success, false);
  assert.equal(autofillModelOutputSchema.safeParse(modelOutput()).success, true);
});

test("only sources returned by live search survive; others are dropped", () => {
  const result = buildAutofillResult(modelOutput(), { verifiedSources: SOURCES, researched: true, model: "m", now: NOW });
  const hp = result.specs.find((s) => s.key === "horsepower")!;
  const torque = result.specs.find((s) => s.key === "torque")!;
  assert.equal(hp.verified, true);
  assert.deepEqual(hp.sources.map((s) => s.url), ["https://newsroom.porsche.com/gt3rs"]);
  assert.equal(torque.verified, false, "fabricated URL must not verify a field");
  assert.equal(torque.sources.length, 0);
  assert.equal(torque.value, "342 lb-ft");
  assert.deepEqual(result.sources.map((s) => s.url), ["https://newsroom.porsche.com/gt3rs"]);
});

test("without research every field is unverified and a warning is shown", () => {
  const result = buildAutofillResult(modelOutput(), { verifiedSources: SOURCES, researched: false, model: "m", now: NOW });
  assert.ok(result.specs.every((s) => !s.verified));
  assert.match(result.warnings[0], /unverified/i);
});

test("an impossible identified year is downgraded to invalid with no specs", () => {
  const output = modelOutput({ identification: { year: 2031, make: "Porsche", model: "911", trim: null, generation: null } });
  const result = buildAutofillResult(output, { verifiedSources: SOURCES, researched: true, model: "m", now: NOW });
  assert.equal(result.status, "invalid");
  assert.equal(result.identification, null);
  assert.equal(result.specs.length, 0);
});

test("invalid/ambiguous results carry alternatives but never specs or description", () => {
  const output = modelOutput({
    status: "invalid",
    message: "The Huracán was introduced for the 2015 model year.",
    identification: null,
    alternatives: [{ label: "First model year", vehicleName: "2015 Lamborghini Huracán LP 610-4", reason: "Launch year" }],
  });
  const result = buildAutofillResult(output, { verifiedSources: SOURCES, researched: true, model: "m", now: NOW });
  assert.equal(result.status, "invalid");
  assert.equal(result.specs.length, 0);
  assert.equal(result.description, null);
  assert.equal(result.alternatives[0].vehicleName, "2015 Lamborghini Huracán LP 610-4");
});

test("descriptions are stripped of markup", () => {
  assert.equal(sanitizeDescription("<b>Fast</b> car<script>x</script>"), "Fast carx");
});

function emptyForm(): AutofillableValues {
  return { year: "", make: "", model: "", trim: "", description: "", specs: {} };
}

test("autofill fills empty fields and never overwrites manual entries", () => {
  const result = buildAutofillResult(modelOutput(), { verifiedSources: SOURCES, researched: true, model: "m", now: NOW });
  const values = { ...emptyForm(), make: "Porsche", specs: { horsepower: "502 hp" } };
  const proposals = buildProposals(values, result, new Set(), { replaceAiFields: true });

  assert.equal(proposals.find((p) => p.target === "make"), undefined, "identical value is skipped");
  assert.equal(proposals.find((p) => p.target === "spec:horsepower")?.kind, "review");
  assert.equal(proposals.find((p) => p.target === "model")?.kind, "fill");

  const autoApplied = applyProposals(values, proposals.filter((p) => p.kind !== "review"));
  assert.equal(autoApplied.specs.horsepower, "502 hp", "manual value kept");
  assert.equal(autoApplied.model, "911");
  assert.equal(autoApplied.trim, "GT3 RS");
});

test("regeneration refreshes untouched AI-filled fields only when enabled", () => {
  const result = buildAutofillResult(modelOutput(), { verifiedSources: SOURCES, researched: true, model: "m", now: NOW });
  const values = { ...emptyForm(), specs: { horsepower: "500 hp" } };
  const aiFilled = new Set(["spec:horsepower"] as const);

  const refresh = buildProposals(values, result, aiFilled, { replaceAiFields: true });
  assert.equal(refresh.find((p) => p.target === "spec:horsepower")?.kind, "replace-ai");

  const keep = buildProposals(values, result, aiFilled, { replaceAiFields: false });
  assert.equal(keep.find((p) => p.target === "spec:horsepower"), undefined);
});

// ------------------------------------------------------------------
// Quick vs verified mode
// ------------------------------------------------------------------

function fakeProvider(calls: string[], output: AutofillModelOutput = modelOutput()): AiProvider {
  return {
    name: "fake",
    model: "fake-model",
    supportsWebResearch: true,
    async research(input) {
      calls.push(`research:${input.maxSearches}:${input.effort}`);
      return { text: "brief", sources: SOURCES, usage: { inputTokens: 10, outputTokens: 5, webSearches: 2 } };
    },
    async generateJson(input) {
      calls.push(`json:${input.maxTokens}`);
      return { data: output, usage: { inputTokens: 3, outputTokens: 4, webSearches: 0 } };
    },
  };
}

test("the prompts insist on 0-60 and top speed, in km/h with mph", async () => {
  const systems: string[] = [];
  const provider = fakeProvider([]);
  const original = provider.generateJson.bind(provider);
  provider.generateJson = async (input) => {
    systems.push(input.system);
    return original(input);
  };
  const researchSystems: string[] = [];
  const researchOriginal = provider.research.bind(provider);
  provider.research = async (input) => {
    researchSystems.push(input.system);
    return researchOriginal(input);
  };
  await generateAutofill({ provider, vehicleName: "2023 Porsche 911 GT3 RS", mode: "verified", today: "2026-12-10", tally: { usage: emptyUsage() } });
  assert.match(systems[0], /zeroToSixty and topSpeed: whenever status is "identified", always include both/);
  assert.match(systems[0], /296 km\/h \(184 mph\)/);
  assert.match(researchSystems[0], /Always report both 0-60 mph and top speed/);
});

test("quick mode never researches and marks every spec unverified", async () => {
  const calls: string[] = [];
  const tally = { usage: emptyUsage() };
  const result = await generateAutofill({ provider: fakeProvider(calls), vehicleName: "2023 Porsche 911 GT3 RS", mode: "quick", today: "2026-12-10", tally });

  assert.deepEqual(calls, ["json:4000"]);
  assert.equal(result.researched, false);
  assert.ok(result.specs.length > 0 && result.specs.every((spec) => !spec.verified));
  assert.match(result.warnings[0], /quick fill/i);
});

test("verified mode researches with a small search budget, then extracts", async () => {
  const calls: string[] = [];
  const tally = { usage: emptyUsage() };
  const result = await generateAutofill({ provider: fakeProvider(calls), vehicleName: "2023 Porsche 911 GT3 RS", mode: "verified", today: "2026-12-10", tally });

  assert.deepEqual(calls, ["research:3:low", "json:6000"]);
  assert.equal(result.researched, true);
  assert.equal(result.specs.find((spec) => spec.key === "horsepower")?.verified, true);
  assert.equal(tally.usage.webSearches, 2, "usage from both steps is counted");
});

test("the mode defaults to quick and unknown values are rejected", () => {
  assert.equal(parseAutofillMode(undefined), "quick");
  assert.equal(parseAutofillMode("quick"), "quick");
  assert.equal(parseAutofillMode("verified"), "verified");
  assert.equal(parseAutofillMode("deep"), null);
  assert.equal(parseAutofillMode(true), null);
});

test("a quick request may reuse a verified answer, never the other way round", () => {
  const models = { quick: "cheap", verified: "main" };
  const quick = autofillCacheKeys("quick", models, "2023 Porsche 911 GT3 RS");
  const verified = autofillCacheKeys("verified", models, "2023 Porsche 911 GT3 RS");
  assert.deepEqual(quick.read, [verified.write, quick.write]);
  assert.deepEqual(verified.read, [verified.write]);
  assert.notEqual(quick.write, verified.write);
  assert.match(quick.write, /:cheap:quick:/, "quick answers are keyed by the cheap model");
  assert.match(verified.write, /:main:verified:/, "verified answers are keyed by the main model");
});

function failingProvider(model: string, code: "provider_unavailable" | "invalid_response" | "refused" | "timeout", calls: string[]): AiProvider {
  return {
    name: "fake",
    model,
    supportsWebResearch: false,
    async research() {
      throw new Error("not used");
    },
    async generateJson() {
      calls.push(model);
      throw new AiError(code, "boom");
    },
  };
}

test("the cheap model's provider errors are retried once on the main model", async () => {
  for (const code of ["provider_unavailable", "invalid_response"] as const) {
    const calls: string[] = [];
    const main = fakeProvider(calls);
    const cheap = failingProvider("cheap", code, calls);
    const { provider, result } = await generateAutofillWithFallback({
      provider: cheap,
      fallback: main,
      vehicleName: "2023 Porsche 911 GT3 RS",
      mode: "quick",
      today: "2026-12-10",
      tally: { usage: emptyUsage() },
    });
    assert.equal(provider, main, `${code}: result comes from the main model`);
    assert.equal(result.status, "identified");
    assert.deepEqual(calls, ["cheap", "json:4000"]);
  }
});

test("errors the main model couldn't fix are not retried", async () => {
  for (const code of ["refused", "timeout"] as const) {
    const calls: string[] = [];
    await assert.rejects(
      generateAutofillWithFallback({
        provider: failingProvider("cheap", code, calls),
        fallback: fakeProvider(calls),
        vehicleName: "2023 Porsche 911 GT3 RS",
        mode: "quick",
        today: "2026-12-10",
        tally: { usage: emptyUsage() },
      }),
      (err: unknown) => err instanceof AiError && err.code === code,
    );
    assert.deepEqual(calls, ["cheap"], `${code}: no second call`);
  }
});

test("no retry when there is no different fallback model", async () => {
  const calls: string[] = [];
  const same = failingProvider("fake-model", "provider_unavailable", calls);
  await assert.rejects(
    generateAutofillWithFallback({
      provider: same,
      fallback: same,
      vehicleName: "2023 Porsche 911 GT3 RS",
      mode: "quick",
      today: "2026-12-10",
      tally: { usage: emptyUsage() },
    }),
  );
  assert.equal(calls.length, 1);
});
