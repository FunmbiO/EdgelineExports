// Browser-only loading of photos, logo and fonts for the slide renderer.

import type { LoadedImage, RenderFonts } from "@/lib/social/render";

const MAX_SOURCE_EDGE = 2048;
const TINY_EDGE = 48;
const LOGO_URL = "/brand/edgeline-logo-white.png";

function scaledCanvas(source: CanvasImageSource, width: number, height: number, maxEdge: number): HTMLCanvasElement {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  let currentW = width;
  let currentH = height;
  let current: CanvasImageSource = source;
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));
  const scratch: HTMLCanvasElement[] = [];

  // Halve repeatedly for big reductions — sharper than one large jump.
  while (currentW / 2 >= targetW && currentH / 2 >= targetH) {
    const step = document.createElement("canvas");
    step.width = Math.round(currentW / 2);
    step.height = Math.round(currentH / 2);
    const ctx = step.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(current, 0, 0, step.width, step.height);
    scratch.push(step);
    current = step;
    currentW = step.width;
    currentH = step.height;
  }

  const out = document.createElement("canvas");
  out.width = targetW;
  out.height = targetH;
  const ctx = out.getContext("2d", { colorSpace: "srgb" } as CanvasRenderingContext2DSettings)!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(current, 0, 0, targetW, targetH);
  scratch.forEach((c) => {
    c.width = 0;
    c.height = 0;
  });
  return out;
}

async function decode(blob: Blob): Promise<ImageBitmap> {
  if (!blob.type.startsWith("image/") && blob.type !== "application/octet-stream" && blob.type !== "") {
    throw new Error(`Not an image (${blob.type})`);
  }
  return createImageBitmap(blob, { imageOrientation: "from-image" });
}

async function fetchBitmap(url: string, signal?: AbortSignal): Promise<ImageBitmap> {
  const res = await fetch(url, { mode: "cors", credentials: "omit", signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return decode(await res.blob());
}

/**
 * Loads a listing photo for canvas use without tainting the canvas: direct
 * CORS fetch first, then the same-origin Next image optimizer (which only
 * serves allow-listed hosts, so it can't be abused as an open proxy).
 */
export async function loadListingImage(url: string, signal?: AbortSignal): Promise<LoadedImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await fetchBitmap(url, signal);
  } catch (directError) {
    if (signal?.aborted) throw directError;
    if (url.startsWith("/")) throw directError;
    bitmap = await fetchBitmap(`/_next/image?url=${encodeURIComponent(url)}&w=${MAX_SOURCE_EDGE}&q=90`, signal);
  }

  try {
    const source = scaledCanvas(bitmap, bitmap.width, bitmap.height, MAX_SOURCE_EDGE);
    const tiny = scaledCanvas(source, source.width, source.height, TINY_EDGE);
    return { source, width: source.width, height: source.height, tiny };
  } finally {
    bitmap.close();
  }
}

export function releaseImage(image: LoadedImage) {
  for (const canvas of [image.source, image.tiny]) {
    if (canvas instanceof HTMLCanvasElement) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

export async function loadLogo(): Promise<{ source: HTMLImageElement; width: number; height: number }> {
  const img = new Image();
  img.decoding = "async";
  img.src = LOGO_URL;
  await img.decode();
  return { source: img, width: img.naturalWidth, height: img.naturalHeight };
}

/** Makes sure every face/weight the renderer uses is loaded before drawing. */
export async function ensureFonts(fonts: RenderFonts): Promise<void> {
  const faces = [
    `400 64px ${fonts.display}`,
    `600 32px ${fonts.condensed}`,
    `700 32px ${fonts.condensed}`,
    `400 32px ${fonts.body}`,
    `600 32px ${fonts.body}`,
  ];
  await Promise.all(faces.map((face) => document.fonts.load(face, "AaBb0123 SOLD FOR SALE").catch(() => [])));
  await document.fonts.ready;
}

// ------------------------------------------------------------------
// Export
// ------------------------------------------------------------------

export function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode the image."))), "image/jpeg", quality),
  );
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke later: some browsers read the URL asynchronously after click().
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function buildZip(files: { path: string; data: Blob | string }[]): Promise<Blob> {
  const { zipSync, strToU8 } = await import("fflate");
  const entries: Record<string, [Uint8Array, { level: 0 | 6 }]> = {};
  for (const file of files) {
    const bytes = typeof file.data === "string" ? strToU8(file.data) : new Uint8Array(await file.data.arrayBuffer());
    // JPEGs are already compressed; storing them avoids wasted CPU.
    entries[file.path] = [bytes, { level: typeof file.data === "string" ? 6 : 0 }];
  }
  return new Blob([zipSync(entries)], { type: "application/zip" });
}

/**
 * Phones and tablets, where browsers save downloads to a Files/Downloads
 * folder rather than the photo library, and iOS allows only one download
 * per tap. iPadOS reports itself as a Mac, so touch support is checked too.
 */
export function isPhoneOrTablet(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod|Android/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function canShareFiles(files: File[]): boolean {
  return typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files });
}
