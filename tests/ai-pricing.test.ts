import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_MONTHLY_BUDGET_USD,
  estimateCostUsd,
  isOverBudget,
  parseMonthlyBudget,
  priceFor,
} from "@/lib/ai/pricing";

const cents = (usd: number) => Math.round(usd * 100) / 100;

test("the earlier Opus + web search runs come to about $2.27", () => {
  // Real figures from ai_requests: 3 Opus requests that ended in errors or
  // successes before the speed-up, 23 searches in total.
  const usd = estimateCostUsd([
    { model: "claude-opus-5-5", input_tokens: 173_046, output_tokens: 11_112, web_searches: 9 },
    { model: "claude-opus-5-5", input_tokens: 90_172, output_tokens: 4_048, web_searches: 5 },
    { model: "claude-opus-5-5", input_tokens: 131_417, output_tokens: 8_009, web_searches: 9 },
  ]);
  assert.equal(cents(usd), 2.27);
});

test("a quick fill is about 1.4 cents on Sonnet and under a tenth of a cent on Haiku", () => {
  const row = { input_tokens: 2_281, output_tokens: 951, web_searches: 0 };
  const sonnet = estimateCostUsd([{ model: "claude-sonnet-5-5", ...row }]);
  const haiku = estimateCostUsd([{ model: "claude-haiku-5-5", ...row }]);
  assert.ok(Math.abs(sonnet - 0.0141) < 0.0002, `sonnet ${sonnet}`);
  assert.ok(haiku < 0.001, `haiku ${haiku}`);
  assert.ok(sonnet / haiku > 15, "Haiku is roughly 20 times cheaper");
});

test("missing token counts count as zero and web searches are charged", () => {
  assert.equal(estimateCostUsd([{ model: "claude-haiku-5-5", input_tokens: null, output_tokens: null, web_searches: null }]), 0);
  assert.equal(cents(estimateCostUsd([{ model: "claude-haiku-5-5", input_tokens: 0, output_tokens: 0, web_searches: 3 }])), 0.03);
});

test("an unknown model is priced above every known one so the cap errs on the safe side", () => {
  const unknown = priceFor("some-future-model");
  for (const model of ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]) {
    assert.ok(unknown.inputPerMTok > priceFor(model).inputPerMTok);
    assert.ok(unknown.outputPerMTok > priceFor(model).outputPerMTok);
  }
  assert.equal(priceFor(null), unknown);
});

test("the monthly cap defaults to $10, can be set, and can be turned off", () => {
  assert.equal(DEFAULT_MONTHLY_BUDGET_USD, 10);
  assert.equal(parseMonthlyBudget(undefined), 10);
  assert.equal(parseMonthlyBudget(""), 10);
  assert.equal(parseMonthlyBudget("25"), 25);
  assert.equal(parseMonthlyBudget("$7.50"), 7.5);
  assert.equal(parseMonthlyBudget("off"), null);
  assert.equal(parseMonthlyBudget("None"), null);
  assert.equal(parseMonthlyBudget("0"), null);
  assert.equal(parseMonthlyBudget("lots"), 10, "junk falls back to the default rather than removing the cap");
  assert.equal(parseMonthlyBudget("-5"), 10);
});

test("spending stops at the cap, and never with no cap", () => {
  assert.equal(isOverBudget(9.99, 10), false);
  assert.equal(isOverBudget(10, 10), true);
  assert.equal(isOverBudget(250, null), false);
});
