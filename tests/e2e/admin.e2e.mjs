// Owner journeys in the dashboard, behind real (mocked) Supabase auth.

import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { BASE_URL, BROWSERS, VEHICLE_ID, goto, launch, login, newContext, readDb, resetDb } from "./helpers.mjs";
import { TEST_ADMIN } from "./seed.mjs";

const vehicle = async (n) => (await readDb()).vehicles.find((v) => v.id === VEHICLE_ID(n));

for (const browserName of BROWSERS) {
  describe(`[${browserName}] admin`, () => {
    let browser;
    before(async () => {
      browser = await launch(browserName);
    });
    beforeEach(resetDb);
    after(() => browser?.close());

    it("signed-out visits go to login and come back afterwards", async () => {
      const context = await newContext(browser);
      const page = await context.newPage();
      await goto(page, "/admin/leads?status=new");
      const url = new URL(page.url());
      assert.equal(url.pathname, "/admin/login");
      assert.equal(url.searchParams.get("next"), "/admin/leads?status=new");

      await page.getByLabel(/email/i).fill(TEST_ADMIN.email);
      await page.getByLabel("Password", { exact: true }).fill("wrong-password");
      await page.getByRole("button", { name: /sign in/i }).click();
      await page.getByText(/email and password don't match/i).waitFor();

      await page.getByLabel("Password", { exact: true }).fill(TEST_ADMIN.password);
      await page.getByRole("button", { name: /sign in/i }).click();
      await page.waitForURL(`${BASE_URL}/admin/leads?status=new`);
      await context.close();
    });

    it("login ignores a next parameter that leaves the dashboard", async () => {
      const context = await newContext(browser);
      const page = await context.newPage();
      await login(page, "/admin/inventory");
      await context.clearCookies();
      await goto(page, `/admin/login?next=${encodeURIComponent("https://example.com/")}`);
      await page.getByLabel(/email/i).fill(TEST_ADMIN.email);
      await page.getByLabel("Password", { exact: true }).fill(TEST_ADMIN.password);
      await page.getByRole("button", { name: /sign in/i }).click();
      await page.waitForURL((u) => u.pathname.startsWith("/admin") && u.pathname !== "/admin/login");
      assert.equal(new URL(page.url()).origin, BASE_URL);
      await context.close();
    });

    it("mobile drawer opens, navigates and closes", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await login(page);
      await page.getByRole("button", { name: "Open navigation" }).click();
      const drawer = page.getByRole("dialog", { name: "Admin navigation" });
      await drawer.waitFor();
      await drawer.getByRole("link", { name: /^inquiries/i }).click();
      await page.waitForURL(/\/admin\/leads/);
      await drawer.waitFor({ state: "hidden" });
      await context.close();
    });

    it("changing a vehicle's status saves, and Undo restores it", async () => {
      const context = await newContext(browser, { viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      await login(page);
      assert.equal((await vehicle(3)).status, "reserved");

      await page.getByRole("button", { name: /actions for .*f8 tributo/i }).filter({ visible: true }).first().click();
      await page.getByRole("menuitem", { name: "Mark as sold" }).click();
      await page.getByText("Marked sold").waitFor();
      assert.equal((await vehicle(3)).status, "sold");

      await page.getByRole("button", { name: "Undo" }).click();
      await page.getByText("Change undone").waitFor();
      assert.equal((await vehicle(3)).status, "reserved");
      await context.close();
    });

    it("a VIN can be added, is cleaned up, is refused when malformed, and shows on the listing", async () => {
      const context = await newContext(browser, { viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      await login(page, `/admin/inventory/${VEHICLE_ID(1)}/edit`);
      const vin = page.getByLabel(/^vin/i);

      // Not a VIN: refused with an explanation, nothing saved.
      await vin.fill("ABC123");
      await page.getByRole("button", { name: /save changes/i }).click();
      await page.getByText(/17 letters and numbers, with no I, O or Q/i).first().waitFor();
      assert.equal((await vehicle(1)).specs.vin, undefined);

      // Typed or pasted with spaces and lower case: tidied as it goes in.
      await vin.fill("wp0 zzz99-zts392124");
      assert.equal(await vin.inputValue(), "WP0ZZZ99ZTS392124");
      await page.getByRole("button", { name: /save changes/i }).click();
      await page.getByText("Changes saved", { exact: true }).waitFor();
      assert.equal((await vehicle(1)).specs.vin, "WP0ZZZ99ZTS392124");

      // It is on the public listing, and in the structured data.
      await goto(page, "/inventory/2023-porsche-911-gt3-rs");
      await page.getByText("WP0ZZZ99ZTS392124").first().waitFor();
      const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
      assert.ok(ld.some((t) => t.includes('"vehicleIdentificationNumber":"WP0ZZZ99ZTS392124"')));
      await context.close();
    });

    it("a new listing explains what is missing instead of saving", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await login(page, "/admin/inventory/new");
      const before = (await readDb()).vehicles.length;
      // New listings start as drafts, so the primary action reads "Save draft".
      await page.getByRole("button", { name: /^(save draft|create & publish)$/i }).click();
      await page.getByText("Enter the model year.").first().waitFor();
      await page.getByText("Enter the make, e.g. Porsche.").first().waitFor();
      assert.equal(new URL(page.url()).pathname, "/admin/inventory/new");
      assert.equal((await readDb()).vehicles.length, before, "nothing was created");
      await context.close();
    });

    it("an expired session is reported plainly", async () => {
      const context = await newContext(browser, { viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      await login(page);
      await page.route("**/api/admin/vehicles/**", (route) =>
        route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "Unauthorized" }) }),
      );
      await page.getByRole("button", { name: /actions for .*f8 tributo/i }).filter({ visible: true }).first().click();
      await page.getByRole("menuitem", { name: "Mark as sold" }).click();
      await page.getByText(/session has expired/i).waitFor();
      assert.equal((await vehicle(3)).status, "reserved");
      await context.close();
    });
  });
}
