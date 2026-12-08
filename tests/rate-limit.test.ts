import { test } from "node:test";
import assert from "node:assert/strict";
import { withinRateLimits } from "../lib/rate-limit";

const now = Date.parse("2026-12-08T12:00:00Z");
const minutesAgo = (...m: number[]) => m.map((x) => new Date(now - x * 60_000).toISOString());

test("a keen buyer submitting several forms is not blocked", () => {
  assert.equal(withinRateLimits(minutesAgo(1, 2, 3, 4, 5), now), true); // 5 in 10 minutes
});

test("a burst from one IP is stopped", () => {
  assert.equal(withinRateLimits(minutesAgo(1, 2, 3, 4, 5, 6), now), false); // 6 in 10 minutes
});

test("a slow drip is stopped by the hourly limit", () => {
  const nineteen = Array.from({ length: 19 }, (_, i) => 3 * i + 2); // 2–56 min ago, never 6 in any 10 minutes
  assert.equal(withinRateLimits(minutesAgo(...nineteen), now), true);
  assert.equal(withinRateLimits(minutesAgo(...nineteen, 59), now), false); // the 20th within the hour
});

test("old submissions don't count", () => {
  assert.equal(withinRateLimits(minutesAgo(61, 62, 63, 64, 65, 66, 67), now), true);
});
