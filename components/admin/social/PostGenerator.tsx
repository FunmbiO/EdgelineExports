"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SlideCanvas from "@/components/admin/social/SlideCanvas";
import SparkleIcon from "@/components/admin/ai/SparkleIcon";
import { POST_FONTS } from "@/components/admin/social/post-fonts";
import {
  buildZip,
  canShareFiles,
  canvasToJpeg,
  downloadBlob,
  ensureFonts,
  loadListingImage,
  loadLogo,
  releaseImage,
} from "@/lib/social/assets";
import { buildCaption, countHashtags } from "@/lib/social/caption";
import {
  DEFAULT_TRANSFORM,
  buildDefaultSlides,
  defaultContent,
  newSlideId,
  placeImage,
  postFolderName,
  slideFileName,
  suggestedFit,
  type PlanVehicle,
} from "@/lib/social/plan";
import { renderSlide, type LoadedImage, type RenderAssets } from "@/lib/social/render";
import {
  INSTAGRAM_CAPTION_LIMIT,
  MAX_SLIDES,
  MIN_RECOMMENDED_SLIDES,
  POST_FORMATS,
  type PostContent,
  type PostFormat,
  type PostType,
  type Slide,
} from "@/lib/social/types";
import { CONTACT, SITE_DISPLAY_DOMAIN } from "@/lib/site";
import { getVehicleTitle } from "@/lib/vehicle-specs";

export type SocialVehicle = PlanVehicle & { id: string; description: string | null };

const STATUS_LABEL: Record<string, string> = {
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
  draft: "Draft",
};

const KIND_LABEL: Record<Slide["kind"], string> = {
  cover: "Cover",
  photo: "Photo",
  specs: "Specs",
  closing: "Closing",
};

const inputClass =
  "mt-1.5 w-full border border-edgeline-border bg-edgeline-black px-3 py-2 font-body text-sm text-edgeline-white placeholder:text-edgeline-white/30 focus:border-edgeline-red focus:outline-none";
const labelClass = "block font-condensed text-[11px] uppercase tracking-wider text-edgeline-white/60";
const ghostButton =
  "border border-edgeline-white/25 px-3 py-2 font-condensed text-xs uppercase tracking-wider text-edgeline-white/80 transition-colors hover:border-edgeline-red hover:text-edgeline-red disabled:cursor-not-allowed disabled:opacity-40";

type Tab = "slides" | "text" | "caption";

function statusWarning(postType: PostType, status: string): string | null {
  if (postType === "sold" && status !== "sold") {
    return `This listing is still marked ${STATUS_LABEL[status] ?? status}. Generating a SOLD post doesn't change its status — update the listing separately when the sale is final.`;
  }
  if (postType === "for-sale" && status !== "available") {
    return `This listing is marked ${STATUS_LABEL[status] ?? status}, not Available. Double-check before posting it as for sale.`;
  }
  return null;
}

export default function PostGenerator({
  vehicle,
  postType,
  aiEnabled,
  onClose,
}: {
  vehicle: SocialVehicle;
  postType: PostType;
  aiEnabled: boolean;
  onClose: () => void;
}) {
  const title = getVehicleTitle(vehicle);
  const photoUrls = useMemo(() => vehicle.images.map((img) => img.url).filter(Boolean), [vehicle.images]);

  const [format, setFormat] = useState<PostFormat>("portrait");
  const [content, setContent] = useState<PostContent>(() => defaultContent(vehicle, postType));
  const [slides, setSlides] = useState<Slide[]>(() => buildDefaultSlides(vehicle));
  const [selectedId, setSelectedId] = useState<string>(() => slides[0]?.id ?? "");
  const [tab, setTab] = useState<Tab>("slides");

  const captionDefaults = useMemo(
    () => ({ showPrice: content.showPrice, website: SITE_DISPLAY_DOMAIN, phone: CONTACT.phones[0] }),
    [content.showPrice],
  );
  const [caption, setCaption] = useState(() => buildCaption(vehicle, postType, captionDefaults));
  const [captionBeforeAi, setCaptionBeforeAi] = useState<string | null>(null);
  const [captionBusy, setCaptionBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const [assets, setAssets] = useState<RenderAssets | null>(null);
  const [assetsVersion, setAssetsVersion] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const imagesRef = useRef(new Map<string, LoadedImage>());

  const [exportState, setExportState] = useState<{ done: number; total: number; label: string } | null>(null);
  const [notice, setNotice] = useState<{ tone: "error" | "info"; text: string } | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const previewWrapRef = useRef<HTMLDivElement>(null);
  const [previewWidth, setPreviewWidth] = useState(420);

  const { width: W, height: H } = POST_FORMATS[format];
  const selectedIndex = Math.max(0, slides.findIndex((s) => s.id === selectedId));
  const selected = slides[selectedIndex];
  const coverUrl = slides.find((s) => s.kind === "cover")?.imageUrl;
  const warning = statusWarning(postType, vehicle.status);

  // ------------------------------------------------------------------
  // Assets
  // ------------------------------------------------------------------

  useEffect(() => {
    const controller = new AbortController();
    const images = imagesRef.current;
    let cancelled = false;

    (async () => {
      try {
        const [logo] = await Promise.all([loadLogo(), ensureFonts(POST_FONTS)]);
        if (cancelled) return;
        const renderAssets: RenderAssets = {
          fonts: POST_FONTS,
          logo,
          getImage: (url) => (url ? images.get(url) : undefined),
        };
        setAssets(renderAssets);

        const failed: string[] = [];
        await Promise.all(
          photoUrls.map(async (url) => {
            try {
              const image = await loadListingImage(url, controller.signal);
              if (cancelled) return releaseImage(image);
              images.set(url, image);
              setAssetsVersion((v) => v + 1);
            } catch {
              if (!cancelled) failed.push(url);
            }
          }),
        );
        if (cancelled) return;
        setFailedUrls(failed);

        // First load: landscape photos default to "fit" so the whole car shows.
        setSlides((prev) =>
          prev.map((slide) => {
            const image = slide.imageUrl ? images.get(slide.imageUrl) : undefined;
            if (!image || slide.kind === "cover") return slide;
            return { ...slide, transform: { ...slide.transform, fit: suggestedFit(image, POST_FORMATS.portrait) } };
          }),
        );
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Couldn't load the post assets.");
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      images.forEach(releaseImage);
      images.clear();
    };
  }, [photoUrls]);

  // ------------------------------------------------------------------
  // Dialog behaviour
  // ------------------------------------------------------------------

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !exportState) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, exportState]);

  useEffect(() => {
    const el = previewWrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const byHeight = (height * W) / H;
      setPreviewWidth(Math.max(200, Math.floor(Math.min(width, byHeight, 560))));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [W, H]);

  // ------------------------------------------------------------------
  // Slide editing
  // ------------------------------------------------------------------

  const updateSlide = (id: string, patch: Partial<Slide["transform"]>) =>
    setSlides((prev) => prev.map((s) => (s.id === id ? { ...s, transform: { ...s.transform, ...patch } } : s)));

  const moveSlide = (from: number, to: number) => {
    if (from === to || from <= 0 || to <= 0 || to >= slides.length) return; // cover stays first
    setSlides((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const removeSlide = (id: string) => {
    const slide = slides.find((s) => s.id === id);
    if (!slide || slide.kind === "cover") return;
    const index = slides.indexOf(slide);
    setSlides((prev) => prev.filter((s) => s.id !== id));
    setSelectedId(slides[Math.max(0, index - 1)]?.id ?? slides[0].id);
  };

  const includedPhotos = new Set(slides.filter((s) => s.imageUrl).map((s) => s.imageUrl!));

  const togglePhoto = (url: string) => {
    if (includedPhotos.has(url)) {
      setSlides((prev) =>
        prev
          .map((s) => (s.kind === "cover" && s.imageUrl === url ? { ...s, imageUrl: undefined } : s))
          .filter((s) => !(s.kind === "photo" && s.imageUrl === url)),
      );
      return;
    }
    if (slides.length >= MAX_SLIDES) {
      setNotice({ tone: "info", text: `Instagram carousels hold up to ${MAX_SLIDES} slides.` });
      return;
    }
    setSlides((prev) => {
      const cover = prev[0];
      if (cover && !cover.imageUrl) return [{ ...cover, imageUrl: url }, ...prev.slice(1)];
      const insertAt = prev.findIndex((s, i) => i > 0 && s.kind !== "photo");
      const image = imagesRef.current.get(url);
      const slide: Slide = {
        id: newSlideId(),
        kind: "photo",
        imageUrl: url,
        transform: { ...DEFAULT_TRANSFORM, fit: image ? suggestedFit(image, POST_FORMATS[format]) : "fill" },
      };
      const next = [...prev];
      next.splice(insertAt === -1 ? next.length : insertAt, 0, slide);
      return next;
    });
  };

  const setCoverPhoto = (url: string) => {
    setSlides((prev) => {
      const cover = prev[0];
      const previous = cover.imageUrl;
      return prev.map((s, i) => {
        if (i === 0) return { ...s, imageUrl: url, transform: { ...DEFAULT_TRANSFORM } };
        if (s.kind === "photo" && s.imageUrl === url) return previous ? { ...s, imageUrl: previous } : s;
        return s;
      }).filter((s, i) => !(i > 0 && s.kind === "photo" && s.imageUrl === undefined));
    });
    setSelectedId(slides[0].id);
  };

  const toggleExtraSlide = (kind: "specs" | "closing") => {
    const existing = slides.find((s) => s.kind === kind);
    if (existing) {
      setSlides((prev) => prev.filter((s) => s.kind !== kind));
      return;
    }
    if (slides.length >= MAX_SLIDES) return;
    setSlides((prev) => {
      const slide: Slide = { id: newSlideId(), kind, transform: { ...DEFAULT_TRANSFORM } };
      if (kind === "closing") return [...prev, slide];
      const closingIndex = prev.findIndex((s) => s.kind === "closing");
      const next = [...prev];
      next.splice(closingIndex === -1 ? next.length : closingIndex, 0, slide);
      return next;
    });
  };

  const resetAll = () => {
    const fresh = buildDefaultSlides(vehicle);
    setSlides(
      fresh.map((slide) => {
        const image = slide.imageUrl ? imagesRef.current.get(slide.imageUrl) : undefined;
        return image && slide.kind !== "cover" ? { ...slide, transform: { ...slide.transform, fit: suggestedFit(image, POST_FORMATS[format]) } } : slide;
      }),
    );
    setSelectedId(fresh[0].id);
    setContent(defaultContent(vehicle, postType));
    setNotice({ tone: "info", text: "Slides and text reset to the defaults." });
  };

  // Drag on the large preview to reposition a zoomed or filled photo.
  const dragRef = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const onPreviewPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!selected?.imageUrl) return;
    const image = imagesRef.current.get(selected.imageUrl);
    if (!image) return;
    const canvas = e.currentTarget;
    canvas.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, offsetX: selected.transform.offsetX, offsetY: selected.transform.offsetY };
    const placement = placeImage(image, { x: 0, y: 0, width: W, height: H }, selected.transform);
    const overflowX = Math.max(1, placement.width - W);
    const overflowY = Math.max(1, placement.height - H);
    const unitsPerPx = W / previewWidth;

    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      const dx = (ev.clientX - dragRef.current.x) * unitsPerPx;
      const dy = (ev.clientY - dragRef.current.y) * unitsPerPx;
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      updateSlide(selected.id, {
        offsetX: clamp(dragRef.current.offsetX - (dx * 2) / overflowX),
        offsetY: clamp(dragRef.current.offsetY - (dy * 2) / overflowY),
      });
    };
    const onUp = () => {
      dragRef.current = null;
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
  };

  // ------------------------------------------------------------------
  // Export
  // ------------------------------------------------------------------

  const folder = postFolderName(vehicle, postType);

  const renderJpeg = useCallback(
    async (slide: Slide, index: number): Promise<Blob> => {
      if (!assets) throw new Error("Assets are still loading.");
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d", { colorSpace: "srgb" } as CanvasRenderingContext2DSettings);
      if (!ctx) throw new Error("Canvas isn't available in this browser.");
      renderSlide(ctx, { slide, index, total: slides.length, coverUrl, content, format, assets });
      try {
        return await canvasToJpeg(canvas, 0.92);
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    },
    [assets, W, H, slides.length, coverUrl, content, format],
  );

  const runExport = async (label: string, job: (progress: (done: number) => void) => Promise<void>) => {
    setNotice(null);
    setExportState({ done: 0, total: slides.length, label });
    try {
      await job((done) => setExportState({ done, total: slides.length, label }));
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return; // share sheet dismissed
      setNotice({ tone: "error", text: err instanceof Error ? err.message : "Export failed. Please try again." });
    } finally {
      setExportState(null);
    }
  };

  const renderAll = async (progress: (done: number) => void) => {
    const blobs: { name: string; blob: Blob }[] = [];
    for (let i = 0; i < slides.length; i++) {
      blobs.push({ name: slideFileName(slides[i], i), blob: await renderJpeg(slides[i], i) });
      progress(i + 1);
      await new Promise((r) => setTimeout(r, 0)); // keep the UI responsive
    }
    return blobs;
  };

  const downloadZip = () =>
    runExport("Building ZIP", async (progress) => {
      const blobs = await renderAll(progress);
      const zip = await buildZip([
        ...blobs.map((b) => ({ path: `${folder}/${b.name}`, data: b.blob })),
        { path: `${folder}/caption.txt`, data: caption },
      ]);
      downloadBlob(zip, `${folder}.zip`);
    });

  const downloadAll = () =>
    runExport("Rendering slides", async (progress) => {
      const blobs = await renderAll(progress);
      for (const b of blobs) {
        downloadBlob(b.blob, `${folder}-${b.name}`);
        await new Promise((r) => setTimeout(r, 350)); // browsers throttle bursts of downloads
      }
    });

  const downloadCurrent = () =>
    runExport("Rendering slide", async () => {
      downloadBlob(await renderJpeg(selected, selectedIndex), `${folder}-${slideFileName(selected, selectedIndex)}`);
    });

  const [shareSupported, setShareSupported] = useState(false);
  useEffect(() => {
    try {
      setShareSupported(canShareFiles([new File([""], "test.jpg", { type: "image/jpeg" })]));
    } catch {
      setShareSupported(false);
    }
  }, []);

  const shareAll = () =>
    runExport("Preparing photos", async (progress) => {
      const blobs = await renderAll(progress);
      const files = blobs.map((b) => new File([b.blob], `${folder}-${b.name}`, { type: "image/jpeg" }));
      if (!canShareFiles(files)) throw new Error("This browser can't share these files — use Download instead.");
      await navigator.share({ files, title: title, text: caption });
    });

  // ------------------------------------------------------------------
  // Caption
  // ------------------------------------------------------------------

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
    } catch {
      const area = document.createElement("textarea");
      area.value = caption;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const refineCaption = async () => {
    setCaptionBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/ai/caption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleId: vehicle.id, postType, draft: caption, showPrice: content.showPrice }),
      });
      const json = (await res.json().catch(() => null)) as { caption?: string; error?: string } | null;
      if (!res.ok || !json?.caption) {
        throw new Error(res.status === 401 ? "Your admin session has expired. Sign in again." : json?.error ?? "Couldn't refine the caption.");
      }
      setCaptionBeforeAi(caption);
      setCaption(json.caption);
    } catch (err) {
      setNotice({ tone: "error", text: err instanceof Error ? err.message : "Couldn't refine the caption." });
    } finally {
      setCaptionBusy(false);
    }
  };

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------

  const slideCountNote =
    slides.length < MIN_RECOMMENDED_SLIDES
      ? `${slides.length} slides — add the specs/closing slides or more photos to reach ${MIN_RECOMMENDED_SLIDES}.`
      : `${slides.length} of ${MAX_SLIDES} slides`;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-generator-title"
      className="fixed inset-0 z-[60] flex flex-col bg-edgeline-black text-edgeline-white outline-none"
    >
      <header className="flex items-center justify-between gap-4 border-b border-edgeline-border px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="font-condensed text-[11px] uppercase tracking-[0.25em] text-edgeline-red">
            {postType === "sold" ? "Sold post" : "For sale post"} · Instagram carousel
          </p>
          <h2 id="post-generator-title" className="truncate font-display text-xl sm:text-2xl">
            {title}
          </h2>
        </div>
        <button type="button" onClick={onClose} disabled={Boolean(exportState)} className={ghostButton} aria-label="Close post generator">
          Close
        </button>
      </header>

      {(warning || loadError || failedUrls.length > 0 || notice) && (
        <div className="space-y-2 border-b border-edgeline-border px-4 py-3 sm:px-6" aria-live="polite">
          {warning && <p className="border-l-2 border-amber-500 pl-3 font-body text-xs text-amber-200">{warning}</p>}
          {loadError && <p className="border-l-2 border-edgeline-red pl-3 font-body text-xs text-edgeline-white">{loadError}</p>}
          {failedUrls.length > 0 && (
            <p className="border-l-2 border-amber-500 pl-3 font-body text-xs text-amber-200">
              {failedUrls.length} photo{failedUrls.length === 1 ? "" : "s"} couldn&apos;t be loaded and will show as a branded
              placeholder. Remove {failedUrls.length === 1 ? "it" : "them"} under Photos, or close and try again.
            </p>
          )}
          {notice && (
            <p className={`border-l-2 pl-3 font-body text-xs ${notice.tone === "error" ? "border-edgeline-red text-edgeline-white" : "border-edgeline-white/40 text-edgeline-white/70"}`}>
              {notice.text}
            </p>
          )}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {/* Preview */}
        <section aria-label="Preview" className="flex min-h-[420px] flex-col border-b border-edgeline-border lg:min-h-0 lg:flex-1 lg:border-b-0 lg:border-r">
          <div ref={previewWrapRef} className="flex min-h-0 flex-1 items-center justify-center p-4 sm:p-6">
            {assets ? (
              <SlideCanvas
                slide={selected}
                index={selectedIndex}
                total={slides.length}
                coverUrl={coverUrl}
                content={content}
                format={format}
                assets={assets}
                assetsVersion={assetsVersion}
                displayWidth={previewWidth}
                ariaLabel={`Slide ${selectedIndex + 1} of ${slides.length}: ${KIND_LABEL[selected.kind]}`}
                onPointerDown={onPreviewPointerDown}
                className={`shadow-2xl shadow-black/60 ${selected.imageUrl ? "cursor-grab active:cursor-grabbing" : ""} touch-none`}
              />
            ) : (
              <div
                className="flex items-center justify-center border border-edgeline-border font-condensed text-xs uppercase tracking-wider text-edgeline-white/40"
                style={{ width: previewWidth, height: (previewWidth * H) / W }}
              >
                {loadError ? "Preview unavailable" : "Loading photos & fonts…"}
              </div>
            )}
          </div>

          <ol className="flex gap-2 overflow-x-auto border-t border-edgeline-border px-4 py-3 sm:px-6" aria-label="Slides">
            {slides.map((slide, index) => (
              <li
                key={slide.id}
                draggable={index > 0}
                onDragStart={(e) => e.dataTransfer.setData("text/plain", String(index))}
                onDragOver={(e) => index > 0 && e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  moveSlide(Number(e.dataTransfer.getData("text/plain")), index);
                }}
                className="shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(slide.id)}
                  aria-current={slide.id === selected.id}
                  aria-label={`Slide ${index + 1}: ${KIND_LABEL[slide.kind]}`}
                  className={`block border-2 transition-colors ${slide.id === selected.id ? "border-edgeline-red" : "border-transparent hover:border-edgeline-white/30"}`}
                >
                  {assets ? (
                    <SlideCanvas
                      slide={slide}
                      index={index}
                      total={slides.length}
                      coverUrl={coverUrl}
                      content={content}
                      format={format}
                      assets={assets}
                      assetsVersion={assetsVersion}
                      displayWidth={72}
                      ariaLabel=""
                    />
                  ) : (
                    <span className="block bg-edgeline-gray" style={{ width: 72, height: (72 * H) / W }} />
                  )}
                </button>
                <p className="mt-1 text-center font-condensed text-[10px] uppercase tracking-wider text-edgeline-white/50">
                  {index + 1} · {KIND_LABEL[slide.kind]}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Controls */}
        <section aria-label="Options" className="flex w-full flex-col lg:w-[420px] lg:min-h-0">
          <div role="tablist" className="flex border-b border-edgeline-border">
            {(["slides", "text", "caption"] as Tab[]).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`flex-1 px-3 py-3 font-condensed text-xs uppercase tracking-wider transition-colors ${tab === t ? "border-b-2 border-edgeline-red text-edgeline-white" : "text-edgeline-white/50 hover:text-edgeline-white"}`}
              >
                {t === "slides" ? "Slides & Photos" : t === "text" ? "Text & Style" : "Caption"}
              </button>
            ))}
          </div>

          <div className="space-y-6 p-4 sm:p-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {tab === "slides" && (
              <>
                <div>
                  <div className="flex items-center justify-between">
                    <p className={labelClass}>Selected slide · {selectedIndex + 1} {KIND_LABEL[selected.kind]}</p>
                    <div className="flex gap-1">
                      <button type="button" className={ghostButton} onClick={() => moveSlide(selectedIndex, selectedIndex - 1)} disabled={selectedIndex <= 1} aria-label="Move slide earlier">←</button>
                      <button type="button" className={ghostButton} onClick={() => moveSlide(selectedIndex, selectedIndex + 1)} disabled={selectedIndex === 0 || selectedIndex >= slides.length - 1} aria-label="Move slide later">→</button>
                      <button type="button" className={ghostButton} onClick={() => removeSlide(selected.id)} disabled={selected.kind === "cover"}>Remove</button>
                    </div>
                  </div>

                  {selected.imageUrl ? (
                    <div className="mt-4 space-y-4">
                      <div className="flex gap-2" role="radiogroup" aria-label="Photo framing">
                        {(["fill", "fit"] as const).map((fit) => (
                          <button
                            key={fit}
                            type="button"
                            role="radio"
                            aria-checked={selected.transform.fit === fit}
                            onClick={() => updateSlide(selected.id, { fit, offsetX: 0, offsetY: 0 })}
                            className={`flex-1 border px-3 py-2 font-condensed text-xs uppercase tracking-wider ${selected.transform.fit === fit ? "border-edgeline-red bg-edgeline-red/15 text-edgeline-white" : "border-edgeline-border text-edgeline-white/60"}`}
                          >
                            {fit === "fill" ? "Fill frame" : "Fit whole photo"}
                          </button>
                        ))}
                      </div>
                      <label className="block">
                        <span className={labelClass}>Zoom · {selected.transform.zoom.toFixed(2)}×</span>
                        <input type="range" min={1} max={3} step={0.01} value={selected.transform.zoom} onChange={(e) => updateSlide(selected.id, { zoom: Number(e.target.value) })} className="mt-2 w-full accent-edgeline-red" />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Horizontal position</span>
                        <input type="range" min={-1} max={1} step={0.01} value={selected.transform.offsetX} onChange={(e) => updateSlide(selected.id, { offsetX: Number(e.target.value) })} className="mt-2 w-full accent-edgeline-red" />
                      </label>
                      <label className="block">
                        <span className={labelClass}>Vertical position</span>
                        <input type="range" min={-1} max={1} step={0.01} value={selected.transform.offsetY} onChange={(e) => updateSlide(selected.id, { offsetY: Number(e.target.value) })} className="mt-2 w-full accent-edgeline-red" />
                      </label>
                      <div className="flex items-center justify-between">
                        <p className="font-body text-[11px] text-edgeline-white/40">Tip: drag the preview to reposition.</p>
                        <button type="button" className={ghostButton} onClick={() => updateSlide(selected.id, { ...DEFAULT_TRANSFORM, fit: selected.transform.fit })}>
                          Reset framing
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 font-body text-xs text-edgeline-white/50">
                      {selected.kind === "cover" ? "No cover photo — pick one below." : "This slide is designed from the listing details; edit its text under Text & Style."}
                    </p>
                  )}
                </div>

                <div>
                  <p className={labelClass}>Photos ({includedPhotos.size}/{photoUrls.length} used) · {slideCountNote}</p>
                  {photoUrls.length === 0 ? (
                    <p className="mt-2 font-body text-xs text-edgeline-white/50">This listing has no photos yet. The cover uses a branded design until photos are uploaded.</p>
                  ) : (
                    <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {photoUrls.map((url, i) => {
                        const included = includedPhotos.has(url);
                        const isCover = slides[0]?.imageUrl === url;
                        return (
                          <li key={url} className="relative">
                            <button
                              type="button"
                              onClick={() => togglePhoto(url)}
                              aria-pressed={included}
                              aria-label={`${included ? "Exclude" : "Include"} photo ${i + 1}`}
                              className={`relative block aspect-square w-full overflow-hidden border-2 ${included ? "border-edgeline-red" : "border-edgeline-border opacity-50 hover:opacity-80"}`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
                              {failedUrls.includes(url) && (
                                <span className="absolute inset-x-0 bottom-0 bg-amber-500/90 px-1 font-condensed text-[9px] uppercase text-edgeline-black">Failed</span>
                              )}
                            </button>
                            {isCover ? (
                              <span className="absolute left-1 top-1 bg-edgeline-red px-1 font-condensed text-[9px] uppercase tracking-wider">Cover</span>
                            ) : (
                              <button type="button" onClick={() => setCoverPhoto(url)} className="mt-1 w-full font-condensed text-[10px] uppercase tracking-wider text-edgeline-white/60 hover:text-edgeline-red">
                                Use as cover
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className="space-y-2">
                  <p className={labelClass}>Designed slides</p>
                  {(["specs", "closing"] as const).map((kind) => (
                    <label key={kind} className="flex items-center gap-3 font-body text-sm text-edgeline-white/80">
                      <input
                        type="checkbox"
                        checked={slides.some((s) => s.kind === kind)}
                        onChange={() => toggleExtraSlide(kind)}
                        disabled={kind === "specs" && content.specRows.length === 0}
                        className="h-4 w-4 accent-edgeline-red"
                      />
                      {kind === "specs" ? "Specifications slide" : postType === "sold" ? "Closing slide (sourcing call to action)" : "Closing slide (contact details)"}
                    </label>
                  ))}
                </div>

                <button type="button" onClick={resetAll} className={ghostButton}>
                  Reset everything to defaults
                </button>
              </>
            )}

            {tab === "text" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <label className="col-span-2 block">
                    <span className={labelClass}>Cover headline</span>
                    <input className={inputClass} value={content.headline} maxLength={24} onChange={(e) => setContent({ ...content, headline: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Year</span>
                    <input className={inputClass} value={content.year} maxLength={8} onChange={(e) => setContent({ ...content, year: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Make</span>
                    <input className={inputClass} value={content.make} maxLength={40} onChange={(e) => setContent({ ...content, make: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Model</span>
                    <input className={inputClass} value={content.model} maxLength={50} onChange={(e) => setContent({ ...content, model: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Trim</span>
                    <input className={inputClass} value={content.trim} maxLength={50} onChange={(e) => setContent({ ...content, trim: e.target.value })} />
                  </label>
                  <label className="col-span-2 block">
                    <span className={labelClass}>Price</span>
                    <input className={inputClass} value={content.priceText} maxLength={30} placeholder="Leave blank to hide" onChange={(e) => setContent({ ...content, priceText: e.target.value })} />
                  </label>
                </div>

                <div className="space-y-2">
                  {(
                    [
                      ["showPrice", "Show price on cover"],
                      ["showSlideNumbers", "Show slide numbers"],
                      ["showModelOnPhotos", "Show model name on photo slides"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-3 font-body text-sm text-edgeline-white/80">
                      <input type="checkbox" checked={content[key]} onChange={(e) => setContent({ ...content, [key]: e.target.checked })} className="h-4 w-4 accent-edgeline-red" />
                      {label}
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className={labelClass}>Format</span>
                    <select className={inputClass} value={format} onChange={(e) => setFormat(e.target.value as PostFormat)}>
                      <option value="portrait">4:5 Portrait</option>
                      <option value="square">1:1 Square</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className={labelClass}>Logo</span>
                    <select className={inputClass} value={content.logoPosition} onChange={(e) => setContent({ ...content, logoPosition: e.target.value as PostContent["logoPosition"] })}>
                      <option value="top-left">Top left</option>
                      <option value="top-right">Top right</option>
                    </select>
                  </label>
                  <label className="col-span-2 block">
                    <span className={labelClass}>Backdrop for fitted photos</span>
                    <select className={inputClass} value={content.backdrop} onChange={(e) => setContent({ ...content, backdrop: e.target.value as PostContent["backdrop"] })}>
                      <option value="brand">Edgeline black</option>
                      <option value="blur">Soft blur of the photo</option>
                    </select>
                  </label>
                </div>

                <div>
                  <p className={labelClass}>Specifications slide</p>
                  <ul className="mt-2 space-y-2">
                    {content.specRows.map((row, i) => (
                      <li key={i} className="flex gap-2">
                        <input aria-label={`Spec ${i + 1} label`} className={`${inputClass} mt-0 w-2/5`} value={row.label} maxLength={20} onChange={(e) => setContent({ ...content, specRows: content.specRows.map((r, j) => (j === i ? { ...r, label: e.target.value } : r)) })} />
                        <input aria-label={`Spec ${i + 1} value`} className={`${inputClass} mt-0 flex-1`} value={row.value} maxLength={40} onChange={(e) => setContent({ ...content, specRows: content.specRows.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)) })} />
                        <button type="button" aria-label={`Remove spec ${i + 1}`} className="px-2 text-edgeline-white/50 hover:text-edgeline-red" onClick={() => setContent({ ...content, specRows: content.specRows.filter((_, j) => j !== i) })}>✕</button>
                      </li>
                    ))}
                  </ul>
                  {content.specRows.length < 8 && (
                    <button type="button" className={`${ghostButton} mt-2`} onClick={() => setContent({ ...content, specRows: [...content.specRows, { label: "", value: "" }] })}>
                      Add row
                    </button>
                  )}
                </div>

                <div className="grid gap-3">
                  <label className="block">
                    <span className={labelClass}>Closing slide label</span>
                    <input className={inputClass} value={content.closingEyebrow} maxLength={30} onChange={(e) => setContent({ ...content, closingEyebrow: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Closing headline</span>
                    <input className={inputClass} value={content.closingHeadline} maxLength={80} onChange={(e) => setContent({ ...content, closingHeadline: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Closing message</span>
                    <textarea className={`${inputClass} resize-none`} rows={2} value={content.closingBody} maxLength={140} onChange={(e) => setContent({ ...content, closingBody: e.target.value })} />
                  </label>
                </div>
              </>
            )}

            {tab === "caption" && (
              <div>
                <label htmlFor="post-caption" className={labelClass}>
                  Instagram caption
                </label>
                <textarea
                  id="post-caption"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value.slice(0, INSTAGRAM_CAPTION_LIMIT))}
                  rows={16}
                  className={`${inputClass} resize-y leading-relaxed`}
                />
                <p className={`mt-1 font-body text-[11px] ${caption.length > INSTAGRAM_CAPTION_LIMIT * 0.95 ? "text-amber-400" : "text-edgeline-white/40"}`}>
                  {caption.length.toLocaleString()} / {INSTAGRAM_CAPTION_LIMIT.toLocaleString()} characters · {countHashtags(caption)} hashtags
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={copyCaption} className="bg-edgeline-red px-4 py-2 font-condensed text-xs uppercase tracking-wider text-edgeline-white hover:bg-edgeline-red-dark">
                    {copied ? "Copied ✓" : "Copy caption"}
                  </button>
                  {aiEnabled && (
                    <button type="button" onClick={refineCaption} disabled={captionBusy} className={`${ghostButton} inline-flex items-center gap-1.5`}>
                      <SparkleIcon className="h-3.5 w-3.5" />
                      {captionBusy ? "Refining…" : "Refine with AI"}
                    </button>
                  )}
                  {captionBeforeAi !== null && (
                    <button type="button" onClick={() => { setCaption(captionBeforeAi); setCaptionBeforeAi(null); }} className={ghostButton}>
                      Undo AI
                    </button>
                  )}
                  <button type="button" onClick={() => { setCaption(buildCaption(vehicle, postType, captionDefaults)); setCaptionBeforeAi(null); }} className={ghostButton}>
                    Regenerate
                  </button>
                </div>
                <p role="status" className="sr-only">{copied ? "Caption copied to clipboard" : ""}</p>
              </div>
            )}
          </div>

          <footer className="space-y-3 border-t border-edgeline-border p-4 sm:p-6">
            {exportState && (
              <div aria-live="polite">
                <p className="font-condensed text-xs uppercase tracking-wider text-edgeline-white/70">
                  {exportState.label}… {exportState.done}/{exportState.total}
                </p>
                <div className="mt-1 h-1 bg-edgeline-border">
                  <div className="h-1 bg-edgeline-red transition-[width]" style={{ width: `${(exportState.done / Math.max(1, exportState.total)) * 100}%` }} />
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={downloadZip} disabled={!assets || Boolean(exportState)} className="col-span-2 bg-edgeline-red px-4 py-3 font-condensed text-sm uppercase tracking-wider text-edgeline-white transition-colors hover:bg-edgeline-red-dark disabled:cursor-not-allowed disabled:opacity-40">
                Download ZIP ({slides.length} slides + caption)
              </button>
              <button type="button" onClick={downloadAll} disabled={!assets || Boolean(exportState)} className={ghostButton}>
                Download all slides
              </button>
              <button type="button" onClick={downloadCurrent} disabled={!assets || Boolean(exportState)} className={ghostButton}>
                Download this slide
              </button>
              {shareSupported && (
                <button type="button" onClick={shareAll} disabled={!assets || Boolean(exportState)} className={`${ghostButton} col-span-2`}>
                  Save to Photos / Share
                </button>
              )}
              <button type="button" onClick={copyCaption} className={`${ghostButton} col-span-2`}>
                {copied ? "Caption copied ✓" : "Copy caption"}
              </button>
            </div>
            <p className="font-body text-[11px] text-edgeline-white/40">
              {POST_FORMATS[format].label} · sRGB JPEG. Generating posts never changes the listing&apos;s status.
            </p>
          </footer>
        </section>
      </div>
    </div>
  );
}
