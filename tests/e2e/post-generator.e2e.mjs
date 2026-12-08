// Instagram post generator: the export controls are always reachable, and
// the files it produces are the size Instagram expects.

import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
import { BROWSERS, VEHICLE_ID, VIEWPORTS, downloadBuffer, goto, inViewport, jpegSize, launch, login, newContext, resetDb } from "./helpers.mjs";

const EDIT = `/admin/inventory/${VEHICLE_ID(1)}/edit`;

async function openGenerator(page, type = "for-sale") {
  await goto(page, `${EDIT}?post=${type}`);
  const dialog = page.getByRole("dialog", { name: /post/i });
  await dialog.waitFor();
  return dialog;
}

const visible = (locator) => locator.filter({ visible: true }).first();

for (const browserName of BROWSERS) {
  describe(`[${browserName}] post generator`, () => {
    let browser;
    before(async () => {
      browser = await launch(browserName);
    });
    beforeEach(resetDb);
    after(() => browser?.close());

    it("download buttons are on screen at every viewport, without scrolling", async () => {
      const failures = [];
      for (const viewport of VIEWPORTS) {
        const context = await newContext(browser, { viewport });
        const page = await context.newPage();
        await login(page);
        const dialog = await openGenerator(page);
        for (const name of [/download all/i, /this slide/i]) {
          const button = visible(dialog.getByRole("button", { name }));
          if (!(await button.count()) || !(await inViewport(button))) failures.push(`${viewport.width}x${viewport.height}: ${name}`);
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
        if (overflow) failures.push(`${viewport.width}x${viewport.height}: page scrolls sideways`);
        await context.close();
      }
      assert.deepEqual(failures, []);
    });

    it("exports the current slide as a 1080x1350 JPEG, or 1080x1080 when square", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 }, acceptDownloads: true });
      const page = await context.newPage();
      await login(page);
      const dialog = await openGenerator(page);

      let [download] = await Promise.all([page.waitForEvent("download"), visible(dialog.getByRole("button", { name: /this slide/i })).click()]);
      assert.match(download.suggestedFilename(), /^[a-z0-9-]+-01-cover\.jpg$/);
      assert.deepEqual(jpegSize(await downloadBuffer(download)), { width: 1080, height: 1350 });

      await dialog.locator("summary", { hasText: "Layout & format" }).click();
      await dialog.getByRole("combobox").filter({ has: page.locator('option[value="square"]') }).selectOption("square");
      [download] = await Promise.all([page.waitForEvent("download"), visible(dialog.getByRole("button", { name: /this slide/i })).click()]);
      assert.deepEqual(jpegSize(await downloadBuffer(download)), { width: 1080, height: 1080 });
      await context.close();
    });

    it("the ZIP holds every slide at full size plus the caption", async () => {
      const context = await newContext(browser, { viewport: { width: 1440, height: 900 }, acceptDownloads: true });
      const page = await context.newPage();
      await login(page);
      const dialog = await openGenerator(page);
      const slideCount = await dialog.getByRole("list", { name: "Slides" }).getByRole("listitem").count();
      assert.ok(slideCount >= 3, `expected several slides, got ${slideCount}`);

      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 60_000 }),
        visible(dialog.getByRole("button", { name: /zip \+ caption/i })).click(),
      ]);
      assert.match(download.suggestedFilename(), /\.zip$/);
      const entries = unzipSync(new Uint8Array(await downloadBuffer(download)));
      const names = Object.keys(entries);
      const jpegs = names.filter((n) => n.endsWith(".jpg"));
      assert.equal(jpegs.length, slideCount);
      for (const name of jpegs) assert.deepEqual(jpegSize(Buffer.from(entries[name])), { width: 1080, height: 1350 }, name);

      const caption = names.find((n) => n.endsWith("caption.txt"));
      assert.ok(caption, "caption.txt present");
      assert.match(strFromU8(entries[caption]), /Porsche/);
      await context.close();
    });

    it("Download all saves one JPEG per slide", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 }, acceptDownloads: true });
      const page = await context.newPage();
      await login(page);
      const dialog = await openGenerator(page, "sold");
      const slideCount = await dialog.getByRole("list", { name: "Slides" }).getByRole("listitem").count();
      const downloads = [];
      page.on("download", (d) => downloads.push(d));
      await visible(dialog.getByRole("button", { name: /download all/i })).click();
      await page.getByText(`${slideCount} slides downloaded`).waitFor({ timeout: 60_000 });
      assert.equal(downloads.length, slideCount);
      for (const d of downloads) assert.match(d.suggestedFilename(), /\.jpg$/);
      await context.close();
    });

    it("closing returns to the edit page and clears the ?post link", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await login(page);
      const dialog = await openGenerator(page);
      await dialog.getByRole("button", { name: "Close post generator" }).click();
      await dialog.waitFor({ state: "hidden" });
      await page.waitForURL((url) => url.search === "");
      assert.equal(new URL(page.url()).pathname, EDIT);
      await context.close();
    });
  });
}
