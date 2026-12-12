// Branded transactional emails. Email clients support a narrow slice of
// HTML/CSS, so the layout uses nested tables, inline styles and web-safe
// fonts (Georgia stands in for the site's display serif). Every value that
// came from a visitor is escaped. Each email also has a plain-text version.

import { BUSINESS_INBOX } from "@/lib/email/inbox";
import type { RequestContext } from "@/lib/auth/request-context";
import { EMAIL_LOGO } from "@/lib/email/logo";
import { CONTACT, SITE_DISPLAY_DOMAIN, SITE_NAME, SITE_URL, SOCIAL_PROFILES } from "@/lib/site";
import { BUDGET_OPTIONS } from "@/lib/validations/sourcing";

const TEAM_EMAIL = BUSINESS_INBOX;

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Where "Reply" goes. Defaults to the business inbox (see sendEmail). */
  replyTo?: string;
}

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

const C = {
  black: "#0a0a0a",
  red: "#c41e2a",
  ink: "#1c1c1c",
  body: "#3d3d3d",
  muted: "#6e6e6e",
  faint: "#9a9a9a",
  line: "#e9e7e3",
  paper: "#ffffff",
  canvas: "#f2f1ee",
  tint: "#faf9f7",
};
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', Times, serif";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function e(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escaped, with line breaks kept. */
function multiline(value: string): string {
  return e(value.trim()).replace(/\r?\n/g, "<br>");
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name.trim();
}

function link(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

function received(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Moncton",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date());
}

const optionLabel = (options: readonly { value: string; label: string }[], value?: string) =>
  options.find((o) => o.value === value)?.label ?? value;

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

function eyebrow(text: string): string {
  return `<p style="margin:0 0 12px;font-family:${SANS};font-size:11px;line-height:16px;font-weight:700;letter-spacing:2.5px;text-transform:uppercase;color:${C.red};">${e(text)}</p>`;
}

function heading(text: string): string {
  return `<h1 class="h1" style="margin:0 0 16px;font-family:${SERIF};font-size:30px;line-height:36px;font-weight:700;color:${C.ink};">${e(text)}</h1>`;
}

function paragraph(html: string, extra = ""): string {
  return `<p style="margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:24px;color:${C.body};${extra}">${html}</p>`;
}

function spacer(height: number): string {
  return `<div style="height:${height}px;line-height:${height}px;font-size:1px;">&nbsp;</div>`;
}

function sectionLabel(text: string): string {
  return `<p style="margin:0 0 12px;font-family:${SANS};font-size:11px;line-height:16px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${C.faint};">${e(text)}</p>`;
}

function button(label: string, href: string, variant: "solid" | "outline" = "solid"): string {
  const solid = variant === "solid";
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr>
    <td bgcolor="${solid ? C.red : C.paper}" style="background:${solid ? C.red : C.paper};border:1px solid ${solid ? C.red : C.ink};border-radius:2px;">
      <a href="${e(href)}" target="_blank" style="display:inline-block;padding:14px 24px;white-space:nowrap;font-family:${SANS};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;text-decoration:none;color:${solid ? "#ffffff" : C.ink};">${e(label)}</a>
    </td></tr></table>`;
}

/** Buttons side by side on desktop, stacked on phones. */
function buttonRow(buttons: string[]): string {
  if (buttons.length === 0) return "";
  const cells = buttons
    .map((b, i) => `<td class="stack" valign="top" style="padding:0 ${i < buttons.length - 1 ? 10 : 0}px 10px 0;">${b}</td>`)
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${cells}</tr></table>`;
}

function vehicleCard({
  label,
  title,
  price,
  image,
  href,
}: {
  label: string;
  title: string;
  price: string;
  image?: string | null;
  href: string;
}): string {
  const photo = image
    ? `<tr><td style="padding:0;"><a href="${e(href)}" target="_blank"><img src="${e(image)}" width="518" alt="${e(title)}" style="display:block;width:100%;max-width:518px;height:auto;border:0;"></a></td></tr>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${C.line};border-collapse:separate;">
    ${photo}
    <tr><td style="padding:20px 22px;background:${C.tint};">
      <p style="margin:0 0 6px;font-family:${SANS};font-size:10px;line-height:14px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${C.faint};">${e(label)}</p>
      <p style="margin:0 0 4px;font-family:${SERIF};font-size:21px;line-height:27px;font-weight:700;color:${C.ink};">${e(title)}</p>
      <p style="margin:0 0 12px;font-family:${SANS};font-size:17px;line-height:24px;font-weight:700;color:${C.red};">${e(price)}</p>
      <a href="${e(href)}" target="_blank" style="font-family:${SANS};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:${C.ink};text-decoration:none;border-bottom:1px solid ${C.red};padding-bottom:2px;">View listing &rarr;</a>
    </td></tr>
  </table>`;
}

/** Numbered "what happens next" timeline. */
function steps(items: [string, string][]): string {
  const rows = items
    .map(
      ([title, body], i) => `<tr>
      <td width="40" valign="top" style="padding:0 0 ${i < items.length - 1 ? 18 : 0}px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td width="28" height="28" align="center" valign="middle" bgcolor="${C.black}" style="width:28px;height:28px;border-radius:14px;background:${C.black};font-family:${SANS};font-size:13px;line-height:28px;font-weight:700;color:#ffffff;">${i + 1}</td>
        </tr></table>
      </td>
      <td valign="top" style="padding:3px 0 ${i < items.length - 1 ? 18 : 0}px 4px;">
        <p style="margin:0 0 2px;font-family:${SANS};font-size:15px;line-height:22px;font-weight:700;color:${C.ink};">${e(title)}</p>
        <p style="margin:0;font-family:${SANS};font-size:14px;line-height:21px;color:${C.muted};">${e(body)}</p>
      </td>
    </tr>`,
    )
    .join("");
  return `${sectionLabel("What happens next")}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`;
}

/** Label/value rows. Values are escaped here; pass raw strings. */
function details(rows: [string, string | null | undefined, string?][]): string {
  const visible = rows.filter(([, value]) => value && String(value).trim());
  const body = visible
    .map(
      ([label, value, href], i) => `<tr>
      <td class="stack" width="34%" valign="top" style="padding:12px 16px 12px 0;${i ? `border-top:1px solid ${C.line};` : ""}font-family:${SANS};font-size:11px;line-height:18px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:${C.faint};">${e(label)}</td>
      <td class="stack" valign="top" style="padding:12px 0;${i ? `border-top:1px solid ${C.line};` : ""}font-family:${SANS};font-size:15px;line-height:22px;color:${C.ink};word-break:break-word;">${
        href ? `<a href="${e(href)}" style="color:${C.ink};text-decoration:underline;">${multiline(String(value))}</a>` : multiline(String(value))
      }</td>
    </tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${body}</table>`;
}

function quote(label: string, text: string): string {
  return `${sectionLabel(label)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td style="padding:16px 20px;background:${C.tint};border-left:3px solid ${C.red};font-family:${SANS};font-size:15px;line-height:24px;color:${C.ink};">${multiline(text)}</td>
  </tr></table>`;
}

function referenceBlock(reference: string, note = "Quote this if you contact us about this request."): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td style="padding:14px 18px;border:1px dashed #d6d3cd;">
      <span style="font-family:${SANS};font-size:11px;line-height:16px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${C.faint};">Reference</span>
      <span style="white-space:nowrap;font-family:'Courier New',Courier,monospace;font-size:16px;line-height:20px;font-weight:700;letter-spacing:1px;color:${C.ink};padding-left:10px;">${e(reference)}</span>
      <p style="margin:4px 0 0;font-family:${SANS};font-size:12px;line-height:18px;color:${C.faint};">${e(note)}</p>
    </td>
  </tr></table>`;
}

/** Contact strip for customer emails. */
function helpStrip(): string {
  const phones = CONTACT.phones
    .map((p) => `<a href="${telHref(p)}" style="color:${C.ink};text-decoration:none;font-weight:700;">${e(p)}</a>`)
    .join(` <span style="color:${C.faint};">&middot;</span> `);
  return `<tr><td class="px" style="padding:24px 48px;background:${C.tint};border-top:1px solid ${C.line};">
    <p style="margin:0 0 4px;font-family:${SANS};font-size:14px;line-height:21px;font-weight:700;color:${C.ink};">Questions in the meantime?</p>
    <p style="margin:0;font-family:${SANS};font-size:14px;line-height:22px;color:${C.muted};">Just reply to this email, or call ${phones}.</p>
  </td></tr>`;
}

function layout({
  title,
  preheader,
  content,
  audience,
}: {
  title: string;
  preheader: string;
  content: string;
  /** client: confirmations (with help strip) · team: notifications · personal: a written message · security: account alerts */
  audience: "client" | "team" | "personal" | "security";
}): string {
  const instagram = SOCIAL_PROFILES.map(
    (profile) =>
      ` &nbsp;&middot;&nbsp; <a href="${e(profile.url)}" style="color:#bdbdbd;text-decoration:none;">${profile.name}</a>`,
  ).join("");
  const footerNote = {
    client: `You're receiving this because you contacted ${SITE_NAME} through ${e(SITE_DISPLAY_DOMAIN)}.`,
    team: `Sent automatically by ${e(SITE_DISPLAY_DOMAIN)}. Reply to answer the customer directly.`,
    personal: `Sent by ${SITE_NAME}. Reply to this email to reach us directly.`,
    security: `An automated security message about your ${SITE_NAME} dashboard account. We will never ask for your password by email.`,
  }[audience];
  // Invisible filler after the preheader stops clients pulling body text into the preview.
  const filler = "&#8199;&#65279;&#847; ".repeat(40);

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${e(title)}</title>
<style>
  body { margin:0; padding:0; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
  table { border-collapse:collapse; }
  img { -ms-interpolation-mode:bicubic; }
  a { color:${C.ink}; }
  @media only screen and (max-width:620px) {
    .container { width:100% !important; }
    .px { padding-left:24px !important; padding-right:24px !important; }
    .h1 { font-size:25px !important; line-height:31px !important; }
    .stack { display:block !important; width:100% !important; box-sizing:border-box; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.canvas};">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${C.canvas};">${e(preheader)}${filler}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.canvas}" style="background:${C.canvas};">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">
    <tr><td class="px" bgcolor="${C.black}" style="background:${C.black};padding:30px 48px 28px;">
      <a href="${e(SITE_URL)}" target="_blank" style="text-decoration:none;"><img src="cid:${EMAIL_LOGO.contentId}" width="${EMAIL_LOGO.width}" height="${EMAIL_LOGO.height}" alt="${SITE_NAME}" style="display:block;border:0;width:${EMAIL_LOGO.width}px;height:${EMAIL_LOGO.height}px;color:#ffffff;font-family:${SANS};font-size:20px;font-weight:700;"></a>
    </td></tr>
    <tr><td height="4" bgcolor="${C.red}" style="background:${C.red};height:4px;line-height:4px;font-size:1px;">&nbsp;</td></tr>
    <tr><td class="px" bgcolor="${C.paper}" style="background:${C.paper};padding:44px 48px 40px;">
      ${content}
    </td></tr>
    ${audience === "client" ? helpStrip() : ""}
    <tr><td class="px" bgcolor="${C.black}" style="background:${C.black};padding:28px 48px;">
      <p style="margin:0 0 4px;font-family:${SERIF};font-size:16px;line-height:22px;font-style:italic;color:#ffffff;">Driven by <span style="color:${C.red};">Value.</span></p>
      <p style="margin:0 0 14px;font-family:${SANS};font-size:12px;line-height:18px;color:#bdbdbd;">Vehicle acquisition, wholesale &amp; export &middot; Canada &amp; the United States</p>
      <p style="margin:0 0 14px;font-family:${SANS};font-size:12px;line-height:18px;color:#bdbdbd;">
        <a href="${e(SITE_URL)}" style="color:#bdbdbd;text-decoration:none;">${e(SITE_DISPLAY_DOMAIN)}</a> &nbsp;&middot;&nbsp;
        <a href="mailto:${e(CONTACT.email)}" style="color:#bdbdbd;text-decoration:none;">${e(CONTACT.email)}</a>${instagram}
      </p>
      <p style="margin:0;font-family:${SANS};font-size:11px;line-height:16px;color:#8a8a8a;">${footerNote}</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Plain-text versions
// ---------------------------------------------------------------------------

function textEmail(parts: (string | false | null | undefined)[]): string {
  const signature = [
    "—",
    `${SITE_NAME} · Driven by Value.`,
    `${SITE_URL} · ${CONTACT.email} · ${CONTACT.phones.join(" / ")}`,
  ].join("\n");
  return [...parts.filter(Boolean), signature].join("\n\n");
}

function textRows(rows: [string, string | null | undefined, string?][]): string {
  return rows
    .filter(([, value]) => value && String(value).trim())
    .map(([label, value]) => `${label}: ${String(value).trim()}`)
    .join("\n");
}

function textSteps(items: [string, string][]): string {
  return ["What happens next:", ...items.map(([t, b], i) => `${i + 1}. ${t} — ${b}`)].join("\n");
}

// ---------------------------------------------------------------------------
// Shared team (business inbox) notification
// ---------------------------------------------------------------------------

function teamActions({ name, email, phone, subject, leadId }: { name: string; email: string; phone?: string; subject: string; leadId?: string }) {
  const first = firstName(name);
  return buttonRow([
    button(`Reply to ${first}`, `mailto:${email}?subject=${encodeURIComponent(`Re: ${subject}`)}`),
    phone ? button("Call", telHref(phone), "outline") : "",
    button("Open lead", link(leadId ? `/admin/leads/${leadId}` : "/admin/leads"), "outline"),
  ].filter(Boolean));
}

function teamMeta(reference?: string): string {
  return `<p style="margin:0 0 24px;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};">Received ${e(received())}${
    reference ? ` &nbsp;&middot;&nbsp; <span style="white-space:nowrap;font-family:'Courier New',Courier,monospace;color:${C.ink};font-weight:700;">${e(reference)}</span>` : ""
  }</p>`;
}

// ---------------------------------------------------------------------------
// Vehicle inquiry
// ---------------------------------------------------------------------------

interface VehicleFields {
  vehicleLabel: string;
  vehiclePrice: string;
  vehicleSlug: string;
  vehicleImage?: string | null;
}

export function inquiryClientEmail({
  name,
  email,
  phone,
  notes,
  vehicleLabel,
  vehiclePrice,
  vehicleSlug,
  vehicleImage,
  reference,
}: {
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  reference: string;
} & VehicleFields): EmailMessage {
  const first = firstName(name);
  const href = link(`/inventory/${vehicleSlug}`);
  const next: [string, string][] = [
    ["We check the car for you", "Availability and anything specific you asked about."],
    [phone ? "We call or email you" : "We email you", "A real person, not an autoresponder, with answers and next steps."],
    ["You decide, no pressure", "Take your time. Ask us anything before you commit."],
  ];
  return {
    to: email,
    subject: `Your inquiry on the ${vehicleLabel} is confirmed`,
    html: layout({
      title: "Inquiry confirmed",
      preheader: `Thanks ${first}, your inquiry on the ${vehicleLabel} is with our team.`,
      audience: "client",
      content: [
        eyebrow("Inquiry confirmed"),
        heading(`Thanks, ${first}. We're on it.`),
        paragraph(`Your inquiry on the <strong style="color:${C.ink};">${e(vehicleLabel)}</strong> has reached our team. Here's what you sent us and what happens next.`),
        spacer(8),
        vehicleCard({ label: "Your vehicle", title: vehicleLabel, price: vehiclePrice, image: vehicleImage, href }),
        spacer(36),
        steps(next),
        spacer(32),
        sectionLabel("Your details"),
        details([
          ["Name", name],
          ["Email", email],
          ["Phone", phone],
          ["Notes", notes],
        ]),
        spacer(28),
        referenceBlock(reference),
        spacer(32),
        button("View the listing", href),
      ].join(""),
    }),
    text: textEmail([
      `Hi ${first},`,
      `Thanks for your inquiry on the ${vehicleLabel} (${vehiclePrice}). Our team will be in touch.`,
      textSteps(next),
      textRows([["Name", name], ["Email", email], ["Phone", phone], ["Notes", notes]]),
      `Reference: ${reference}`,
      `View the listing: ${href}`,
    ]),
  };
}

export function inquiryTeamEmail({
  name,
  email,
  phone,
  notes,
  vehicleLabel,
  vehiclePrice,
  vehicleSlug,
  vehicleImage,
  reference,
  leadId,
}: {
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  reference: string;
  leadId?: string;
} & VehicleFields): EmailMessage {
  const href = link(`/inventory/${vehicleSlug}`);
  return {
    to: TEAM_EMAIL,
    replyTo: email,
    subject: `New inquiry: ${vehicleLabel} — ${name}`,
    html: layout({
      title: "New vehicle inquiry",
      preheader: `${name}${phone ? ` (${phone})` : ""} is interested in the ${vehicleLabel}.`,
      audience: "team",
      content: [
        eyebrow("New lead · Vehicle inquiry"),
        heading(`${name} is interested in the ${vehicleLabel}`),
        teamMeta(reference),
        teamActions({ name, email, phone, subject: `Your inquiry on the ${vehicleLabel}`, leadId }),
        spacer(28),
        sectionLabel("Customer"),
        details([
          ["Name", name],
          ["Email", email, `mailto:${email}`],
          ["Phone", phone, phone ? telHref(phone) : undefined],
        ]),
        notes ? spacer(24) + quote("Their message", notes) : "",
        spacer(32),
        vehicleCard({ label: "Vehicle", title: vehicleLabel, price: vehiclePrice, image: vehicleImage, href }),
      ].join(""),
    }),
    text: textEmail([
      `New inquiry: ${name} is interested in the ${vehicleLabel} (${vehiclePrice}).`,
      textRows([["Name", name], ["Email", email], ["Phone", phone], ["Message", notes], ["Listing", href], ["Reference", reference]]),
      `Open in dashboard: ${link(leadId ? `/admin/leads/${leadId}` : "/admin/leads")}`,
    ]),
  };
}

// ---------------------------------------------------------------------------
// Vehicle report request
// ---------------------------------------------------------------------------

export function reportRequestClientEmail({
  name,
  email,
  phone,
  vehicleLabel,
  vehiclePrice,
  vehicleSlug,
  vehicleImage,
  reference,
}: {
  name: string;
  email: string;
  phone?: string;
  reference: string;
} & VehicleFields): EmailMessage {
  const first = firstName(name);
  const href = link(`/inventory/${vehicleSlug}`);
  const next: [string, string][] = [
    ["We prepare your report", "The details we have on file for this car."],
    ["It's sent to this address", "We email it once it's ready."],
    ["Ask us anything", "We'll walk you through the report and answer your questions."],
  ];
  return {
    to: email,
    subject: `Your report request for the ${vehicleLabel} is confirmed`,
    html: layout({
      title: "Report request confirmed",
      preheader: `We've received your report request for the ${vehicleLabel}.`,
      audience: "client",
      content: [
        eyebrow("Report request confirmed"),
        heading(`Request received, ${first}.`),
        paragraph(`We're preparing the report for the <strong style="color:${C.ink};">${e(vehicleLabel)}</strong> and will email it to you once it's ready.`),
        spacer(8),
        vehicleCard({ label: "Report for", title: vehicleLabel, price: vehiclePrice, image: vehicleImage, href }),
        spacer(36),
        steps(next),
        spacer(32),
        sectionLabel("Your details"),
        details([
          ["Name", name],
          ["Email", email],
          ["Phone", phone],
        ]),
        spacer(28),
        referenceBlock(reference),
        spacer(32),
        button("View the listing", href),
      ].join(""),
    }),
    text: textEmail([
      `Hi ${first},`,
      `We're preparing the report for the ${vehicleLabel} and will email it to you once it's ready.`,
      textSteps(next),
      textRows([["Name", name], ["Email", email], ["Phone", phone]]),
      `Reference: ${reference}`,
      `View the listing: ${href}`,
    ]),
  };
}

export function reportRequestTeamEmail({
  name,
  email,
  phone,
  vehicleLabel,
  vehiclePrice,
  vehicleSlug,
  vehicleImage,
  reference,
  leadId,
}: {
  name: string;
  email: string;
  phone?: string;
  reference: string;
  leadId?: string;
} & VehicleFields): EmailMessage {
  const href = link(`/inventory/${vehicleSlug}`);
  return {
    to: TEAM_EMAIL,
    replyTo: email,
    subject: `Report request: ${vehicleLabel} — ${name}`,
    html: layout({
      title: "New report request",
      preheader: `${name} wants the report for the ${vehicleLabel}.`,
      audience: "team",
      content: [
        eyebrow("New lead · Report request"),
        heading(`${name} wants the report for the ${vehicleLabel}`),
        teamMeta(reference),
        teamActions({ name, email, phone, subject: `Report: ${vehicleLabel}`, leadId }),
        spacer(28),
        sectionLabel("Customer"),
        details([
          ["Name", name],
          ["Email", email, `mailto:${email}`],
          ["Phone", phone, phone ? telHref(phone) : undefined],
        ]),
        spacer(32),
        vehicleCard({ label: "Vehicle", title: vehicleLabel, price: vehiclePrice, image: vehicleImage, href }),
      ].join(""),
    }),
    text: textEmail([
      `Report request: ${name} wants the report for the ${vehicleLabel}.`,
      textRows([["Name", name], ["Email", email], ["Phone", phone], ["Listing", href], ["Reference", reference]]),
      `Open in dashboard: ${link(leadId ? `/admin/leads/${leadId}` : "/admin/leads")}`,
    ]),
  };
}

// ---------------------------------------------------------------------------
// Sourcing ("We find it")
// ---------------------------------------------------------------------------

export function sourcingClientEmail({ name, email, reference }: { name: string; email: string; reference: string }): EmailMessage {
  const first = firstName(name);
  const next: [string, string][] = [
    ["We review your wish list", "Spec, budget, colour and must-haves."],
    ["We search our network", "Our industry contacts across Canada and the US."],
    ["We come back with options", "What we found, with pricing, for you to consider."],
  ];
  return {
    to: email,
    subject: "We're on the hunt for your next car",
    html: layout({
      title: "Sourcing request received",
      preheader: `Thanks ${first}, your sourcing request is with our team.`,
      audience: "client",
      content: [
        eyebrow("Sourcing request received"),
        heading(`We're on the hunt, ${first}.`),
        paragraph("Thanks for telling us what you're after. Our team will review your request and come back to you with options."),
        spacer(16),
        steps(next),
        spacer(32),
        referenceBlock(reference),
        spacer(32),
        button("Browse current inventory", link("/inventory")),
      ].join(""),
    }),
    text: textEmail([
      `Hi ${first},`,
      "Thanks for telling us what you're after. Our team will review your request and come back to you with options.",
      textSteps(next),
      `Reference: ${reference}`,
      `Browse current inventory: ${link("/inventory")}`,
    ]),
  };
}

export function sourcingTeamEmail({
  name,
  email,
  phone,
  location,
  reference,
  make,
  model,
  yearRange,
  budget,
  color,
  mileage,
  options,
  notes,
  leadId,
}: {
  name: string;
  email: string;
  phone?: string;
  location?: string;
  reference: string;
  make: string;
  model?: string;
  yearRange?: string;
  budget?: string;
  color?: string;
  mileage?: string;
  options?: string;
  notes?: string;
  leadId?: string;
}): EmailMessage {
  const wanted = [make, model].filter(Boolean).join(" ");
  const budgetLabel = optionLabel(BUDGET_OPTIONS, budget);
  return {
    to: TEAM_EMAIL,
    replyTo: email,
    subject: `Sourcing request: ${wanted} — ${name}`,
    html: layout({
      title: "New sourcing request",
      preheader: `${name} wants you to find a ${wanted}${budgetLabel ? ` (${budgetLabel})` : ""}.`,
      audience: "team",
      content: [
        eyebrow("New lead · Sourcing request"),
        heading(`${name} wants you to find a ${wanted}`),
        teamMeta(reference),
        teamActions({ name, email, phone, subject: `Your ${wanted} search`, leadId }),
        spacer(28),
        sectionLabel("Wish list"),
        details([
          ["Make", make],
          ["Model", model],
          ["Years", yearRange],
          ["Budget", budgetLabel],
          ["Colour", color],
          ["Mileage", mileage],
          ["Options", options],
        ]),
        notes ? spacer(24) + quote("Their notes", notes) : "",
        spacer(28),
        sectionLabel("Customer"),
        details([
          ["Name", name],
          ["Email", email, `mailto:${email}`],
          ["Phone", phone, phone ? telHref(phone) : undefined],
          ["Location", location],
        ]),
      ].join(""),
    }),
    text: textEmail([
      `Sourcing request: ${name} wants a ${wanted}.`,
      textRows([
        ["Make", make], ["Model", model], ["Years", yearRange], ["Budget", budgetLabel], ["Colour", color],
        ["Mileage", mileage], ["Options", options], ["Notes", notes],
      ]),
      textRows([["Name", name], ["Email", email], ["Phone", phone], ["Location", location], ["Reference", reference]]),
      `Open in dashboard: ${link(leadId ? `/admin/leads/${leadId}` : "/admin/leads")}`,
    ]),
  };
}

// ---------------------------------------------------------------------------
// Selling a vehicle to us (private owners and dealers)
// ---------------------------------------------------------------------------

export type DetailRow = [string, string | null | undefined, string?];

export function sellerClientEmail({
  name,
  email,
  reference,
  vehicle,
  rows,
  photoCount,
}: {
  name: string;
  email: string;
  reference: string;
  vehicle: string;
  rows: DetailRow[];
  photoCount: number;
}): EmailMessage {
  const first = firstName(name);
  const next: [string, string][] = [
    ["We review your vehicle", "We look at the details you sent and whether we can make a competitive offer."],
    ["We talk through your options", "Including, where it applies, an eligible dealership trade-in arrangement."],
    ["You decide how to move forward", "If the arrangement works for you, we coordinate the next steps together."],
  ];
  const withPhotos: DetailRow[] = [...rows, ["Photos", photoCount ? `${photoCount} attached` : null]];
  return {
    to: email,
    subject: `We've received the details of your ${vehicle}`,
    html: layout({
      title: "Vehicle details received",
      preheader: `Thanks ${first}, our team will review your ${vehicle}.`,
      audience: "client",
      content: [
        eyebrow("Vehicle details received"),
        heading(`Thanks, ${first}. We'll take a look.`),
        paragraph(`Your <strong style="color:${C.ink};">${e(vehicle)}</strong> is with our acquisition team. We'll review it and be in touch about what we can offer.`),
        spacer(16),
        steps(next),
        spacer(32),
        sectionLabel("What you sent"),
        details(withPhotos),
        spacer(28),
        referenceBlock(reference),
        spacer(32),
        button("How selling to us works", link("/sell-your-car")),
      ].join(""),
    }),
    text: textEmail([
      `Hi ${first},`,
      `Your ${vehicle} is with our acquisition team. We'll review it and be in touch about what we can offer.`,
      textSteps(next),
      textRows(withPhotos),
      `Reference: ${reference}`,
    ]),
  };
}

export function dealerClientEmail({
  name,
  email,
  reference,
  dealership,
  requestLabel,
  rows,
}: {
  name: string;
  email: string;
  reference: string;
  dealership: string;
  requestLabel: string;
  rows: DetailRow[];
}): EmailMessage {
  const first = firstName(name);
  return {
    to: email,
    subject: `${requestLabel}: request received`,
    html: layout({
      title: "Dealer request received",
      preheader: `Thanks ${first}, ${dealership}'s request is with our wholesale team.`,
      audience: "client",
      content: [
        eyebrow(`Dealer services · ${requestLabel}`),
        heading(`Thanks, ${first}. We're on it.`),
        paragraph(`${e(dealership)}'s request is with our wholesale team. We'll review it and be in touch with you directly.`),
        spacer(16),
        sectionLabel("What you sent"),
        details(rows),
        spacer(28),
        referenceBlock(reference),
        spacer(32),
        button("Dealer services", link("/dealer-services")),
      ].join(""),
    }),
    text: textEmail([
      `Hi ${first},`,
      `${dealership}'s request is with our wholesale team. We'll review it and be in touch with you directly.`,
      textRows(rows),
      `Reference: ${reference}`,
    ]),
  };
}

/** Business-inbox notification for the acquisition and dealer forms. */
export function acquisitionTeamEmail({
  categoryLabel,
  title,
  name,
  email,
  phone,
  reference,
  leadId,
  photoCount,
  sections,
  note,
}: {
  categoryLabel: string;
  title: string;
  name: string;
  email: string;
  phone?: string;
  reference: string;
  leadId: string;
  photoCount: number;
  sections: { label: string; rows: DetailRow[] }[];
  note?: { label: string; text?: string };
}): EmailMessage {
  const photos = photoCount ? `${photoCount} photo${photoCount === 1 ? "" : "s"} attached. Open the lead to view them.` : null;
  return {
    to: TEAM_EMAIL,
    replyTo: email,
    subject: `${categoryLabel}: ${title} (${name})`,
    html: layout({
      title: `New ${categoryLabel.toLowerCase()}`,
      preheader: `${title}${photoCount ? ` · ${photoCount} photo${photoCount === 1 ? "" : "s"}` : ""}`,
      audience: "team",
      content: [
        eyebrow(`New lead · ${categoryLabel}`),
        heading(title),
        teamMeta(reference),
        teamActions({ name, email, phone, subject: title, leadId }),
        photos ? spacer(8) + paragraph(e(photos), `font-size:14px;color:${C.muted};`) : "",
        ...sections.flatMap((section) => [spacer(24), sectionLabel(section.label), details(section.rows)]),
        note?.text ? spacer(24) + quote(note.label, note.text) : "",
      ].join(""),
    }),
    text: textEmail([
      `${categoryLabel}: ${title}`,
      ...sections.map((section) => `${section.label}\n${textRows(section.rows)}`),
      note?.text && `${note.label}:\n${note.text.trim()}`,
      photos,
      `Reference: ${reference}`,
      `Open in dashboard: ${link(`/admin/leads/${leadId}`)}`,
    ]),
  };
}

// ---------------------------------------------------------------------------
// Contact form
// ---------------------------------------------------------------------------

export function contactClientEmail({
  name,
  email,
  subject,
  message,
}: {
  name: string;
  email: string;
  subject?: string;
  message?: string;
}): EmailMessage {
  const first = firstName(name);
  return {
    to: email,
    subject: "We've got your message",
    html: layout({
      title: "Message received",
      preheader: `Thanks ${first}, your message is with our team.`,
      audience: "client",
      content: [
        eyebrow("Message received"),
        heading(`Thanks for reaching out, ${first}.`),
        paragraph("Your message is with our team and we'll be in touch."),
        message ? spacer(12) + quote(subject ? `Your message · ${subject}` : "Your message", message) : "",
        spacer(32),
        button("Browse current inventory", link("/inventory")),
      ].join(""),
    }),
    text: textEmail([
      `Hi ${first},`,
      "Your message is with our team and we'll be in touch.",
      message && `Your message${subject ? ` (${subject})` : ""}:\n${message.trim()}`,
    ]),
  };
}

export function contactTeamEmail({
  name,
  email,
  subject,
  message,
  reference,
}: {
  name: string;
  email: string;
  subject: string;
  message: string;
  reference?: string;
}): EmailMessage {
  return {
    to: TEAM_EMAIL,
    replyTo: email,
    subject: `New message: ${subject} — ${name}`,
    html: layout({
      title: "New contact message",
      preheader: `${name}: ${message.slice(0, 120)}`,
      audience: "team",
      content: [
        eyebrow(`New message · ${subject}`),
        heading(`${name} sent you a message`),
        teamMeta(reference),
        quote("Message", message),
        spacer(28),
        buttonRow([button(`Reply to ${firstName(name)}`, `mailto:${email}?subject=${encodeURIComponent(`Re: ${subject}`)}`)]),
        spacer(20),
        sectionLabel("From"),
        details([
          ["Name", name],
          ["Email", email, `mailto:${email}`],
          ["Topic", subject],
        ]),
      ].join(""),
    }),
    text: textEmail([
      `New message from ${name} (${email}) · ${subject}`,
      message.trim(),
      reference && `Reference: ${reference}`,
    ]),
  };
}

// ---------------------------------------------------------------------------
// One-off email written in the dashboard
// ---------------------------------------------------------------------------

// Free text from the admin: escaped, with paragraphs and line breaks kept.
export function customAdminEmail({ to, subject, message }: { to: string; subject: string; message: string }): EmailMessage {
  const paragraphs = message
    .trim()
    .split(/\n{2,}/)
    .map((block) => paragraph(multiline(block), "margin:0 0 18px;font-size:16px;line-height:26px;color:#2a2a2a;"))
    .join("");
  const phones = CONTACT.phones.map((p) => `<a href="${telHref(p)}" style="color:${C.muted};text-decoration:none;">${e(p)}</a>`).join(" &middot; ");
  return {
    to,
    subject,
    html: layout({
      title: subject,
      preheader: message.trim().slice(0, 140),
      audience: "personal",
      content: [
        paragraphs,
        spacer(8),
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-top:20px;border-top:1px solid ${C.line};">
          <p style="margin:0 0 2px;font-family:${SERIF};font-size:17px;line-height:24px;font-weight:700;color:${C.ink};">The ${SITE_NAME} team</p>
          <p style="margin:0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};">${phones} &middot; <a href="${e(SITE_URL)}" style="color:${C.muted};text-decoration:none;">${e(SITE_DISPLAY_DOMAIN)}</a></p>
        </td></tr></table>`,
      ].join(""),
    }),
    text: textEmail([message.trim(), `The ${SITE_NAME} team`]),
  };
}

// ---------------------------------------------------------------------------
// Account security (dashboard sign-ins and passwords)
// ---------------------------------------------------------------------------

function contextRows(context: RequestContext): [string, string | null | undefined][] {
  return [
    ["When", context.when],
    ["Device", context.device],
    ["Location", context.location ? `${context.location} (approximate)` : null],
    ["IP address", context.ip],
  ];
}

/** The "if this was you" notice, with what to do if it wasn't. */
function ignoreNotice(ifYou: string, ifNot: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td style="padding:18px 20px;background:${C.tint};border:1px solid ${C.line};">
      <p style="margin:0 0 8px;font-family:${SANS};font-size:15px;line-height:23px;color:${C.ink};"><strong>If this was you,</strong> ${e(ifYou)}</p>
      <p style="margin:0;font-family:${SANS};font-size:15px;line-height:23px;color:${C.body};"><strong style="color:${C.red};">If this wasn't you,</strong> ${e(ifNot)}</p>
    </td>
  </tr></table>`;
}

function textContext(context: RequestContext): string {
  return textRows(contextRows(context));
}

export function signInAlertEmail({ to, context }: { to: string; context: RequestContext }): EmailMessage {
  const resetHref = link(`/admin/forgot-password?email=${encodeURIComponent(to)}`);
  return {
    to,
    subject: `New sign-in to your ${SITE_NAME} dashboard`,
    html: layout({
      title: "New sign-in",
      preheader: `Your dashboard account was signed in to from ${context.device}${context.location ? ` near ${context.location}` : ""}.`,
      audience: "security",
      content: [
        eyebrow("Security alert"),
        heading("New sign-in to your dashboard"),
        paragraph(`Your ${SITE_NAME} admin account <strong style="color:${C.ink};">${e(to)}</strong> was just signed in to.`),
        spacer(8),
        details(contextRows(context)),
        spacer(28),
        ignoreNotice(
          "you can ignore this email. No action is needed.",
          "reset your password right away. Resetting it signs out every other session.",
        ),
        spacer(28),
        button("Reset password", resetHref),
      ].join(""),
    }),
    text: textEmail([
      `New sign-in to your ${SITE_NAME} dashboard (${to}).`,
      textContext(context),
      "If this was you, you can ignore this email. No action is needed.",
      `If this wasn't you, reset your password right away (it signs out every other session): ${resetHref}`,
    ]),
  };
}

export function passwordResetEmail({ to, resetUrl, context }: { to: string; resetUrl: string; context: RequestContext }): EmailMessage {
  return {
    to,
    subject: `Reset your ${SITE_NAME} dashboard password`,
    html: layout({
      title: "Reset your password",
      preheader: "Use the link inside to choose a new password. If you didn't ask for this, ignore this email.",
      audience: "security",
      content: [
        eyebrow("Password reset"),
        heading("Reset your password"),
        paragraph(`Someone asked to reset the password for the ${SITE_NAME} dashboard account <strong style="color:${C.ink};">${e(to)}</strong>. Use the button below to choose a new one.`),
        spacer(8),
        button("Choose a new password", resetUrl),
        spacer(14),
        `<p style="margin:0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};">This link works once and expires after a short time. If the button doesn't work, copy this address into your browser:<br><a href="${e(resetUrl)}" style="color:${C.muted};word-break:break-all;">${e(resetUrl)}</a></p>`,
        spacer(28),
        ignoreNotice(
          "use the button above. The link works once.",
          "you can safely ignore this email. Your password won't change, and nobody can use this link without access to your inbox.",
        ),
        spacer(28),
        sectionLabel("Request details"),
        details(contextRows(context)),
      ].join(""),
    }),
    text: textEmail([
      `Someone asked to reset the password for the ${SITE_NAME} dashboard account ${to}.`,
      `Choose a new password (link works once and expires after a short time):\n${resetUrl}`,
      "If this wasn't you, you can safely ignore this email. Your password won't change.",
      textContext(context),
    ]),
  };
}

export function passwordChangedEmail({ to, context }: { to: string; context: RequestContext }): EmailMessage {
  const resetHref = link(`/admin/forgot-password?email=${encodeURIComponent(to)}`);
  return {
    to,
    subject: `Your ${SITE_NAME} dashboard password was changed`,
    html: layout({
      title: "Password changed",
      preheader: "Your dashboard password was just changed. If this was you, ignore this email.",
      audience: "security",
      content: [
        eyebrow("Security alert"),
        heading("Your password was changed"),
        paragraph(`The password for the ${SITE_NAME} dashboard account <strong style="color:${C.ink};">${e(to)}</strong> was just changed, and every other session was signed out.`),
        spacer(8),
        details(contextRows(context)),
        spacer(28),
        ignoreNotice(
          "you can ignore this email. No action is needed.",
          "reset your password immediately to lock the account again, and check who has access to your email inbox.",
        ),
        spacer(28),
        button("Reset password", resetHref),
      ].join(""),
    }),
    text: textEmail([
      `The password for the ${SITE_NAME} dashboard account ${to} was just changed.`,
      textContext(context),
      "If this was you, you can ignore this email. No action is needed.",
      `If this wasn't you, reset your password immediately: ${resetHref}`,
    ]),
  };
}
