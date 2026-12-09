import { test } from "node:test";
import assert from "node:assert/strict";
import { CONSENT_KEY, readConsent, writeConsent } from "../lib/consent";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

test("a first-time visitor has not answered", () => {
  assert.equal(readConsent(memoryStorage()), null);
});

test("accepting and declining are remembered", () => {
  const storage = memoryStorage();
  writeConsent("granted", storage);
  assert.equal(readConsent(storage), "granted");
  writeConsent("denied", storage);
  assert.equal(readConsent(storage), "denied");
});

test("an unrecognised stored value counts as no answer", () => {
  assert.equal(readConsent(memoryStorage({ [CONSENT_KEY]: "yes" })), null);
});

test("blocked storage never throws and never counts as consent", () => {
  const blocked = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };
  assert.equal(readConsent(blocked), null);
  assert.doesNotThrow(() => writeConsent("granted", blocked));
  assert.equal(readConsent(undefined), null);
});
