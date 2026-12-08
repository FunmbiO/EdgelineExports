// In-memory stand-in for the parts of Supabase the app uses (PostgREST
// tables, password auth, the vehicle-images storage bucket), so end-to-end
// tests can exercise the real app — including the admin dashboard behind
// real authentication — without touching the production project.
//
// Usage: node tests/e2e/mock-supabase.mjs [port]
// Point the app at it with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:<port>.

import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSeed, TEST_ADMIN } from "./seed.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] ?? process.env.MOCK_SUPABASE_PORT ?? 54329);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const FIXTURE_DIR = path.join(here, ".fixtures");

let db = buildSeed(ORIGIN);
const files = new Map(); // "bucket/path" -> { type, data }
const sessions = new Map(); // access token -> user

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------

function cors(req, res) {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    req.headers["access-control-request-headers"] ?? "authorization,apikey,content-type,prefer,range,x-client-info,x-upsert,accept-profile,content-profile",
  );
  res.setHeader("Access-Control-Expose-Headers", "Content-Range, Content-Location");
}

function send(res, status, body, headers = {}) {
  const payload = body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(payload);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

function base64url(input) {
  return Buffer.from(input).toString("base64url");
}

function makeSession(user) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", exp: now + 3600, iat: now };
  const token = `${base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${base64url(JSON.stringify(payload))}.${base64url(crypto.randomBytes(16))}`;
  sessions.set(token, user);
  return {
    access_token: token,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token: crypto.randomUUID(),
    user,
  };
}

// ------------------------------------------------------------------
// PostgREST subset
// ------------------------------------------------------------------

function parseValue(raw) {
  if (raw === "null") return null;
  if (raw === "true") return true;
  if (raw === "false") return false;
  return raw;
}

function compare(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  const na = Number(a), nb = Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && typeof a !== "boolean") return na - nb;
  return String(a) < String(b) ? -1 : 1;
}

function likeToRegex(pattern, insensitive) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/[*%]/g, ".*");
  return new RegExp(`^${escaped}$`, insensitive ? "i" : "");
}

function test(row, column, op, raw) {
  const value = row[column];
  switch (op) {
    case "eq": return compare(value, parseValue(raw)) === 0;
    case "neq": return compare(value, parseValue(raw)) !== 0;
    case "gt": return compare(value, raw) > 0;
    case "gte": return compare(value, raw) >= 0;
    case "lt": return compare(value, raw) < 0;
    case "lte": return compare(value, raw) <= 0;
    case "is": return raw === "null" ? value === null || value === undefined : value === parseValue(raw);
    case "in": {
      const list = raw.replace(/^\(|\)$/g, "").split(",").map((v) => v.replace(/^"|"$/g, ""));
      return list.some((v) => compare(value, v) === 0);
    }
    case "like": return likeToRegex(raw, false).test(String(value ?? ""));
    case "ilike": return likeToRegex(raw, true).test(String(value ?? ""));
    default: throw new Error(`Unsupported operator ${op}`);
  }
}

function parseCondition(expr) {
  // column.op.value  (value may contain dots)
  const [column, maybeNot, ...rest] = expr.split(".");
  if (maybeNot === "not") {
    const [op, ...value] = rest;
    return (row) => !test(row, column, op, value.join("."));
  }
  return (row) => test(row, column, maybeNot, rest.join("."));
}

function splitTopLevel(s) {
  const parts = []; let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { parts.push(cur); cur = ""; } else cur += ch;
  }
  if (cur) parts.push(cur);
  return parts;
}

function buildFilters(params) {
  const filters = [];
  for (const [key, raw] of params) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(key)) continue;
    if (key === "or" || key === "and") {
      const inner = splitTopLevel(raw.replace(/^\(|\)$/g, "")).map(parseCondition);
      filters.push(key === "or" ? (row) => inner.some((f) => f(row)) : (row) => inner.every((f) => f(row)));
      continue;
    }
    const [op, ...rest] = raw.split(".");
    if (op === "not") {
      const [op2, ...v] = rest;
      filters.push((row) => !test(row, key, op2, v.join(".")));
    } else {
      filters.push((row) => test(row, key, op, rest.join(".")));
    }
  }
  return (row) => filters.every((f) => f(row));
}

function project(rows, select) {
  if (!select || select === "*") return rows;
  const cols = select.split(",").map((c) => c.trim()).filter(Boolean);
  return rows.map((row) => Object.fromEntries(cols.map((c) => [c, row[c]])));
}

function applyOrder(rows, order) {
  if (!order) return rows;
  const keys = order.split(",").map((part) => {
    const [col, dir = "asc", nulls] = part.split(".");
    return { col, dir, nulls };
  });
  return [...rows].sort((a, b) => {
    for (const { col, dir } of keys) {
      const c = compare(a[col], b[col]);
      if (c !== 0) return dir === "desc" ? -c : c;
    }
    return 0;
  });
}

const DEFAULTS = {
  vehicles: () => ({ status: "draft", specs: {}, images: [], badge: null, color: null, description: null, trim: null }),
  leads: () => ({ status: "active", notes: null, phone: null }),
  testimonials: () => ({ featured: false, location: null }),
  sent_emails: () => ({ error: null }),
};

function slugify(v) {
  return String(v).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

async function handleRest(req, res, table, url) {
  if (!db[table]) db[table] = [];
  const rows = db[table];
  const params = url.searchParams;
  const prefer = String(req.headers.prefer ?? "");
  const wantsObject = String(req.headers.accept ?? "").includes("vnd.pgrst.object");
  const match = buildFilters(params);
  const now = new Date().toISOString();

  const respond = (result, total) => {
    const selected = project(result, params.get("select"));
    const headers = {};
    if (prefer.includes("count=exact")) {
      const start = Number(params.get("offset") ?? 0);
      headers["Content-Range"] = selected.length ? `${start}-${start + selected.length - 1}/${total}` : `*/${total}`;
    }
    if (req.method === "HEAD") return send(res, 200, undefined, headers);
    if (wantsObject) {
      if (selected.length !== 1) {
        return send(res, 406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `Results contain ${selected.length} rows`, hint: null }, headers);
      }
      return send(res, 200, selected[0], headers);
    }
    if ((req.method === "POST" || req.method === "PATCH" || req.method === "DELETE") && !prefer.includes("return=representation")) {
      return send(res, 201, "", headers);
    }
    return send(res, req.method === "POST" ? 201 : 200, selected, headers);
  };

  if (req.method === "GET" || req.method === "HEAD") {
    const filtered = applyOrder(rows.filter(match), params.get("order"));
    const offset = Number(params.get("offset") ?? 0);
    const limit = params.has("limit") ? Number(params.get("limit")) : filtered.length;
    return respond(filtered.slice(offset, offset + limit), filtered.length);
  }

  const body = JSON.parse((await readBody(req)).toString() || "null");

  if (req.method === "POST") {
    const items = Array.isArray(body) ? body : [body];
    const upsert = prefer.includes("resolution=merge-duplicates");
    const conflict = params.get("on_conflict") ?? "id";
    const out = [];
    for (const item of items) {
      const existing = upsert ? rows.find((r) => r[conflict] === item[conflict]) : null;
      if (existing) { Object.assign(existing, item, { updated_at: now }); out.push(existing); continue; }
      const row = { id: crypto.randomUUID(), created_at: now, updated_at: now, ...(DEFAULTS[table]?.() ?? {}), ...item };
      if (table === "vehicles" && !row.slug) row.slug = slugify(`${row.year}-${row.make}-${row.model}`);
      if (table === "vehicles" && rows.some((r) => r.slug === row.slug)) {
        return send(res, 409, { code: "23505", message: "duplicate key value violates unique constraint \"vehicles_slug_key\"" });
      }
      rows.push(row); out.push(row);
    }
    return respond(out, out.length);
  }

  if (req.method === "PATCH") {
    const targets = rows.filter(match);
    for (const row of targets) Object.assign(row, body, { updated_at: now });
    return respond(targets, targets.length);
  }

  if (req.method === "DELETE") {
    const targets = rows.filter(match);
    db[table] = rows.filter((r) => !targets.includes(r));
    return respond(targets, targets.length);
  }

  return send(res, 405, { message: "Method not allowed" });
}

// ------------------------------------------------------------------
// Server
// ------------------------------------------------------------------

function loadFixtureImages() {
  if (!fs.existsSync(FIXTURE_DIR)) return;
  for (const name of fs.readdirSync(FIXTURE_DIR)) {
    files.set(`vehicle-images/fixtures/${name}`, { type: "image/jpeg", data: fs.readFileSync(path.join(FIXTURE_DIR, name)) });
  }
}
loadFixtureImages();

const server = http.createServer(async (req, res) => {
  cors(req, res);
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, ORIGIN);
  const p = url.pathname;

  try {
    // Test controls
    if (p === "/__reset" && req.method === "POST") {
      db = buildSeed(ORIGIN);
      for (const key of [...files.keys()]) if (!key.startsWith("vehicle-images/fixtures/")) files.delete(key);
      return send(res, 200, { ok: true });
    }
    if (p === "/__db" && req.method === "GET") return send(res, 200, db);
    if (p === "/__health") return send(res, 200, { ok: true });

    // Auth
    if (p === "/auth/v1/token" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString() || "{}");
      if (url.searchParams.get("grant_type") === "password") {
        if (body.email?.toLowerCase() === TEST_ADMIN.email && body.password === TEST_ADMIN.password) {
          return send(res, 200, makeSession(TEST_ADMIN.user));
        }
        return send(res, 400, { error: "invalid_grant", error_description: "Invalid login credentials", code: "invalid_credentials", msg: "Invalid login credentials" });
      }
      if (url.searchParams.get("grant_type") === "refresh_token") return send(res, 200, makeSession(TEST_ADMIN.user));
      return send(res, 400, { error: "unsupported_grant_type" });
    }
    if (p === "/auth/v1/user") {
      const token = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
      const user = sessions.get(token);
      if (!user) return send(res, 401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
      return send(res, 200, user);
    }
    if (p === "/auth/v1/logout") {
      const token = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
      sessions.delete(token);
      return send(res, 204, "");
    }

    // REST
    if (p.startsWith("/rest/v1/")) return await handleRest(req, res, p.slice("/rest/v1/".length), url);

    // Storage
    const pub = p.match(/^\/storage\/v1\/object\/public\/(.+)$/);
    if (pub && (req.method === "GET" || req.method === "HEAD")) {
      const file = files.get(decodeURIComponent(pub[1]));
      if (!file) return send(res, 404, { error: "not_found", message: "Object not found" });
      res.writeHead(200, { "Content-Type": file.type, "Content-Length": file.data.length, "Cache-Control": "public, max-age=3600" });
      return res.end(req.method === "HEAD" ? undefined : file.data);
    }
    const obj = p.match(/^\/storage\/v1\/object\/([^/]+)\/(.+)$/);
    if (obj && (req.method === "POST" || req.method === "PUT")) {
      const data = await readBody(req);
      const key = `${obj[1]}/${decodeURIComponent(obj[2])}`;
      files.set(key, { type: req.headers["content-type"] ?? "application/octet-stream", data });
      return send(res, 200, { Key: key, Id: crypto.randomUUID() });
    }
    const bucket = p.match(/^\/storage\/v1\/object\/([^/]+)\/?$/);
    if (bucket && req.method === "DELETE") {
      const body = JSON.parse((await readBody(req)).toString() || "{}");
      for (const prefix of body.prefixes ?? []) files.delete(`${bucket[1]}/${prefix}`);
      return send(res, 200, (body.prefixes ?? []).map((name) => ({ name })));
    }

    return send(res, 404, { message: `Mock Supabase: no route for ${req.method} ${p}` });
  } catch (err) {
    console.error(err);
    return send(res, 500, { message: String(err?.message ?? err) });
  }
});

server.listen(PORT, "127.0.0.1", () => console.log(`mock supabase listening on ${ORIGIN}`));
