// Seller, dealer and admin journeys for the vehicle-acquisition side of the
// business, plus the empty-inventory state.

import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BASE_URL,
  BROWSERS,
  VEHICLE_ID,
  goto,
  launch,
  login,
  newContext,
  outbox,
  readDb,
  resetDb,
  setTable,
  storedFiles,
  waitForEmail,
} from "./helpers.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const PHOTO = (n) => path.join(here, ".fixtures", `car-0${n}.jpg`);

const leadsFor = (db, email) => (db.leads ?? []).filter((row) => row.email === email);

/** As the admin, make the app drop its cached vehicle lists (deleting an id that doesn't exist revalidates them). */
async function refreshVehicleCache(page) {
  const res = await page.request.delete(`${BASE_URL}/api/admin/vehicles/${VEHICLE_ID(999)}`);
  assert.equal(res.status(), 200);
}

for (const browserName of BROWSERS) {
  describe(`[${browserName}] acquisition journeys`, () => {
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
      it(`hero buttons read View Inventory, Sell Your Car, Source a Car at ${viewport.width}px, with selling emphasised`, async () => {
        const context = await newContext(browser, { viewport });
        const page = await context.newPage();
        await goto(page, "/");
        const buttons = page.locator('section[aria-labelledby="hero-heading"] a.btn');
        assert.deepEqual(
          (await buttons.allTextContents()).map((s) => s.trim()),
          ["View Inventory", "Sell Your Car", "Source a Car"],
        );
        const classes = await buttons.evaluateAll((els) => els.map((el) => el.classList.contains("btn-primary")));
        assert.deepEqual(classes, [false, true, false], "only Sell Your Car is the filled button");
        // Visually in the same order (stacked on phones, side by side on desktop).
        const boxes = await buttons.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y })));
        for (let i = 1; i < boxes.length; i++) {
          assert.ok(boxes[i].y > boxes[i - 1].y + 1 || boxes[i].x > boxes[i - 1].x + 1, "buttons keep their order");
        }
        for (const href of await buttons.evaluateAll((els) => els.map((el) => el.getAttribute("href")))) {
          const res = await page.request.get(BASE_URL + href);
          assert.equal(res.status(), 200, `${href} resolves`);
        }
        await context.close();
      });
    }

    it("a private seller with a dealership offer sends their vehicle with photos", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await goto(page, "/");
      await page.locator('section[aria-labelledby="hero-heading"]').getByRole("link", { name: "Sell Your Car" }).click();
      await page.waitForURL("**/sell-your-car");
      await page.getByRole("heading", { level: 1, name: /your car could be worth more/i }).waitFor();

      const form = page.locator("#evaluate form");
      await form.getByLabel("Year", { exact: true }).fill("2019");
      await form.getByLabel("Make", { exact: true }).fill("Honda");
      await form.getByLabel("Model", { exact: true }).fill("CR-V");
      await form.getByLabel(/^mileage/i).fill("86,000");
      await form.getByLabel("Province", { exact: true }).selectOption("NB");

      // The dealership-offer fields appear only for that situation.
      assert.equal(await form.getByLabel(/dealership's trade-in offer/i).count(), 0);
      await form.getByLabel("I have a dealership trade-in offer").check();
      await form.getByLabel(/dealership's trade-in offer/i).fill("18,500");
      await form.getByLabel(/dealership name/i).fill("Riverview Toyota");

      await form.locator('input[type="file"]').setInputFiles([PHOTO(1), PHOTO(2)]);
      await form.getByText("2 of 8 photos").waitFor();
      await page.waitForFunction(() => [...document.querySelectorAll("#evaluate .sr-only")].filter((el) => el.textContent === "Uploaded").length === 2);

      await form.getByLabel("Full name").fill("Casey Seller");
      await form.getByRole("textbox", { name: "Email", exact: true }).fill("casey.seller@example.test");
      await form.getByLabel("Phone call").check();
      await form.getByRole("button", { name: /send for evaluation/i }).click();
      // Phone becomes required once a call is the preferred method.
      await form.getByText(/add a phone number/i).waitFor();
      await form.getByLabel(/^phone$/i).fill("(506) 555-0199");
      await form.getByRole("button", { name: /send for evaluation/i }).click();

      await page.getByText(/your vehicle details are in/i).waitFor();
      const reference = (await page.getByRole("status").filter({ hasText: /reference/i }).textContent()).match(/EDG-[0-9A-F]{8}/)?.[0];
      assert.ok(reference, "a reference is shown");

      const db = await readDb();
      const [lead] = leadsFor(db, "casey.seller@example.test");
      assert.ok(lead, "the inquiry was stored");
      assert.equal(lead.source, "trade_in");
      assert.equal(lead.status, "new");
      assert.equal(lead.province, "NB");
      assert.equal(lead.reference, reference);
      const submission = db.form_submissions.find((s) => s.lead_id === lead.id);
      assert.equal(submission.payload.offerAmount, "18,500");
      assert.equal(submission.payload.make, "Honda");
      assert.equal(submission.payload.uploadId, undefined, "internal ids aren't stored in the payload");

      const photos = db.inquiry_photos.filter((p) => p.lead_id === lead.id);
      assert.equal(photos.length, 2, "both photos attached");
      const files = await storedFiles();
      for (const photo of photos) assert.ok(files.includes(`inquiry-photos/${photo.storage_path}`));
      assert.equal(files.filter((f) => f.startsWith("inquiry-photos/pending/")).length, 0, "nothing left in pending");

      const sent = await waitForEmail((m) => m.to === "inbox@edgeline.test" || (Array.isArray(m.to) && m.to.includes("inbox@edgeline.test")));
      assert.match(sent[0].subject, /^Trade-in evaluation: /);
      assert.match(sent[0].html, /2 photos attached/);
      assert.ok((await outbox()).some((m) => [].concat(m.to).includes("casey.seller@example.test")), "the seller gets a confirmation");
      await context.close();
    });

    it("the sell form explains what's missing and stores nothing until it's valid", async () => {
      const context = await newContext(browser, { viewport: { width: 375, height: 667 } });
      const page = await context.newPage();
      await goto(page, "/sell-your-car");
      const before = (await readDb()).leads.length;
      await page.locator("#evaluate form").getByRole("button", { name: /send for evaluation/i }).click();
      await page.getByText("Make is required").waitFor();
      await page.getByText("Choose a province").waitFor();
      await page.getByText(/where you're at/i).waitFor();
      assert.equal((await readDb()).leads.length, before);
      await context.close();
    });

    it("photo uploads accept only images, and fake images are not attached", async () => {
      const context = await newContext(browser);
      const page = await context.newPage();
      const bad = await page.request.post(`${BASE_URL}/api/inquiry-uploads`, { data: { type: "application/pdf", size: 1000 } });
      assert.equal(bad.status(), 400);
      const huge = await page.request.post(`${BASE_URL}/api/inquiry-uploads`, { data: { type: "image/jpeg", size: 50 * 1024 * 1024 } });
      assert.equal(huge.status(), 400);

      // A text file uploaded under an image type is dropped when the form is sent.
      const ticket = await (await page.request.post(`${BASE_URL}/api/inquiry-uploads`, { data: { type: "image/jpeg", size: 20 } })).json();
      const put = await page.request.put(ticket.signedUrl, {
        multipart: { cacheControl: "3600", "": { name: "fake.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not really a picture") } },
      });
      assert.equal(put.status(), 200);
      const res = await page.request.post(`${BASE_URL}/api/sell-request`, {
        data: {
          make: "Ford", model: "F-150", province: "ON", circumstance: "sell_outright",
          name: "Pat Tester", email: "pat.tester@example.test", preferredContact: "email", uploadId: ticket.uploadId,
        },
      });
      assert.equal(res.status(), 200);
      const body = await res.json();
      assert.equal(body.photoCount, 0);
      const db = await readDb();
      const [lead] = leadsFor(db, "pat.tester@example.test");
      assert.equal(lead.source, "private_sale");
      assert.equal(db.inquiry_photos.filter((p) => p.lead_id === lead.id).length, 0);
      assert.equal((await storedFiles()).filter((f) => f.includes(ticket.uploadId)).length, 0, "the fake file was deleted");
      await context.close();
    });

    it("the honeypot pretends to succeed but stores nothing", async () => {
      const context = await newContext(browser);
      const page = await context.newPage();
      const before = (await readDb()).leads.length;
      const res = await page.request.post(`${BASE_URL}/api/dealer-request`, { data: { hpField: "bot", dealershipName: "x" } });
      assert.equal(res.status(), 200);
      assert.equal((await readDb()).leads.length, before);
      await context.close();
    });

    it("a dealer requests a fresh trade appraisal", async () => {
      const context = await newContext(browser, { viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      await goto(page, "/dealer-services");
      await page.getByRole("heading", { level: 1, name: /more than a buyer/i }).waitFor();
      await page.getByRole("link", { name: /request a wholesale appraisal/i }).first().click();
      const form = page.locator("#appraisal form");
      await form.getByLabel(/type of request/i).selectOption("fresh_trade");
      await form.getByLabel(/^make/i).fill("Ram");
      await form.getByLabel(/^model/i).fill("1500");
      await form.getByLabel(/^year/i).fill("2021");
      await form.getByLabel(/dealership name/i).fill("Harbourview Auto");
      await form.getByLabel("Your name").fill("Robin Dealer");
      await form.getByLabel(/business email/i).fill("robin@harbourview.example.test");
      await form.getByLabel(/^phone/i).fill("(902) 555-0123");
      await form.getByLabel("Province", { exact: true }).selectOption("NS");
      await form.getByRole("button", { name: /send request/i }).click();
      await page.getByText(/request received/i).waitFor();

      const [lead] = leadsFor(await readDb(), "robin@harbourview.example.test");
      assert.equal(lead.source, "dealer_appraisal");
      assert.equal(lead.province, "NS");
      await context.close();
    });

    it("the admin sees real numbers, filters and searches inquiries, views private photos and archives", async () => {
      const context = await newContext(browser, { viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      await login(page, "/admin");
      await page.getByRole("heading", { level: 1, name: "Dashboard" }).waitFor();
      await page.getByText(/2 new inquiries need a first look/i).waitFor();

      await goto(page, "/admin/leads?category=trade_in");
      await page.getByRole("link", { name: "Renée Gallant", exact: true }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Jordan Avery", exact: true }).count(), 0);

      await goto(page, "/admin/leads?q=northshore");
      await page.getByRole("link", { name: "Northshore Motors", exact: true }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Renée Gallant", exact: true }).count(), 0);

      // Archived inquiries stay out of the main list.
      await goto(page, "/admin/leads");
      assert.equal(await page.getByRole("link", { name: "Old Archive", exact: true }).count(), 0);
      // The old "active" status shows as In Progress.
      assert.equal(await page.getByLabel("Status for Sam Lee").inputValue(), "in_progress");
      await goto(page, "/admin/leads?archived=1");
      await page.getByRole("link", { name: "Old Archive", exact: true }).waitFor();

      await goto(page, `/admin/leads/${VEHICLE_ID(107)}`);
      await page.getByText("Dealership offer").waitFor();
      await page.getByText("Riverview Toyota").waitFor();
      const images = page.getByRole("img", { name: /photo \d from Renée Gallant/i });
      assert.equal(await images.count(), 2);
      await page.waitForFunction(() => [...document.images].filter((i) => i.alt.startsWith("Photo")).every((i) => i.complete && i.naturalWidth > 0));
      // The photo isn't reachable through a public URL.
      const publicRes = await page.request.get(`${process.env.E2E_MOCK_URL ?? "http://127.0.0.1:54329"}/storage/v1/object/public/inquiry-photos/leads/${VEHICLE_ID(107)}/front.jpg`);
      assert.notEqual(publicRes.status(), 200);

      await page.getByRole("radio", { name: /offer made/i }).click();
      await page.getByText(/marked offer made/i).waitFor();
      await page.getByRole("button", { name: /archive inquiry/i }).click();
      await page.getByRole("button", { name: /restore inquiry/i }).waitFor();
      const lead = (await readDb()).leads.find((l) => l.id === VEHICLE_ID(107));
      assert.equal(lead.status, "offer_made");
      assert.ok(lead.archived_at);
      await context.close();
    });

    it("inquiry APIs and photos stay behind admin sign-in", async () => {
      const context = await newContext(browser);
      const page = await context.newPage();
      for (const [method, url] of [
        ["get", "/api/admin/leads"],
        ["put", `/api/admin/leads/${VEHICLE_ID(107)}`],
        ["post", "/api/admin/maintenance/storage-cleanup"],
      ]) {
        const res = await page.request[method](BASE_URL + url, { data: {} });
        assert.equal(res.status(), 401, `${method.toUpperCase()} ${url}`);
      }
      await context.close();
    });

    it("with no vehicles listed, the home and inventory pages say so and point to selling and sourcing", async () => {
      const context = await newContext(browser, { viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await login(page, "/admin");
      await setTable("vehicles", []);
      await refreshVehicleCache(page);
      try {
        await goto(page, "/");
        await page.getByRole("heading", { name: /new inventory arrives regularly/i }).waitFor();
        await goto(page, "/inventory");
        await page.getByText(/no vehicles listed right now/i).waitFor();
        const main = page.locator("main");
        await main.getByRole("link", { name: "Sell Your Car" }).first().waitFor();
        await main.getByRole("link", { name: "Source a Car" }).first().waitFor();
      } finally {
        await resetDb();
        await refreshVehicleCache(page);
        await context.close();
      }
    });

    it("the phone sell bar appears after scrolling, never covers the footer, and stays off the sell page", async () => {
      const context = await newContext(browser, { viewport: { width: 375, height: 667 } });
      const page = await context.newPage();
      await goto(page, "/about");
      const bar = page.locator(".sell-bar");
      assert.match(await bar.getAttribute("class"), /translate-y-full/);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForFunction(() => !document.querySelector(".sell-bar")?.className.includes("translate-y-full"));
      // At the very bottom the last footer line sits above the bar.
      const footerBottom = await page.locator("footer").evaluate((el) => el.getBoundingClientRect().bottom);
      const barTop = await bar.evaluate((el) => el.getBoundingClientRect().top);
      assert.ok(footerBottom <= barTop + 1, `footer ends at ${footerBottom}, bar starts at ${barTop}`);

      await goto(page, "/sell-your-car");
      assert.equal(await page.locator(".sell-bar").count(), 0);
      await context.close();
    });
  });
}
