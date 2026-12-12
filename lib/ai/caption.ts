import { INSTAGRAM_CAPTION_LIMIT, type PostType } from "@/lib/social/types";

const MAX_HASHTAGS = 12;

export const CAPTION_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: ["caption"],
  properties: { caption: { type: "string" } },
};

export const CAPTION_SYSTEM = `You polish Instagram captions for Edgeline Exports, which buys vehicles from private owners and dealerships across Canada and sells them through wholesale, export and retail channels in Canada and the US.

Rewrite the draft so it reads as premium, confident and concise automotive editorial — never pushy or gimmicky.
Rules:
- Use only facts present in the draft or the listing facts. Never add specifications, figures, prices, mileage, history, options, customer details or claims about condition.
- Keep every number exactly as written; don't add new ones.
- Keep the first line format ("FOR SALE | …" or "SOLD | …").
- For a SOLD post, never imply the car is still available.
- Keep a short call to action and the website/contact line from the draft.
- No emojis. End with at most 10 relevant hashtags taken from or close to the draft's hashtags.
- Stay under 1,500 characters.`;

const EMOJI = new RegExp("[\\p{Extended_Pictographic}\\uFE0F\\u200D]", "gu");
const HASHTAG = new RegExp("(^|\\s)#[\\p{L}\\p{N}_]+", "gu");

function numbersIn(text: string): string[] {
  return (text.replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n)));
}

function trimHashtags(caption: string): string {
  let count = 0;
  return caption.replace(HASHTAG, (match) => {
    count += 1;
    return count <= MAX_HASHTAGS ? match : "";
  });
}

export type CaptionCheck = { ok: true; caption: string } | { ok: false; reason: string };

/** Accepts the AI caption only if it stays within the facts we gave it. */
export function validateAiCaption(raw: string, { facts, postType }: { facts: string; postType: PostType }): CaptionCheck {
  const caption = trimHashtags(raw.replace(EMOJI, ""))
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (caption.length < 20) return { ok: false, reason: "The AI returned an empty caption." };
  if (caption.length > INSTAGRAM_CAPTION_LIMIT) return { ok: false, reason: "The AI caption was too long." };

  const known = new Set(numbersIn(facts));
  const unknown = numbersIn(caption).filter((n) => !known.has(n));
  if (unknown.length > 0) {
    return { ok: false, reason: "The AI suggestion included figures that aren't on the listing, so it was discarded." };
  }

  if (postType === "sold" && /\b(for sale|still available|available now|available today)\b/i.test(caption)) {
    return { ok: false, reason: "The AI suggestion implied a sold car is still available, so it was discarded." };
  }

  return { ok: true, caption };
}
