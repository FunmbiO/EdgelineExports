// Browser-only Canvas 2D renderer for Instagram carousel slides. All layout
// is in export pixels (1080 wide); previews draw the same thing through a
// scaled context, so the downloaded JPEG always matches the preview.

import {
  CAR_BODY_PATH,
  CAR_DETAIL_PATHS,
  CAR_LIGHT_PATHS,
  CAR_WHEELS,
  spokePaths,
} from "@/components/loading/car-silhouette";
import { placeImage, type Box } from "@/lib/social/plan";
import { POST_FORMATS, type PostContent, type PostFormat, type Slide } from "@/lib/social/types";

export interface RenderFonts {
  display: string;
  condensed: string;
  body: string;
}

export interface LoadedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  /** Tiny copy used to draw soft, blurred backdrops cheaply and cross-browser. */
  tiny: CanvasImageSource;
}

export interface RenderAssets {
  fonts: RenderFonts;
  logo: { source: CanvasImageSource; width: number; height: number };
  getImage: (url: string | undefined) => LoadedImage | undefined;
}

export interface RenderInput {
  slide: Slide;
  index: number;
  total: number;
  coverUrl?: string;
  content: PostContent;
  format: PostFormat;
  assets: RenderAssets;
}

const BLACK = "#0a0a0a";
const RED = "#c41e2a";
const WHITE = "#ffffff";

type Ctx = CanvasRenderingContext2D;

// ------------------------------------------------------------------
// Text helpers
// ------------------------------------------------------------------

function font(ctx: Ctx, weight: number, size: number, family: string) {
  ctx.font = `${weight} ${size}px ${family}`;
}

function trackedWidth(ctx: Ctx, text: string, tracking: number): number {
  let width = 0;
  for (const char of Array.from(text)) width += ctx.measureText(char).width;
  return width + tracking * Math.max(0, Array.from(text).length - 1);
}

/** Letter-spaced text (canvas letterSpacing isn't supported everywhere). */
function drawTracked(ctx: Ctx, text: string, x: number, y: number, tracking: number, align: "left" | "right" | "center" = "left") {
  const width = trackedWidth(ctx, text, tracking);
  let cursor = align === "left" ? x : align === "right" ? x - width : x - width / 2;
  ctx.textAlign = "left";
  for (const char of Array.from(text)) {
    ctx.fillText(char, cursor, y);
    cursor += ctx.measureText(char).width + tracking;
  }
  return width;
}

function wrapWords(ctx: Ctx, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !line) line = candidate;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Largest size (stepping down) at which text wraps into maxLines; ellipsises as a last resort. */
function fitLines(
  ctx: Ctx,
  text: string,
  { maxWidth, maxLines, maxSize, minSize, weight, family }: { maxWidth: number; maxLines: number; maxSize: number; minSize: number; weight: number; family: string },
): { lines: string[]; size: number } {
  for (let size = maxSize; size >= minSize; size -= 2) {
    font(ctx, weight, size, family);
    const lines = wrapWords(ctx, text, maxWidth);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) return { lines, size };
  }
  font(ctx, weight, minSize, family);
  const lines = wrapWords(ctx, text, maxWidth).slice(0, maxLines);
  let last = lines[lines.length - 1] ?? "";
  while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
  if (lines.length) lines[lines.length - 1] = last === lines[lines.length - 1] ? last : `${last.trimEnd()}…`;
  return { lines, size: minSize };
}

// ------------------------------------------------------------------
// Shapes, photos, backdrops
// ------------------------------------------------------------------

/** The brand's slanted parallelogram (echoes the logo swoosh). */
function parallelogram(ctx: Ctx, x: number, y: number, width: number, height: number, slant = 0.28) {
  const offset = height * slant;
  ctx.beginPath();
  ctx.moveTo(x + offset, y);
  ctx.lineTo(x + width + offset, y);
  ctx.lineTo(x + width, y + height);
  ctx.lineTo(x, y + height);
  ctx.closePath();
  ctx.fill();
}

function verticalShade(ctx: Ctx, y0: number, y1: number, stops: [number, number][], width: number) {
  const gradient = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [at, alpha] of stops) gradient.addColorStop(at, `rgba(10,10,10,${alpha})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, Math.min(y0, y1), width, Math.abs(y1 - y0));
}

function drawPhoto(ctx: Ctx, image: LoadedImage, box: Box, slide: Slide) {
  const p = placeImage(image, box, slide.transform);
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.width, box.height);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image.source, p.x, p.y, p.width, p.height);
  ctx.restore();
}

function drawBackdrop(ctx: Ctx, W: number, H: number, content: PostContent, image?: LoadedImage, glow: "soft" | "strong" = "soft") {
  ctx.fillStyle = BLACK;
  ctx.fillRect(0, 0, W, H);

  if (image && content.backdrop === "blur") {
    // Upscaling a ~48px copy with smoothing reads as a deep blur in every browser.
    const p = placeImage({ width: image.width, height: image.height }, { x: 0, y: 0, width: W, height: H }, { fit: "fill", zoom: 1.15, offsetX: 0, offsetY: 0 });
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.globalAlpha = 0.9;
    ctx.drawImage(image.tiny, p.x, p.y, p.width, p.height);
    ctx.restore();
    ctx.fillStyle = "rgba(10,10,10,0.62)";
    ctx.fillRect(0, 0, W, H);
  }

  const radial = ctx.createRadialGradient(W * 0.5, H * (glow === "strong" ? 0.42 : 0.92), 0, W * 0.5, H * (glow === "strong" ? 0.42 : 0.92), W * 0.9);
  radial.addColorStop(0, `rgba(196,30,42,${glow === "strong" ? 0.22 : 0.12})`);
  radial.addColorStop(1, "rgba(196,30,42,0)");
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, W, H);
}

function drawLogo(ctx: Ctx, assets: RenderAssets, position: PostContent["logoPosition"], width: number, margin: number, W: number, top = margin) {
  const { source, width: lw, height: lh } = assets.logo;
  const height = (lh / lw) * width;
  const x = position === "top-right" ? W - margin - width : margin;
  ctx.drawImage(source, x, top, width, height);
  return { x, y: top, width, height };
}

function drawAccentBar(ctx: Ctx, W: number, H: number) {
  ctx.fillStyle = RED;
  ctx.fillRect(0, H - 8, W, 8);
}

function drawCarOutline(ctx: Ctx, centerX: number, centerY: number, width: number) {
  const scale = width / 660;
  ctx.save();
  ctx.translate(centerX - width / 2, centerY - 100 * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 2.2;
  ctx.stroke(new Path2D(CAR_BODY_PATH));
  ctx.lineWidth = 1.4;
  CAR_DETAIL_PATHS.forEach((d) => ctx.stroke(new Path2D(d)));
  for (const { cx, cy } of CAR_WHEELS) {
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx, cy, 25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.stroke(new Path2D(spokePaths(cx, cy)));
  }
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2.6;
  CAR_LIGHT_PATHS.forEach((d) => ctx.stroke(new Path2D(d)));
  ctx.restore();
}

function vehicleLabel(content: PostContent) {
  return [content.make, content.model, content.trim].filter((p) => p.trim()).join(" ");
}

function counterText(index: number, total: number) {
  return `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
}

// ------------------------------------------------------------------
// Cover text block (shared by full-bleed and framed covers)
// ------------------------------------------------------------------

interface TextBlock {
  height: number;
  draw: (bottom: number) => void;
}

function coverTextBlock(ctx: Ctx, content: PostContent, fonts: RenderFonts, W: number, M: number, compact: boolean): TextBlock {
  const maxWidth = W - M * 2;
  const sold = content.postType === "sold";
  const headline = content.headline.trim().toUpperCase();
  const titleText = [content.make, content.model].filter((p) => p.trim()).join(" ") || "Edgeline Exports";
  const title = fitLines(ctx, titleText, {
    maxWidth,
    maxLines: 2,
    maxSize: compact ? 92 : 108,
    minSize: 58,
    weight: 400,
    family: fonts.display,
  });
  const titleLineHeight = title.size * 1.04;
  const trim = content.trim.trim().toUpperCase();
  const price = content.showPrice && content.priceText.trim() ? content.priceText.trim() : "";

  const soldSize = compact ? 150 : 184;
  const headlineHeight = !headline ? 0 : sold ? soldSize * 0.86 + 30 : 62;
  const parts = {
    headline: headlineHeight ? headlineHeight + 34 : 0,
    year: content.year.trim() ? 40 + 18 : 0,
    title: title.lines.length * titleLineHeight,
    trim: trim ? 18 + 44 : 0,
    price: price ? 34 + 48 : 0,
  };
  const height = Object.values(parts).reduce((a, b) => a + b, 0);

  return {
    height,
    draw: (bottom: number) => {
      let y = bottom - height;
      ctx.textBaseline = "alphabetic";

      if (headline) {
        if (sold) {
          // Oversized, slanted like the wordmark, with a red swoosh bar under it.
          font(ctx, 700, soldSize, fonts.condensed);
          const capHeight = soldSize * 0.72;
          const baseline = y + capHeight + 4;
          ctx.save();
          ctx.translate(M, baseline);
          ctx.transform(1, 0, -0.18, 1, 0, 0);
          ctx.fillStyle = WHITE;
          const w = drawTracked(ctx, headline, 0, 0, 6);
          ctx.restore();
          ctx.fillStyle = RED;
          parallelogram(ctx, M - 4, baseline + 14, Math.min(maxWidth, w * 0.92), 16, 0.9);
        } else {
          font(ctx, 700, 32, fonts.condensed);
          const textWidth = trackedWidth(ctx, headline, 9);
          ctx.fillStyle = RED;
          parallelogram(ctx, M - 6, y, textWidth + 64, 62, 0.28);
          ctx.fillStyle = WHITE;
          drawTracked(ctx, headline, M + 26, y + 43, 9);
        }
        y += parts.headline;
      }

      if (content.year.trim()) {
        font(ctx, 600, 30, fonts.condensed);
        ctx.fillStyle = "rgba(255,255,255,0.72)";
        drawTracked(ctx, content.year.trim(), M, y + 30, 10);
        y += parts.year;
      }

      font(ctx, 400, title.size, fonts.display);
      ctx.fillStyle = WHITE;
      ctx.textAlign = "left";
      title.lines.forEach((line, i) => ctx.fillText(line, M, y + title.size * 0.86 + i * titleLineHeight));
      y += parts.title;

      if (trim) {
        font(ctx, 600, 40, fonts.condensed);
        ctx.fillStyle = "rgba(255,255,255,0.88)";
        drawTracked(ctx, trim, M, y + 18 + 34, 5);
        y += parts.trim;
      }

      if (price) {
        ctx.fillStyle = RED;
        ctx.fillRect(M, y + 34 - 2, 40, 3);
        font(ctx, 600, 44, fonts.condensed);
        ctx.fillStyle = WHITE;
        drawTracked(ctx, price, M + 58, y + 34 + 12, 2);
      }
    },
  };
}

// ------------------------------------------------------------------
// Slides
// ------------------------------------------------------------------

function renderCover(ctx: Ctx, input: RenderInput, W: number, H: number) {
  const { content, assets, slide, format } = input;
  const M = format === "square" ? 64 : 72;
  const image = assets.getImage(slide.imageUrl);
  const block = coverTextBlock(ctx, content, assets.fonts, W, M, format === "square");
  const textBottom = H - M - 8;
  const logoWidth = format === "square" ? 190 : 220;

  const logoBottom = M + (logoWidth * assets.logo.height) / assets.logo.width;
  const framedBox = {
    x: 0,
    y: logoBottom + 36,
    width: W,
    height: Math.max(0, textBottom - block.height - 48 - (logoBottom + 36)),
  };
  // Too little room for a framed photo (long title on a square post): go full-bleed.
  const fullBleed = image && (slide.transform.fit === "fill" || framedBox.height < H * 0.3);

  if (image && fullBleed) {
    drawPhoto(ctx, image, { x: 0, y: 0, width: W, height: H }, slide);
    verticalShade(ctx, 0, 300, [[0, 0.62], [1, 0]], W);
    const shadeTop = Math.max(0, textBottom - block.height - 220);
    verticalShade(ctx, shadeTop, H, [[0, 0], [0.45, 0.6], [1, 0.94]], W);
  } else {
    drawBackdrop(ctx, W, H, content, image);
    if (image) drawPhoto(ctx, image, framedBox, slide);
    else drawCarOutline(ctx, W / 2, framedBox.y + framedBox.height / 2, Math.min(W - M * 2, 820));
  }

  drawLogo(ctx, assets, content.logoPosition, logoWidth, M, W);
  block.draw(textBottom);
  drawAccentBar(ctx, W, H);
}

function renderPhoto(ctx: Ctx, input: RenderInput, W: number, H: number) {
  const { content, assets, slide, format, index, total } = input;
  const M = format === "square" ? 56 : 64;
  const image = assets.getImage(slide.imageUrl);
  const logoWidth = 150;
  const label = content.showModelOnPhotos ? vehicleLabel(content).toUpperCase() : "";
  const showCounter = content.showSlideNumbers;
  const counterAtTop = content.logoPosition === "top-left";

  if (!image || slide.transform.fit === "fill") {
    if (image) drawPhoto(ctx, image, { x: 0, y: 0, width: W, height: H }, slide);
    else drawBackdrop(ctx, W, H, content);
    verticalShade(ctx, 0, 220, [[0, 0.5], [1, 0]], W);
    if (label || (showCounter && !counterAtTop)) verticalShade(ctx, H - 260, H, [[0, 0], [1, 0.7]], W);
  } else {
    drawBackdrop(ctx, W, H, content, image);
    const top = M + 90;
    drawPhoto(ctx, image, { x: 0, y: top, width: W, height: H - top - (M + 90) }, slide);
  }

  drawLogo(ctx, assets, content.logoPosition, logoWidth, M, W);

  font(ctx, 600, 24, assets.fonts.condensed);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.textBaseline = "alphabetic";
  if (showCounter) {
    const text = counterText(index, total);
    if (counterAtTop) drawTracked(ctx, text, W - M, M + 26, 4, "right");
    else drawTracked(ctx, text, W - M, H - M, 4, "right");
  }
  if (label) {
    ctx.fillStyle = RED;
    ctx.fillRect(M, H - M - 38, 32, 4);
    font(ctx, 600, 26, assets.fonts.condensed);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    const maxWidth = W - M * 2 - (showCounter && !counterAtTop ? 170 : 0);
    let text = label;
    while (text.length > 4 && trackedWidth(ctx, text, 6) > maxWidth) text = `${text.slice(0, -2).trimEnd()}…`;
    drawTracked(ctx, text, M, H - M, 6);
  }
}

function renderSpecs(ctx: Ctx, input: RenderInput, W: number, H: number) {
  const { content, assets, format, index, total } = input;
  const M = format === "square" ? 64 : 72;
  drawBackdrop(ctx, W, H, { ...content, backdrop: "blur" }, assets.getImage(input.coverUrl));

  const logo = drawLogo(ctx, assets, content.logoPosition, 170, M, W);
  ctx.textBaseline = "alphabetic";

  let y = logo.y + logo.height + (format === "square" ? 70 : 110);
  font(ctx, 600, 26, assets.fonts.condensed);
  ctx.fillStyle = RED;
  drawTracked(ctx, "SPECIFICATIONS", M, y, 10);

  const titleText = [content.year, vehicleLabel(content)].filter((p) => p.trim()).join(" ");
  const title = fitLines(ctx, titleText, { maxWidth: W - M * 2, maxLines: 2, maxSize: 68, minSize: 44, weight: 400, family: assets.fonts.display });
  font(ctx, 400, title.size, assets.fonts.display);
  ctx.fillStyle = WHITE;
  title.lines.forEach((line, i) => ctx.fillText(line, M, y + 24 + title.size * 0.9 + i * title.size * 1.06));
  y += 24 + title.lines.length * title.size * 1.06 + 40;

  const rows = content.specRows.filter((r) => r.label.trim() && r.value.trim()).slice(0, 8);
  const bottom = H - M - 70;
  const rowHeight = rows.length ? Math.min(format === "square" ? 82 : 104, (bottom - y) / rows.length) : 0;
  const labelWidth = 330;

  rows.forEach((row, i) => {
    const top = y + i * rowHeight;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(M, top, W - M * 2, 1.5);
    const baseline = top + rowHeight / 2 + 12;
    font(ctx, 600, 23, assets.fonts.condensed);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    drawTracked(ctx, row.label.toUpperCase(), M, baseline, 5);
    const value = fitLines(ctx, row.value, { maxWidth: W - M * 2 - labelWidth, maxLines: 1, maxSize: 36, minSize: 24, weight: 600, family: assets.fonts.body });
    font(ctx, 600, value.size, assets.fonts.body);
    ctx.fillStyle = WHITE;
    ctx.textAlign = "right";
    ctx.fillText(value.lines[0] ?? "", W - M, baseline);
    ctx.textAlign = "left";
  });
  if (rows.length) {
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(M, y + rows.length * rowHeight, W - M * 2, 1.5);
  }

  font(ctx, 600, 24, assets.fonts.condensed);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  drawTracked(ctx, content.website.toUpperCase(), M, H - M, 6);
  if (content.showSlideNumbers) drawTracked(ctx, counterText(index, total), W - M, H - M, 4, "right");
  drawAccentBar(ctx, W, H);
}

function renderClosing(ctx: Ctx, input: RenderInput, W: number, H: number) {
  const { content, assets, format } = input;
  const M = format === "square" ? 64 : 80;
  const square = format === "square";
  drawBackdrop(ctx, W, H, { ...content, backdrop: "brand" }, undefined, "strong");

  const logoWidth = square ? 380 : 460;
  const logoHeight = (assets.logo.height / assets.logo.width) * logoWidth;
  let y = H * (square ? 0.14 : 0.18);
  ctx.drawImage(assets.logo.source, (W - logoWidth) / 2, y, logoWidth, logoHeight);
  y += logoHeight + (square ? 44 : 64);

  ctx.fillStyle = RED;
  ctx.fillRect(W / 2 - 32, y, 64, 4);
  y += square ? 60 : 84;

  ctx.textBaseline = "alphabetic";
  if (content.closingEyebrow.trim()) {
    font(ctx, 600, 28, assets.fonts.condensed);
    ctx.fillStyle = RED;
    drawTracked(ctx, content.closingEyebrow.trim().toUpperCase(), W / 2, y, 10, "center");
    y += square ? 36 : 48;
  }

  if (content.closingHeadline.trim()) {
    const headline = fitLines(ctx, content.closingHeadline.trim(), { maxWidth: W - M * 2, maxLines: 3, maxSize: square ? 64 : 76, minSize: 44, weight: 400, family: assets.fonts.display });
    font(ctx, 400, headline.size, assets.fonts.display);
    ctx.fillStyle = WHITE;
    ctx.textAlign = "center";
    headline.lines.forEach((line, i) => ctx.fillText(line, W / 2, y + headline.size * 0.9 + i * headline.size * 1.12));
    y += headline.lines.length * headline.size * 1.12 + (square ? 24 : 36);
  }

  if (content.closingBody.trim()) {
    const body = fitLines(ctx, content.closingBody.trim(), { maxWidth: W - M * 2.4, maxLines: 3, maxSize: 34, minSize: 26, weight: 400, family: assets.fonts.body });
    font(ctx, 400, body.size, assets.fonts.body);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.textAlign = "center";
    body.lines.forEach((line, i) => ctx.fillText(line, W / 2, y + body.size + i * body.size * 1.4));
  }

  const footerLines = [content.website.toUpperCase(), ...content.contactLines.filter((l) => l.trim())];
  let footerY = H - M - 8 - (footerLines.length - 1) * 46;
  footerLines.forEach((line, i) => {
    if (i === 0) {
      font(ctx, 600, 34, assets.fonts.condensed);
      ctx.fillStyle = WHITE;
      drawTracked(ctx, line, W / 2, footerY, 7, "center");
    } else {
      font(ctx, 400, 28, assets.fonts.body);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.textAlign = "center";
      ctx.fillText(line, W / 2, footerY);
    }
    footerY += 46;
  });
  ctx.textAlign = "left";
  drawAccentBar(ctx, W, H);
}

export function formatSize(format: PostFormat) {
  return POST_FORMATS[format];
}

/** Draws one slide. The context must already be scaled so 1 unit = 1 export pixel. */
export function renderSlide(ctx: Ctx, input: RenderInput): void {
  const { width: W, height: H } = POST_FORMATS[input.format];
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);

  switch (input.slide.kind) {
    case "cover":
      renderCover(ctx, input, W, H);
      break;
    case "photo":
      renderPhoto(ctx, input, W, H);
      break;
    case "specs":
      renderSpecs(ctx, input, W, H);
      break;
    case "closing":
      renderClosing(ctx, input, W, H);
      break;
  }
  ctx.restore();
}
