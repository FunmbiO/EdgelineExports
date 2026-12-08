// Browser-only. Resizes listing photos to a sensible maximum and re-encodes
// them as JPEG before upload: ~5–10× smaller than straight-from-camera files,
// and JPEG works everywhere the photo is reused (social cards, post export).

const MAX_EDGE = 2560;
const JPEG_QUALITY = 0.86;
const PASSTHROUGH_TYPES = new Set(["image/gif", "image/svg+xml"]);

export interface PreparedUpload {
  blob: Blob;
  fileName: string;
  contentType: string;
}

function safeBaseName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "");
  const cleaned = base
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return cleaned || "photo";
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Step down by halves before the final resize: noticeably sharper than one big jump. */
function drawResized(source: CanvasImageSource, width: number, height: number, targetW: number, targetH: number) {
  let currentW = width;
  let currentH = height;
  let current: CanvasImageSource = source;
  const scratch: HTMLCanvasElement[] = [];

  while (currentW / 2 > targetW && currentH / 2 > targetH) {
    const step = document.createElement("canvas");
    step.width = Math.round(currentW / 2);
    step.height = Math.round(currentH / 2);
    const stepCtx = step.getContext("2d")!;
    stepCtx.imageSmoothingQuality = "high";
    stepCtx.drawImage(current, 0, 0, step.width, step.height);
    scratch.push(step);
    current = step;
    currentW = step.width;
    currentH = step.height;
  }

  const out = document.createElement("canvas");
  out.width = targetW;
  out.height = targetH;
  const ctx = out.getContext("2d")!;
  ctx.fillStyle = "#ffffff"; // JPEG has no alpha
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(current, 0, 0, targetW, targetH);

  scratch.forEach((c) => {
    c.width = 0;
    c.height = 0;
  });
  return out;
}

export async function prepareImageForUpload(file: File): Promise<PreparedUpload> {
  const base = safeBaseName(file.name);
  const passthrough: PreparedUpload = {
    blob: file,
    fileName: `${base}.${(file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg"}`,
    contentType: file.type || "application/octet-stream",
  };

  if (!file.type.startsWith("image/") || PASSTHROUGH_TYPES.has(file.type)) return passthrough;

  let bitmap: ImageBitmap | null = null;
  try {
    // Applies EXIF orientation, so portrait phone shots stay upright.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return passthrough; // format the browser can't decode (e.g. HEIC on desktop Chrome)
  }

  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = drawResized(bitmap, bitmap.width, bitmap.height, targetW, targetH);
    const blob = await canvasToBlob(canvas, "image/jpeg", JPEG_QUALITY);
    canvas.width = 0;
    canvas.height = 0;

    if (!blob) return passthrough;
    // Already a small JPEG that we didn't need to shrink: keep the original bytes.
    if (scale === 1 && file.type === "image/jpeg" && file.size <= blob.size) return passthrough;
    return { blob, fileName: `${base}.jpg`, contentType: "image/jpeg" };
  } finally {
    bitmap.close();
  }
}
