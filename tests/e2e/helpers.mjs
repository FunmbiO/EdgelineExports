// Shared helpers for the end-to-end suite (run through tests/e2e/run.mjs).

import fs from "node:fs";
import { createRequire } from "node:module";
import playwright from "playwright";
import { TEST_ADMIN } from "./seed.mjs";

export const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3410";
export const MOCK_URL = process.env.E2E_MOCK_URL ?? "http://127.0.0.1:54329";
export const BROWSERS = (process.env.E2E_BROWSERS ?? "chromium").split(",").map((b) => b.trim()).filter(Boolean);

/** Every viewport the layout must hold up at, phones through desktop. */
export const VIEWPORTS = [
  [320, 568],
  [375, 667],
  [390, 844],
  [393, 852],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
].map(([width, height]) => ({ width, height }));

export const VEHICLE_ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export async function launch(name) {
  const type = playwright[name];
  if (!type) throw new Error(`Unknown browser "${name}"`);
  const options = name === "chromium" && process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {};
  return type.launch(options);
}

/** A context that skips the once-per-session brand intro. */
export async function newContext(browser, options = {}) {
  const context = await browser.newContext({ reducedMotion: "reduce", ...options });
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem("edgeline-intro", "seen");
    } catch {
      // storage blocked: the intro simply plays
    }
  });
  return context;
}

export async function resetDb() {
  const res = await fetch(`${MOCK_URL}/__reset`, { method: "POST" });
  if (!res.ok) throw new Error(`mock reset failed: ${res.status}`);
}

export async function readDb() {
  return (await fetch(`${MOCK_URL}/__db`)).json();
}

/** Replaces one table in the mock database. */
export async function setTable(table, rows) {
  const res = await fetch(`${MOCK_URL}/__set`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ table, rows }) });
  if (!res.ok) throw new Error(`mock set failed: ${res.status}`);
}

/** Storage keys ("bucket/path") held by the mock. */
export async function storedFiles() {
  return (await fetch(`${MOCK_URL}/__files`)).json();
}

/** Emails the app sent (captured by the mock's Resend endpoint). */
export async function outbox() {
  return (await fetch(`${MOCK_URL}/__outbox`)).json();
}

/** Polls the outbox until an email matches, since sending happens after the response. */
export async function waitForEmail(match, timeoutMs = 10_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const found = (await outbox()).filter(match);
    if (found.length) return found;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("expected email was not sent");
}

export async function goto(page, path) {
  // The dev overlay or a slow first compile can abort a navigation; retry once.
  try {
    return await page.goto(BASE_URL + path, { waitUntil: "load" });
  } catch {
    return page.goto(BASE_URL + path, { waitUntil: "load" });
  }
}

export async function login(page, next = "/admin/inventory") {
  await goto(page, `/admin/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel(/email/i).fill(TEST_ADMIN.email);
  await page.getByLabel("Password", { exact: true }).fill(TEST_ADMIN.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL((url) => url.pathname === next.split("?")[0]);
}

/**
 * Returns null when the page fits its viewport horizontally, otherwise a
 * description of the widest offenders. Content inside its own horizontal
 * scroller (galleries, tab strips) is clipped by that scroller and does not
 * widen the page, so only the document's scroll width counts.
 */
export async function horizontalOverflow(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    if (doc.scrollWidth <= doc.clientWidth) return null;
    const offenders = [...document.querySelectorAll("body *")]
      .filter((el) => el.getBoundingClientRect().right > doc.clientWidth + 1)
      .slice(0, 3)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 50)}`);
    return `scrollWidth ${doc.scrollWidth} > ${doc.clientWidth}: ${offenders.join(" | ")}`;
  });
}

/** True when the element's box sits fully inside the viewport. */
export async function inViewport(locator) {
  const box = await locator.boundingBox();
  const size = locator.page().viewportSize();
  return Boolean(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width + 0.5 && box.y + box.height <= size.height + 0.5);
}

/** Width and height from a JPEG's start-of-frame marker. */
export function jpegSize(buffer) {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) throw new Error("not a JPEG");
  let i = 2;
  while (i < buffer.length) {
    if (buffer[i] !== 0xff) {
      i++;
      continue;
    }
    const marker = buffer[i + 1];
    const length = buffer.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { height: buffer.readUInt16BE(i + 5), width: buffer.readUInt16BE(i + 7) };
    i += 2 + length;
  }
  throw new Error("no SOF marker");
}

export async function downloadBuffer(download) {
  const file = await download.path();
  return fs.readFileSync(file);
}

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

/** axe-core WCAG 2.0–2.2 A/AA (+ best practice) violations on the current page. */
export async function axeViolations(page) {
  // Let entrance animations finish: mid-fade text has misleading contrast.
  await page.evaluate(() =>
    Promise.race([
      Promise.all(
        document
          .getAnimations()
          .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime))
          .map((a) => a.finished.catch(() => {})),
      ),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]),
  );
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const result = await axe.run(document, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
    });
    return result.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(", ")}`);
  });
}
