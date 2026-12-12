// No page may scroll sideways at any supported viewport, public or admin.

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { BROWSERS, VEHICLE_ID, VIEWPORTS, goto, horizontalOverflow, launch, login, newContext, resetDb } from "./helpers.mjs";

const PUBLIC_PAGES = [
  "/",
  "/inventory",
  "/inventory?filter=sold",
  "/inventory?filter=over-200k",
  "/inventory/2023-porsche-911-gt3-rs",
  "/inventory/2019-mercedes-amg-g63", // no photos
  "/inventory/2021-rolls-royce-cullinan-black-badge", // long name
  "/contact",
  "/privacy",
  "/source-a-car",
  "/sell-your-car",
  "/dealer-services",
  "/wholesale-and-exports",
  "/about",
  "/this-page-does-not-exist",
  "/admin/login",
  "/admin/forgot-password",
  "/admin/reset-password",
];

const ADMIN_PAGES = [
  "/admin",
  "/admin/inventory",
  "/admin/inventory/new",
  `/admin/inventory/${VEHICLE_ID(1)}/edit`,
  `/admin/inventory/${VEHICLE_ID(8)}/edit`,
  "/admin/leads",
  `/admin/leads/${VEHICLE_ID(101)}`,
  `/admin/leads/${VEHICLE_ID(107)}`,
  "/admin/testimonials",
  "/admin/testimonials/new",
  "/admin/email",
];

for (const browserName of BROWSERS) {
  describe(`[${browserName}] layout`, () => {
    let browser;
    before(async () => {
      await resetDb();
      browser = await launch(browserName);
    });
    after(() => browser?.close());

    it("public pages never scroll sideways", async () => {
      const failures = [];
      for (const viewport of VIEWPORTS) {
        const context = await newContext(browser, { viewport });
        const page = await context.newPage();
        for (const path of PUBLIC_PAGES) {
          await goto(page, path);
          const overflow = await horizontalOverflow(page);
          if (overflow) failures.push(`${viewport.width}x${viewport.height} ${path}: ${overflow}`);
        }
        await context.close();
      }
      assert.deepEqual(failures, []);
    });

    it("admin pages never scroll sideways", async () => {
      const failures = [];
      for (const viewport of VIEWPORTS) {
        const context = await newContext(browser, { viewport });
        const page = await context.newPage();
        await login(page);
        for (const path of ADMIN_PAGES) {
          await goto(page, path);
          const overflow = await horizontalOverflow(page);
          if (overflow) failures.push(`${viewport.width}x${viewport.height} ${path}: ${overflow}`);
        }
        await context.close();
      }
      assert.deepEqual(failures, []);
    });
  });
}
