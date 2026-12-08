import { Abril_Fatface, Barlow_Condensed, Plus_Jakarta_Sans } from "next/font/google";
import type { RenderFonts } from "@/lib/social/render";

// Only loaded with the post generator. display: block avoids ever drawing a
// fallback face into an exported image; ensureFonts() waits for them anyway.
const display = Abril_Fatface({ subsets: ["latin"], weight: "400", display: "block", preload: false });
const condensed = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700"], display: "block", preload: false });
const body = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "600"], display: "block", preload: false });

export const POST_FONTS: RenderFonts = {
  display: display.style.fontFamily,
  condensed: condensed.style.fontFamily,
  body: body.style.fontFamily,
};
