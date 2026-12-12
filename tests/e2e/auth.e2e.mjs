// Dashboard account security: show/hide password, new sign-in alerts and
// the password reset flow, checked end to end including the emails sent.

import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { BASE_URL, BROWSERS, goto, launch, login, newContext, outbox, resetDb, waitForEmail } from "./helpers.mjs";
import { TEST_ADMIN } from "./seed.mjs";

const NEW_PASSWORD = "a-brand-new-passphrase";
const alertsTo = (to) => (m) => m.to === to && /new sign-in/i.test(m.subject);

function resetLinkFrom(email) {
  const match = email.html.match(/href="([^"]*\/admin\/reset-password\?token_hash=[^"]+)"/);
  assert.ok(match, "reset email contains a reset link");
  return match[1].replaceAll("&amp;", "&");
}

async function signInWith(page, password) {
  await goto(page, "/admin/login");
  await page.getByLabel("Email").fill(TEST_ADMIN.email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
}

for (const browserName of BROWSERS) {
  describe(`[${browserName}] account security`, () => {
    let browser;
    before(async () => {
      browser = await launch(browserName);
    });
    beforeEach(resetDb);
    after(() => browser?.close());

    it("the password field can show and hide what's typed", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await goto(page, "/admin/login");
      const field = page.getByLabel("Password", { exact: true });
      await field.fill("secret-value");
      assert.equal(await field.getAttribute("type"), "password");

      const toggle = page.getByRole("button", { name: "Show password" });
      const box = await toggle.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44, `toggle is ${box.width}x${box.height}`);
      await field.focus();
      await toggle.click();
      assert.equal(await field.getAttribute("type"), "text");
      assert.equal(await field.inputValue(), "secret-value");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "password", "focus stays in the field");

      await page.getByRole("button", { name: "Hide password" }).click();
      assert.equal(await field.getAttribute("type"), "password");
      await context.close();
    });

    it("a new sign-in sends one alert per session, with the 'if this was you' note", async () => {
      const context = await newContext(browser, { viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      await login(page);
      const [alert] = await waitForEmail(alertsTo(TEST_ADMIN.email));
      assert.match(alert.html, /If this was you,/);
      assert.match(alert.html, /you can ignore this email/);
      assert.match(alert.html, /cid:edgeline-logo/);
      assert.ok(alert.attachments?.some((a) => a.content_id === "edgeline-logo" || a.contentId === "edgeline-logo"), "logo attached inline");

      // Browsing around the same session doesn't alert again.
      for (const path of ["/admin/leads", "/admin/testimonials", "/admin/inventory"]) await goto(page, path);
      await page.reload();
      await new Promise((r) => setTimeout(r, 1500));
      assert.equal((await outbox()).filter(alertsTo(TEST_ADMIN.email)).length, 1);
      await context.close();

      // A second sign-in (another device) is a new session: a second alert.
      const other = await newContext(browser);
      const otherPage = await other.newPage();
      await login(otherPage);
      const deadline = Date.now() + 10_000;
      while ((await outbox()).filter(alertsTo(TEST_ADMIN.email)).length < 2 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200));
      assert.equal((await outbox()).filter(alertsTo(TEST_ADMIN.email)).length, 2);
      await other.close();
    });

    it("forgot password never reveals whether an account exists", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await goto(page, "/admin/login");
      await page.getByRole("link", { name: "Forgot password?" }).click();
      await page.waitForURL(/\/admin\/forgot-password/);
      await page.getByLabel("Email").fill("nobody@example.com");
      await page.getByRole("button", { name: "Send reset link" }).click();
      await page.getByRole("heading", { name: "Check your inbox" }).waitFor();
      await new Promise((r) => setTimeout(r, 1000));
      assert.equal((await outbox()).filter((m) => m.to === "nobody@example.com").length, 0);
      await context.close();
    });

    it("password reset: email link, new password, other sessions signed out, confirmation email", async () => {
      // An existing session elsewhere, which the reset should end.
      const elsewhere = await newContext(browser);
      const elsewherePage = await elsewhere.newPage();
      await login(elsewherePage);

      const context = await newContext(browser, { viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await goto(page, `/admin/forgot-password?email=${encodeURIComponent(TEST_ADMIN.email)}`);
      assert.equal(await page.getByLabel("Email").inputValue(), TEST_ADMIN.email, "email carried over");
      await page.getByRole("button", { name: "Send reset link" }).click();
      await page.getByRole("heading", { name: "Check your inbox" }).waitFor();

      const [resetEmail] = await waitForEmail((m) => m.to === TEST_ADMIN.email && /reset your/i.test(m.subject));
      assert.match(resetEmail.html, /If this wasn&#39;t you,|If this wasn't you,/);
      assert.match(resetEmail.html, /ignore this email/);
      const link = resetLinkFrom(resetEmail);
      assert.ok(link.startsWith(BASE_URL));

      await page.goto(link);
      await page.getByRole("heading", { name: "Choose a new password" }).waitFor();
      assert.equal(new URL(page.url()).search, "", "token removed from the address bar");

      // Validation before the token is spent.
      await page.getByLabel("New password", { exact: true }).fill("short");
      await page.getByLabel("Confirm new password").fill("short");
      await page.getByRole("button", { name: "Save new password" }).click();
      await page.getByText(/at least 10 characters/i).last().waitFor();
      await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
      await page.getByLabel("Confirm new password").fill(`${NEW_PASSWORD}x`);
      await page.getByRole("button", { name: "Save new password" }).click();
      await page.getByText("The two passwords don't match.").waitFor();

      await page.getByLabel("Confirm new password").fill(NEW_PASSWORD);
      await page.getByRole("button", { name: "Save new password" }).click();
      await page.waitForURL((u) => u.pathname === "/admin");

      const [changed] = await waitForEmail((m) => m.to === TEST_ADMIN.email && /password was changed/i.test(m.subject));
      assert.match(changed.html, /If this was you,/);
      // The reset session is not reported as a separate "new sign-in".
      await new Promise((r) => setTimeout(r, 1500));
      assert.equal((await outbox()).filter(alertsTo(TEST_ADMIN.email)).length, 1, "only the earlier password sign-in alerted");

      // The other session was signed out.
      await goto(elsewherePage, "/admin/leads");
      assert.match(new URL(elsewherePage.url()).pathname, /\/admin\/login/);

      // Old password no longer works; the new one does.
      const fresh = await newContext(browser);
      const freshPage = await fresh.newPage();
      await signInWith(freshPage, TEST_ADMIN.password);
      await freshPage.getByText(/email and password don't match/i).waitFor();
      await signInWith(freshPage, NEW_PASSWORD);
      await freshPage.waitForURL((u) => u.pathname === "/admin");

      // The link only works once.
      const reuse = await newContext(browser);
      const reusePage = await reuse.newPage();
      await reusePage.goto(link);
      await reusePage.getByLabel("New password", { exact: true }).fill(`${NEW_PASSWORD}-2`);
      await reusePage.getByLabel("Confirm new password").fill(`${NEW_PASSWORD}-2`);
      await reusePage.getByRole("button", { name: "Save new password" }).click();
      await reusePage.getByRole("heading", { name: "This link has expired" }).waitFor();

      for (const c of [elsewhere, context, fresh, reuse]) await c.close();
    });

    it("opening the reset page without a link explains what to do", async () => {
      const context = await newContext(browser);
      const page = await context.newPage();
      await goto(page, "/admin/reset-password");
      await page.getByRole("heading", { name: "Reset link missing" }).waitFor();
      assert.ok(await page.getByRole("link", { name: "Send a new reset link" }).isVisible());
      await context.close();
    });
  });
}
