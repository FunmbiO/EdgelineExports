import { test } from "node:test";
import assert from "node:assert/strict";
import { isRangeNotSatisfiable } from "@/lib/postgrest";

test("a page past the last row is recognised, other errors are not", () => {
  assert.equal(isRangeNotSatisfiable({ code: "PGRST103" }), true);
  assert.equal(isRangeNotSatisfiable({ code: "PGRST301" }), false);
  assert.equal(isRangeNotSatisfiable({}), false);
  assert.equal(isRangeNotSatisfiable(null), false);
  assert.equal(isRangeNotSatisfiable(undefined), false);
});
