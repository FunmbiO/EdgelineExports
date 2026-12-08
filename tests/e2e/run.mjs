// End-to-end runner: starts the in-memory Supabase mock, builds and starts
// the app against it, runs every tests/e2e/*.e2e.mjs file with node:test,
// then shuts everything down. Nothing touches the real Supabase project.
//
//   npm run test:e2e
//
// Options (environment variables):
//   E2E_BROWSERS=chromium,webkit,firefox   engines to run (default chromium;
//                                          each must be installed for Playwright)
//   E2E_SKIP_BUILD=1                       reuse the last .next-e2e build
//   E2E_ONLY=public                        run only files whose name matches
//   PW_CHROMIUM_PATH=/path/to/chromium     use a specific Chromium binary

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeFixtures } from "./make-fixtures.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const MOCK_PORT = Number(process.env.MOCK_SUPABASE_PORT ?? 54329);
const APP_PORT = Number(process.env.E2E_APP_PORT ?? 3410);
const MOCK_URL = `http://127.0.0.1:${MOCK_PORT}`;
const BASE_URL = `http://localhost:${APP_PORT}`;

const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: MOCK_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-test-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-test-key",
  NEXT_PUBLIC_SITE_URL: BASE_URL,
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_DIST_DIR: ".next-e2e",
  E2E_BASE_URL: BASE_URL,
  E2E_MOCK_URL: MOCK_URL,
};
// Keep test builds free of analytics and real provider keys.
for (const key of ["VERCEL", "ANTHROPIC_API_KEY", "RESEND_API_KEY", "RESEND_BASE_URL", "ADMIN_EMAILS", "NEXT_PUBLIC_GA_MEASUREMENT_ID"]) delete env[key];
// Emails go to the mock's Resend endpoint, so tests can read what was sent.
Object.assign(env, { RESEND_API_KEY: "re_test_key", RESEND_BASE_URL: MOCK_URL, RESEND_FROM_EMAIL: "leads@edgeline.test", EDGELINE_TEAM_EMAIL: "inbox@edgeline.test" });
if (!env.PW_CHROMIUM_PATH && fs.existsSync("/opt/pw-browsers/chromium")) env.PW_CHROMIUM_PATH = "/opt/pw-browsers/chromium";
if (env.PW_CHROMIUM_PATH) process.env.PW_CHROMIUM_PATH = env.PW_CHROMIUM_PATH; // used by makeFixtures

const NEXT_BIN = path.join(root, "node_modules", "next", "dist", "bin", "next");

const children = [];
function start(cmd, args, name) {
  // Own process group, so shutdown also stops grandchildren (next start
  // forks a separate server process).
  const child = spawn(cmd, args, { cwd: root, env, stdio: ["ignore", "pipe", "pipe"], detached: true });
  const log = fs.createWriteStream(path.join(root, "test-results", `${name}.log`));
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  children.push(child);
  return child;
}

function run(cmd, args) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd: root, env, stdio: "inherit" });
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

async function waitFor(url, label, timeoutMs = 60_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`${label} did not start at ${url} (see test-results/*.log)`);
}

function stopAll() {
  for (const child of children) {
    if (child.exitCode !== null) continue;
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill("SIGTERM");
    }
  }
}

async function assertPortFree(url, label) {
  try {
    await fetch(url);
  } catch {
    return; // nothing listening: good
  }
  throw new Error(`${label} port is already in use (${url}). Stop the other process first.`);
}
process.on("SIGINT", () => {
  stopAll();
  process.exit(130);
});

let code = 1;
try {
  fs.mkdirSync(path.join(root, "test-results"), { recursive: true });
  await assertPortFree(`${MOCK_URL}/__health`, "Mock Supabase");
  await assertPortFree(`${BASE_URL}/`, "App");
  await makeFixtures();

  start(process.execPath, [path.join(here, "mock-supabase.mjs"), String(MOCK_PORT)], "mock-supabase");
  await waitFor(`${MOCK_URL}/__health`, "Mock Supabase");

  if (!process.env.E2E_SKIP_BUILD) {
    console.log("Building the app against the mock backend…");
    const buildCode = await run(process.execPath, [NEXT_BIN, "build"]);
    if (buildCode !== 0) throw new Error("next build failed");
  }

  start(process.execPath, [NEXT_BIN, "start", "-p", String(APP_PORT)], "next-start");
  await waitFor(`${BASE_URL}/`, "App");

  const only = process.env.E2E_ONLY;
  const files = fs
    .readdirSync(here)
    .filter((f) => f.endsWith(".e2e.mjs") && (!only || f.includes(only)))
    .map((f) => path.join(here, f));
  console.log(`Running ${files.length} e2e file(s) in ${env.E2E_BROWSERS ?? "chromium"} against ${BASE_URL}\n`);
  code = await run(process.execPath, ["--test", "--test-concurrency=1", "--test-reporter=spec", ...files]);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  code = 1;
} finally {
  stopAll();
}
process.exit(code);
