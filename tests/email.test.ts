import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contactTeamEmail,
  customAdminEmail,
  inquiryClientEmail,
  inquiryTeamEmail,
  acquisitionTeamEmail,
  dealerClientEmail,
  sellerClientEmail,
  sourcingClientEmail,
  sourcingTeamEmail,
  contactClientEmail,
  reportRequestClientEmail,
} from "../lib/email/templates";
import { EMAIL_LOGO } from "../lib/email/logo";
import { BUSINESS_INBOX } from "../lib/email/inbox";
import { emailVehicleImage } from "../lib/email/vehicle-image";

const vehicle = {
  vehicleLabel: "2023 Porsche 911 GT3 RS",
  vehiclePrice: "$329,000",
  vehicleSlug: "2023-porsche-911-gt3-rs",
  vehicleImage: "https://cdn.example.com/gt3.jpg",
};
const attack = `<img src=x onerror="alert(1)">`;

test("visitor-supplied text is escaped in every template", () => {
  const emails = [
    inquiryTeamEmail({ name: attack, email: "a@example.com", notes: attack, reference: "EDG-1", ...vehicle }),
    inquiryClientEmail({ name: attack, email: "a@example.com", notes: attack, reference: "EDG-1", ...vehicle }),
    contactTeamEmail({ name: "Dana", email: "d@example.com", subject: attack, message: attack }),
    acquisitionTeamEmail({
      categoryLabel: "Private sale",
      title: attack,
      name: "M",
      email: "m@example.com",
      reference: "EDG-2",
      leadId: "lead-2",
      photoCount: 2,
      sections: [{ label: "The vehicle", rows: [["Vehicle", attack]] }],
      note: { label: "Notes", text: attack },
    }),
    sellerClientEmail({ name: attack, email: "m@example.com", reference: "EDG-2", vehicle: attack, rows: [["Vehicle", attack]], photoCount: 0 }),
    dealerClientEmail({ name: "D", email: "d@example.com", reference: "EDG-3", dealership: attack, requestLabel: "Aged inventory", rows: [["Request", attack]] }),
    customAdminEmail({ to: "c@example.com", subject: attack, message: attack }),
  ];
  for (const email of emails) {
    assert.ok(!email.html.includes("<img src=x"), "raw tag must not appear");
    assert.ok(email.html.includes("&lt;img src=x"), "escaped tag appears");
  }
});

test("the header logo is embedded, not loaded from the website", () => {
  const { html } = inquiryClientEmail({ name: "Jordan", email: "j@example.com", reference: "EDG-1", ...vehicle });
  assert.ok(html.includes(`src="cid:${EMAIL_LOGO.contentId}"`));
  assert.ok(Buffer.from(EMAIL_LOGO.base64, "base64").subarray(1, 4).toString() === "PNG");
});

test("notifications go to the business inbox and replies go to the customer", () => {
  const team = inquiryTeamEmail({ name: "Jordan Avery", email: "jordan@example.com", phone: "(506) 555-0142", reference: "EDG-1", leadId: "lead-1", ...vehicle });
  assert.equal(team.to, BUSINESS_INBOX);
  assert.equal(team.replyTo, "jordan@example.com");
  assert.ok(team.html.includes("/admin/leads/lead-1"));
  assert.ok(team.html.includes('href="tel:5065550142"'));

  const client = inquiryClientEmail({ name: "Jordan Avery", email: "jordan@example.com", reference: "EDG-1", ...vehicle });
  assert.equal(client.to, "jordan@example.com");
  assert.equal(client.replyTo, undefined, "customer replies fall back to the business inbox");
  assert.ok(client.html.includes("Thanks, Jordan."));
});

test("form option codes are shown as their labels", () => {
  const sourcing = sourcingTeamEmail({ name: "P", email: "p@example.com", reference: "EDG-3", make: "Porsche", budget: "150k-250k" });
  assert.ok(sourcing.html.includes("$150k – $250k"));
});

test("seller notifications link the lead and say how many photos came with it", () => {
  const team = acquisitionTeamEmail({
    categoryLabel: "Trade-in evaluation",
    title: "Jordan wants to sell a 2019 Honda CR-V",
    name: "Jordan",
    email: "j@example.com",
    phone: "(506) 555-0142",
    reference: "EDG-4",
    leadId: "lead-4",
    photoCount: 3,
    sections: [{ label: "Situation", rows: [["Dealership offer", "18,500"]] }],
  });
  assert.equal(team.to, BUSINESS_INBOX);
  assert.equal(team.replyTo, "j@example.com");
  assert.match(team.subject, /^Trade-in evaluation: /);
  assert.ok(team.html.includes("/admin/leads/lead-4"));
  assert.ok(team.html.includes("3 photos attached"));
  assert.ok(team.text.includes("18,500"));
});

test("customer emails don't promise reply times or services nobody confirmed", () => {
  const vehicleFields = { vehicleLabel: "2019 Honda CR-V", vehiclePrice: "$24,000", vehicleSlug: "2019-honda-cr-v" };
  const emails = [
    inquiryClientEmail({ name: "J", email: "j@example.com", phone: "1", reference: "EDG-1", ...vehicleFields }),
    reportRequestClientEmail({ name: "J", email: "j@example.com", reference: "EDG-1", ...vehicleFields }),
    sourcingClientEmail({ name: "J", email: "j@example.com", reference: "EDG-1" }),
    contactClientEmail({ name: "J", email: "j@example.com", message: "Hello there" }),
    sellerClientEmail({ name: "J", email: "j@example.com", reference: "EDG-1", vehicle: "2019 Honda CR-V", rows: [], photoCount: 0 }),
    dealerClientEmail({ name: "J", email: "j@example.com", reference: "EDG-1", dealership: "Acme Motors", requestLabel: "Aged inventory", rows: [] }),
  ];
  for (const email of emails) {
    for (const body of [email.html, email.text]) {
      assert.doesNotMatch(body, /24 hours|business day|consign|door-to-door|to your door|inspection report/i, email.subject);
    }
  }
});

test("every email has a plain-text version", () => {
  const { text } = inquiryTeamEmail({ name: "Jordan", email: "j@example.com", reference: "EDG-9", ...vehicle });
  assert.match(text, /EDG-9/);
  assert.ok(!/<[a-z]/i.test(text));
});

test("vehicle photos in emails must be absolute http(s) URLs", () => {
  assert.equal(emailVehicleImage([{ url: "https://cdn.example.com/b.jpg", sortOrder: 2 }, { url: "https://cdn.example.com/a.jpg", sortOrder: 1 }]), "https://cdn.example.com/a.jpg");
  assert.equal(emailVehicleImage([{ url: "/local.jpg" }]), null);
  assert.equal(emailVehicleImage(null), null);
});
