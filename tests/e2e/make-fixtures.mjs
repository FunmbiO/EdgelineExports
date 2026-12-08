// Renders the synthetic vehicle photos the mock Supabase server serves.
// Generated rather than committed: no binary fixtures in the repo, and no
// real photography needed to exercise galleries, thumbnails and exports.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { FIXTURE_PHOTOS } from "./seed.mjs";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), ".fixtures");

export async function makeFixtures({ force = false } = {}) {
  if (!force && FIXTURE_PHOTOS.every((name) => fs.existsSync(path.join(dir, name)))) return dir;
  fs.mkdirSync(dir, { recursive: true });

  const palettes = [
    ["#2b3440", "#c9d3dc", "#b3121f"], ["#3a2b24", "#e6c9a8", "#f2f2f2"], ["#1c1c22", "#5a5a66", "#ffb000"],
    ["#24302a", "#a9bfa9", "#1f3fbf"], ["#2a2a40", "#b9b4d6", "#e8e8e8"], ["#402a2a", "#d6b4b4", "#202020"],
    ["#1e2a33", "#9fb6c8", "#c41e2a"],
  ];
  // Mostly 3:2 landscape (as phones and DSLRs shoot), plus 16:9, 4:3 and one portrait.
  const sizes = [[2400, 1600], [2400, 1600], [1920, 1080], [2400, 1600], [1600, 2000], [2400, 1800], [2400, 1600]];

  const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
  const page = await browser.newPage();
  for (const [i, name] of FIXTURE_PHOTOS.entries()) {
    const [w, h] = sizes[i % sizes.length];
    const [ground, sky, paint] = palettes[i % palettes.length];
    const data = await page.evaluate(({ w, h, ground, sky, paint, label }) => {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const x = c.getContext("2d");
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, sky); g.addColorStop(0.62, ground); g.addColorStop(1, "#0d0d0d");
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = "rgba(255,255,255,0.05)"; x.fillRect(0, h * 0.7, w, h * 0.015);
      const s = Math.min(w / 660, h / 260) * 0.78, ox = (w - 660 * s) / 2, oy = h * 0.64 - 150 * s;
      x.save(); x.translate(ox, oy); x.scale(s, s);
      x.fillStyle = paint;
      x.fill(new Path2D("M72 150L105 150A45 45 0 0 1 195 150L443 150A45 45 0 0 1 533 150L590 150C604 150 613 144 615 134C617 124 612 117 600 113C566 104 504 97 452 92C432 90 416 88 404 86C382 70 352 58 312 55C276 52 244 57 214 68C182 80 136 96 86 103C74 105 64 108 58 114C52 121 52 140 60 147C63 149 67 150 72 150Z"));
      x.fillStyle = "rgba(15,20,28,0.85)"; x.fill(new Path2D("M392 88C372 73 346 63 312 61C280 59 254 63 230 72C238 78 246 84 252 90L392 88Z"));
      for (const cx of [150, 488]) { x.fillStyle = "#111"; x.beginPath(); x.arc(cx, 150, 38, 0, 7); x.fill(); x.fillStyle = "#8a9096"; x.beginPath(); x.arc(cx, 150, 24, 0, 7); x.fill(); }
      x.restore();
      x.fillStyle = "rgba(255,255,255,0.8)"; x.font = `${Math.round(h * 0.035)}px sans-serif`;
      x.fillText(label, w * 0.04, h * 0.08);
      return c.toDataURL("image/jpeg", 0.85);
    }, { w, h, ground, sky, paint, label: `${name} · ${w}×${h}` });
    fs.writeFileSync(path.join(dir, name), Buffer.from(data.split(",")[1], "base64"));
  }
  await browser.close();
  return dir;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  makeFixtures({ force: process.argv.includes("--force") }).then((d) => console.log("fixtures in", d));
}
