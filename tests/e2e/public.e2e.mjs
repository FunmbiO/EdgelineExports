// Customer journeys on the public site.

import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { BASE_URL, BROWSERS, goto, inViewport, launch, newContext, readDb, resetDb } from "./helpers.mjs";

const GT3 = "/inventory/2023-porsche-911-gt3-rs";

// Each submission becomes one lead in the dashboard.
function submissionsFor(db, email) {
  return (db.leads ?? []).filter((row) => row.email === email);
}

for (const browserName of BROWSERS) {
  describe(`[${browserName}] public site`, () => {
    let browser;
    before(async () => {
      browser = await launch(browserName);
    });
    beforeEach(resetDb);
    after(() => browser?.close());

    for (const viewport of [
      { width: 320, height: 568 },
      { width: 1440, height: 900 },
    ]) {
      it(`inquiry dialog is fully usable at ${viewport.width}x${viewport.height}`, async () => {
        const context = await newContext(browser, { viewport });
        const page = await context.newPage();
        await goto(page, GT3);

        const trigger = page.getByRole("button", { name: /inquire now/i });
        await trigger.click();
        // Located without its name: the title changes once the inquiry is sent.
        const dialog = page.getByRole("dialog");
        await dialog.waitFor();
        assert.match(await dialog.getByRole("heading").first().textContent(), /confirm inquiry/i);

        // The page behind is locked; the dialog itself scrolls.
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), "hidden");

        const close = dialog.getByRole("button", { name: /close/i });
        const closeBox = await close.boundingBox();
        assert.ok(closeBox.width >= 44 && closeBox.height >= 44, `close button is ${closeBox.width}x${closeBox.height}`);
        assert.ok(await inViewport(close), "close button visible without scrolling");

        const email = `buyer-${viewport.width}@example.test`;
        await dialog.getByLabel(/full name/i).fill("Test Buyer");
        await dialog.getByLabel(/^email/i).fill(email);
        const submit = dialog.getByRole("button", { name: /confirm details/i });
        await submit.scrollIntoViewIfNeeded();
        assert.ok(await inViewport(submit), "submit reachable by scrolling the dialog");
        await submit.click();

        await dialog.getByText(/reference/i).waitFor();
        assert.equal(submissionsFor(await readDb(), email).length, 1, "inquiry stored once");

        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden" });
        assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), await trigger.textContent());
        await context.close();
      });
    }

    it("inquiry dialog keeps the visitor on the form when the server rejects it", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await page.route("**/api/inquiries", (route) =>
        route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Server unavailable" }) }),
      );
      await goto(page, GT3);
      await page.getByRole("button", { name: /inquire now/i }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel(/full name/i).fill("Test Buyer");
      await dialog.getByLabel(/^email/i).fill("buyer@example.test");
      await dialog.getByRole("button", { name: /confirm details/i }).click();
      await dialog.getByRole("alert").waitFor();
      assert.match(await dialog.getByRole("alert").textContent(), /server unavailable/i);
      assert.equal(await dialog.getByLabel(/full name/i).inputValue(), "Test Buyer", "typed details are kept");
      await context.close();
    });

    it("report request dialog submits", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await goto(page, GT3);
      await page.getByRole("button", { name: /request report/i }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel(/full name/i).fill("Report Buyer");
      await dialog.getByLabel(/^email/i).fill("report@example.test");
      await dialog.getByRole("button", { name: /confirm details/i }).click();
      await dialog.getByText(/reference/i).waitFor();
      assert.equal(submissionsFor(await readDb(), "report@example.test").length, 1);
      await context.close();
    });

    it("vehicles show Canadian dollars and kilometres, with approximate US dollars and miles beside them", async () => {
      const context = await newContext(browser, { viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      await goto(page, GT3);
      const main = page.locator("main");
      await main.getByText("$329,000 CAD").first().waitFor();
      // The US figure is approximate (rounded), and the exact value depends on the exchange rate.
      const usd = await main.getByText(/^≈ US\$\d{3},\d00$/).first().textContent();
      assert.ok(usd, "an approximate US price is shown");
      await main.getByText("1,200 km (746 mi)").first().waitFor();
      await main.getByText(/approximate conversions/i).waitFor();

      // The card on the inventory page shows both too, and a sold car shows no US price.
      await goto(page, "/inventory");
      await page.getByText("$329,000 CAD").first().waitFor();
      assert.ok((await page.getByText(/^≈ US\$/).count()) > 0);
      await goto(page, "/inventory?filter=sold");
      assert.equal(await page.getByText(/^≈ US\$/).count(), 0, "sold cars don't advertise a price");

      // The link-preview image renders with both currencies in it.
      await goto(page, GT3);
      const ogUrl = new URL(await page.locator('meta[property="og:image"]').first().getAttribute("content"));
      const og = await page.request.get(BASE_URL + ogUrl.pathname + ogUrl.search);
      assert.equal(og.status(), 200);
      assert.match(og.headers()["content-type"], /image\/png/);
      await context.close();
    });

    it("gallery moves between photos with the arrows and thumbnails", async () => {
      const context = await newContext(browser, { viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      await goto(page, GT3);
      const gallery = page.getByRole("region", { name: /photos/i });
      await gallery.getByText("1 / 8").waitFor();
      await gallery.getByRole("button", { name: "Next photo" }).click();
      await gallery.getByText("2 / 8").waitFor();
      await gallery.getByRole("button", { name: "Show photo 5" }).click();
      await gallery.getByText("5 / 8").waitFor();
      await context.close();
    });

    it("inventory filters mark the active choice and are easy to tap", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await goto(page, "/inventory?filter=sold");
      const filters = page.getByRole("navigation", { name: /filter inventory/i }).getByRole("link");
      assert.ok((await filters.count()) >= 4);
      for (const link of await filters.all()) {
        const box = await link.boundingBox();
        assert.ok(box.height >= 44, `${await link.textContent()} is ${box.height}px tall`);
      }
      assert.equal(await filters.filter({ hasText: /^sold$/i }).getAttribute("aria-current"), "page");
      await context.close();
    });

    it("unknown URLs get a real 404 inside the site chrome", async () => {
      const context = await newContext(browser);
      const page = await context.newPage();
      const res = await goto(page, "/this-page-does-not-exist");
      assert.equal(res.status(), 404);
      assert.ok(await page.locator("header").first().isVisible());
      assert.ok(await page.locator("footer").isVisible());
      await context.close();
    });

    it("privacy notice is linked from the footer, translates, and shows no consent prompt without analytics", async () => {
      const context = await newContext(browser);
      const page = await context.newPage();
      await goto(page, "/");
      // Analytics is not configured in this build: no prompt, no cookie settings.
      assert.equal(await page.getByRole("region", { name: /cookie/i }).count(), 0);
      assert.equal(await page.getByRole("button", { name: /cookie settings/i }).count(), 0);
      await page.locator("footer").getByRole("link", { name: "Privacy" }).click();
      await page.waitForURL("**/privacy");
      await page.getByRole("heading", { level: 1, name: /how we handle your information/i }).waitFor();
      await page.getByText(/what is stored in your browser/i).waitFor();
      await context.addCookies([{ name: "locale", value: "fr", url: page.url() }]);
      await goto(page, "/privacy");
      await page.getByRole("heading", { level: 1, name: /comment nous traitons vos renseignements/i }).waitFor();
      await context.close();
    });

    it("has no placeholder links", async () => {
      const context = await newContext(browser);
      const page = await context.newPage();
      for (const path of ["/", "/inventory", GT3, "/contact"]) {
        await goto(page, path);
        assert.equal(await page.locator('a[href="#"], a[href=""]').count(), 0, `${path} has a dead link`);
      }
      await context.close();
    });
  });
}
