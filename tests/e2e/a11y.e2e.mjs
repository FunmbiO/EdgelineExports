// Automated accessibility checks (axe-core, WCAG 2.0–2.2 A/AA plus best
// practice) in both site themes and the dashboard. Automated checks find
// roughly a third of real issues; they guard against regressions, they do
// not replace testing with a screen reader and keyboard.

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { BASE_URL, BROWSERS, VEHICLE_ID, axeViolations, goto, launch, login, newContext, resetDb } from "./helpers.mjs";

const PUBLIC_PAGES = ["/", "/inventory", "/inventory/2023-porsche-911-gt3-rs", "/inventory/2021-lamborghini-huracan-evo-spyder", "/contact", "/source-a-car", "/sell-your-car", "/dealer-services", "/wholesale-and-exports", "/about", "/privacy", "/missing-page"];
const ADMIN_PAGES = ["/admin", "/admin/inventory", "/admin/inventory/new", `/admin/inventory/${VEHICLE_ID(1)}/edit`, `/admin/inventory/${VEHICLE_ID(1)}/edit?post=for-sale`, "/admin/leads", "/admin/leads?archived=1", `/admin/leads/${VEHICLE_ID(101)}`, `/admin/leads/${VEHICLE_ID(107)}`, "/admin/testimonials", "/admin/email"];

for (const browserName of BROWSERS) {
  describe(`[${browserName}] accessibility`, () => {
    let browser;
    before(async () => {
      await resetDb();
      browser = await launch(browserName);
    });
    after(() => browser?.close());

    for (const theme of ["light", "dark"]) {
      it(`public pages have no axe violations (${theme} theme)`, async () => {
        const failures = [];
        for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
          const context = await newContext(browser, { viewport });
          await context.addCookies([{ name: "theme", value: theme, url: BASE_URL }]);
          const page = await context.newPage();
          for (const path of PUBLIC_PAGES) {
            await goto(page, path);
            for (const v of await axeViolations(page)) failures.push(`${viewport.width} ${path}: ${v}`);
          }
          await context.close();
        }
        assert.deepEqual(failures, []);
      });
    }

    it("dashboard pages have no axe violations", async () => {
      const failures = [];
      for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
        const context = await newContext(browser, { viewport });
        const page = await context.newPage();
        for (const path of ["/admin/login", "/admin/forgot-password", "/admin/reset-password"]) {
          await goto(page, path);
          for (const v of await axeViolations(page)) failures.push(`${viewport.width} ${path}: ${v}`);
        }
        await login(page);
        for (const path of ADMIN_PAGES) {
          await goto(page, path);
          if (path.includes("post=")) await page.getByRole("dialog", { name: /post/i }).waitFor();
          for (const v of await axeViolations(page)) failures.push(`${viewport.width} ${path}: ${v}`);
        }
        await context.close();
      }
      assert.deepEqual(failures, []);
    });
  });
}
