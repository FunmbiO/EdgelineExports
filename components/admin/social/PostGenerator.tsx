"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import SlideCanvas from "@/components/admin/social/SlideCanvas";
import SparkleIcon from "@/components/admin/ai/SparkleIcon";
import { POST_FONTS } from "@/components/admin/social/post-fonts";
import { useToast } from "@/components/admin/ui/feedback";
import { Button, checkboxClass, focusRing, inputClass, selectClass } from "@/components/admin/ui/ui";
import {
  AlertIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  RefreshIcon,
  ShareIcon,
  SlidersIcon,
  StarIcon,
  TrashIcon,
  XIcon,
} from "@/components/admin/ui/icons";
import {
  buildZip,
  canShareFiles,
  canvasToJpeg,
  isPhoneOrTablet,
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

const STATUS_LABEL: Record<string, string> = { available: "Available", reserved: "Reserved", sold: "Sold", draft: "Draft" };
const KIND_LABEL: Record<Slide["kind"], string> = { cover: "Cover", photo: "Photo", specs: "Specs", closing: "Closing" };
const labelClass = "mb-1.5 block font-body text-[13px] font-medium text-white/75";

function statusWarning(postType: PostType, status: string): string | null {
  if (postType === "sold" && status !== "sold") {
    return `This car is still marked ${STATUS_LABEL[status] ?? status}. Creating a Sold post doesn't change its status.`;
  }
  if (postType === "for-sale" && status !== "available") {
    return `This car is marked ${STATUS_LABEL[status] ?? status}, not Available — double-check before posting it as for sale.`;
  }
  return null;
}

function Disclosure({ title, summary, children, defaultOpen = false }: { title: string; summary?: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group border-t border-white/[0.08] [&_summary::-webkit-details-marker]:hidden">
      <summary className={`flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 font-body text-sm font-medium text-white sm:px-5 ${focusRing}`}>
        <span>
          {title}
          {summary && <span className="ml-2 font-normal text-white/55">{summary}</span>}
        </span>
        <ChevronDownIcon className="h-4 w-4 text-white/50 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-5 px-4 pb-5 sm:px-5">{children}</div>
    </details>
  );
}

export default function PostGenerator({
  vehicle,
  postType: initialPostType,
  aiEnabled,
  usdPerCad,
  onClose,
}: {
  vehicle: SocialVehicle;
  postType: PostType;
  aiEnabled: boolean;
  usdPerCad?: number;
  onClose: () => void;
}) {
  const toast = useToast();
  const title = getVehicleTitle(vehicle);
  const photoUrls = useMemo(() => vehicle.images.map((img) => img.url).filter(Boolean), [vehicle.images]);

  const [postType, setPostType] = useState<PostType>(initialPostType);
  const [format, setFormat] = useState<PostFormat>("portrait");
  const [content, setContent] = useState<PostContent>(() => defaultContent(vehicle, initialPostType));
  const [slides, setSlides] = useState<Slide[]>(() => buildDefaultSlides(vehicle));
  const [selectedId, setSelectedId] = useState<string>(() => slides[0]?.id ?? "");
  const [adjusting, setAdjusting] = useState(false);

  const captionOptions = useCallback(
    (showPrice: boolean) => ({ showPrice, website: SITE_DISPLAY_DOMAIN, phone: CONTACT.phones[0], usdPerCad }),
    [usdPerCad],
  );
  const [caption, setCaption] = useState(() => buildCaption(vehicle, initialPostType, captionOptions(content.showPrice)));
  const [captionBeforeAi, setCaptionBeforeAi] = useState<string | null>(null);
  const [captionBusy, setCaptionBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const [assets, setAssets] = useState<RenderAssets | null>(null);
  const [assetsVersion, setAssetsVersion] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const imagesRef = useRef(new Map<string, LoadedImage>());

  const [exportState, setExportState] = useState<{ done: number; total: number; label: string } | null>(null);
  const [shareSupported, setShareSupported] = useState(false);
  // Phones and tablets save through the share sheet ("Save Images" puts them
  // in Photos); multiple downloads are blocked there and land in Files anyway.
  const [mobile, setMobile] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [previewWidth, setPreviewWidth] = useState(0);

  const { width: W, height: H } = POST_FORMATS[format];
  const selectedIndex = Math.max(0, slides.findIndex((s) => s.id === selectedId));
  const selected = slides[selectedIndex];
  const coverUrl = slides.find((s) => s.kind === "cover")?.imageUrl;
  const warning = statusWarning(postType, vehicle.status);
  const busy = Boolean(exportState);
  const canAdjust = Boolean(selected?.imageUrl && imagesRef.current.get(selected.imageUrl));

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
        setAssets({ fonts: POST_FONTS, logo, getImage: (url) => (url ? images.get(url) : undefined) });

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
        // Landscape photos default to "fit" so the whole car shows.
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

  useEffect(() => {
    try {
      setShareSupported(canShareFiles([new File([""], "test.jpg", { type: "image/jpeg" })]));
      setMobile(isPhoneOrTablet());
    } catch {
      setShareSupported(false);
    }
  }, []);

  // ------------------------------------------------------------------
  // Dialog behaviour: scroll lock, inert background, focus trap, keys
  // ------------------------------------------------------------------

  useEffect(() => {
    const root = document.getElementById("admin-root");
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const previousOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    root?.setAttribute("inert", "");
    // Focus the dialog itself (Tab then reaches Close first) so no control
    // shows a focus ring the moment it opens.
    dialogRef.current?.focus();
    return () => {
      html.style.overflow = previousOverflow;
      root?.removeAttribute("inert");
      previouslyFocused?.focus?.();
    };
  }, []);

  const go = useCallback(
    (delta: number) => {
      setAdjusting(false);
      setSelectedId((id) => {
        const i = slides.findIndex((s) => s.id === id);
        const next = Math.min(slides.length - 1, Math.max(0, i + delta));
        return slides[next]?.id ?? id;
      });
    },
    [slides],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable;
      if (e.key === "Escape" && !busy) {
        if (adjusting) setAdjusting(false);
        else onClose();
        return;
      }
      if (!typing && e.key === "ArrowLeft") go(-1);
      if (!typing && e.key === "ArrowRight") go(1);
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy, adjusting, go]);

  // Size the preview to the space available: the stage area on desktop,
  // ~60% of the screen height on phones so the controls stay reachable.
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const desktop = window.matchMedia("(min-width: 1024px)").matches;
      const rect = el.getBoundingClientRect();
      const maxWidth = rect.width - (desktop ? 128 : 32);
      const maxHeight = desktop ? rect.height - 32 : window.innerHeight * 0.6;
      setPreviewWidth(Math.max(160, Math.floor(Math.min(maxWidth, (maxHeight * W) / H, 720))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [W, H]);

  // Keep the selected thumbnail in view.
  useEffect(() => {
    document.getElementById(`thumb-${selectedId}`)?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [selectedId]);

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
      toast({ tone: "info", title: `Instagram carousels hold up to ${MAX_SLIDES} slides.` });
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
      const previous = prev[0].imageUrl;
      return prev
        .map((s, i) => {
          if (i === 0) return { ...s, imageUrl: url, transform: { ...DEFAULT_TRANSFORM } };
          if (s.kind === "photo" && s.imageUrl === url) return previous ? { ...s, imageUrl: previous } : s;
          return s;
        })
        .filter((s, i) => !(i > 0 && s.kind === "photo" && s.imageUrl === undefined));
    });
    setSelectedId(slides[0].id);
  };

  const toggleExtraSlide = (kind: "specs" | "closing") => {
    if (slides.some((s) => s.kind === kind)) {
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

  const changePostType = (next: PostType) => {
    if (next === postType) return;
    setPostType(next);
    setContent((c) => ({ ...defaultContent(vehicle, next), specRows: c.specRows, logoPosition: c.logoPosition, backdrop: c.backdrop }));
    setCaption(buildCaption(vehicle, next, captionOptions(next !== "sold" && content.showPrice)));
    setCaptionBeforeAi(null);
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
    setAdjusting(false);
    toast({ tone: "info", title: "Slides and text reset to the defaults" });
  };

  // Preview gestures: swipe to change slide; in adjust mode, drag to reposition.
  const onPreviewPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const startX = e.clientX;
    const startY = e.clientY;

    if (!adjusting || !selected?.imageUrl) {
      const onUp = (ev: PointerEvent) => {
        canvas.removeEventListener("pointerup", onUp);
        const dx = ev.clientX - startX;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(ev.clientY - startY)) go(dx < 0 ? 1 : -1);
      };
      canvas.addEventListener("pointerup", onUp, { once: true });
      return;
    }

    const image = imagesRef.current.get(selected.imageUrl);
    if (!image) return;
    canvas.setPointerCapture(e.pointerId);
    const start = { offsetX: selected.transform.offsetX, offsetY: selected.transform.offsetY };
    const placement = placeImage(image, { x: 0, y: 0, width: W, height: H }, selected.transform);
    const overflowX = Math.max(1, placement.width - W);
    const overflowY = Math.max(1, placement.height - H);
    const unitsPerPx = W / previewWidth;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) * unitsPerPx;
      const dy = (ev.clientY - startY) * unitsPerPx;
      updateSlide(selected.id, { offsetX: clamp(start.offsetX - (dx * 2) / overflowX), offsetY: clamp(start.offsetY - (dy * 2) / overflowY) });
    };
    const onUp = () => {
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
      if (!assets) throw new Error("The slides are still loading.");
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d", { colorSpace: "srgb" } as CanvasRenderingContext2DSettings);
      if (!ctx) throw new Error("This browser couldn't create the image.");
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

  const runExport = async (label: string, total: number, job: (progress: (done: number) => void) => Promise<string | null>) => {
    setExportState({ done: 0, total, label });
    try {
      const success = await job((done) => setExportState({ done, total, label }));
      if (success) toast({ tone: "success", title: success });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return; // share sheet dismissed
      toast({ tone: "error", title: "Export didn't finish", description: err instanceof Error ? err.message : "Please try again." });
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

  const downloadAll = () =>
    runExport("Preparing slides", slides.length, async (progress) => {
      const blobs = await renderAll(progress);
      for (const b of blobs) {
        downloadBlob(b.blob, `${folder}-${b.name}`);
        await new Promise((r) => setTimeout(r, 350)); // browsers throttle bursts of downloads
      }
      return `${blobs.length} slides downloaded`;
    });

  const downloadCurrent = () =>
    runExport("Preparing slide", 1, async (progress) => {
      downloadBlob(await renderJpeg(selected, selectedIndex), `${folder}-${slideFileName(selected, selectedIndex)}`);
      progress(1);
      return `Slide ${selectedIndex + 1} downloaded`;
    });

  const downloadZip = () =>
    runExport("Building ZIP", slides.length, async (progress) => {
      const blobs = await renderAll(progress);
      const zip = await buildZip([
        ...blobs.map((b) => ({ path: `${folder}/${b.name}`, data: b.blob })),
        { path: `${folder}/caption.txt`, data: caption },
      ]);
      downloadBlob(zip, `${folder}.zip`);
      return "ZIP downloaded";
    });

  /**
   * Phone "save": hand the JPEGs to the share sheet, files only (adding text
   * can hide iOS's "Save Images" option). Nothing confirms what the person
   * picks, so no success message claims the images were saved.
   * The share sheet needs a recent tap; if rendering took too long the
   * browser refuses, so the files are kept and a "Save now" button reopens
   * it instantly.
   */
  const saveViaShare = (which: "all" | "current") =>
    runExport(which === "all" ? "Preparing slides" : "Preparing slide", which === "all" ? slides.length : 1, async (progress) => {
      const blobs =
        which === "all"
          ? await renderAll(progress)
          : [{ name: slideFileName(selected, selectedIndex), blob: await renderJpeg(selected, selectedIndex) }];
      const files = blobs.map((b) => new File([b.blob], `${folder}-${b.name}`, { type: "image/jpeg" }));
      if (!canShareFiles(files)) throw new Error("This browser can't save these images. Use ZIP + caption instead.");
      try {
        await navigator.share({ files });
      } catch (err) {
        if (err instanceof DOMException && err.name === "NotAllowedError") {
          toast({
            tone: "info",
            title: files.length === 1 ? "Your slide is ready" : `${files.length} slides are ready`,
            description: "Tap Save now, then choose Save Image(s).",
            action: { label: "Save now", onClick: () => void navigator.share({ files }).catch(() => {}) },
          });
          return null;
        }
        throw err;
      }
      return null;
    });

  // What the main buttons do on this device.
  const onDownloadAll = mobile ? (shareSupported ? () => saveViaShare("all") : downloadZip) : downloadAll;
  const onDownloadCurrent = mobile && shareSupported ? () => saveViaShare("current") : downloadCurrent;
  const allLabel = mobile ? (shareSupported ? "Save all" : "Download ZIP") : "Download all";

  const shareAll = () =>
    runExport("Preparing slides", slides.length, async (progress) => {
      const blobs = await renderAll(progress);
      const files = blobs.map((b) => new File([b.blob], `${folder}-${b.name}`, { type: "image/jpeg" }));
      if (!canShareFiles(files)) throw new Error("This browser can't share these images — use Download instead.");
      await navigator.share({ files, title, text: caption });
      return null;
    });

  // ------------------------------------------------------------------
  // Caption
  // ------------------------------------------------------------------

  const copyCaption = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(caption);
      ok = true;
    } catch {
      const area = document.createElement("textarea");
      area.value = caption;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      area.remove();
    }
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      toast({ tone: "success", title: "Caption copied", description: "Paste it into Instagram." });
    } else {
      toast({ tone: "error", title: "Couldn't copy automatically", description: "Select the caption text and copy it manually." });
    }
  };

  const refineCaption = async () => {
    setCaptionBusy(true);
    try {
      const res = await fetch("/api/admin/ai/caption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleId: vehicle.id, postType, draft: caption, showPrice: content.showPrice }),
      });
      const json = (await res.json().catch(() => null)) as { caption?: string; error?: string } | null;
      if (!res.ok || !json?.caption) {
        throw new Error(res.status === 401 ? "Your session has expired. Sign in again." : json?.error ?? "Couldn't refine the caption.");
      }
      setCaptionBeforeAi(caption);
      setCaption(json.caption);
      toast({ tone: "success", title: "Caption refined", description: "Review it before posting — you can undo." });
    } catch (err) {
      toast({ tone: "error", title: "Caption not refined", description: err instanceof Error ? err.message : undefined });
    } finally {
      setCaptionBusy(false);
    }
  };

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------

  const slideWord = `${slides.length} slide${slides.length === 1 ? "" : "s"}`;
  const exportPercent = exportState ? Math.round((exportState.done / Math.max(1, exportState.total)) * 100) : 0;

  const typeSwitch = (
    <div className="flex rounded-lg border border-white/10 bg-white/[0.03] p-0.5" role="radiogroup" aria-label="Post type">
      {(["for-sale", "sold"] as const).map((type) => (
        <button
          key={type}
          type="button"
          role="radio"
          aria-checked={postType === type}
          onClick={() => changePostType(type)}
          disabled={busy}
          className={`min-h-[36px] rounded-md px-3 font-body text-[13px] font-medium transition-colors ${focusRing} ${
            postType === type ? "bg-white/[0.12] text-white" : "text-white/55 hover:text-white"
          }`}
        >
          {type === "sold" ? "Sold" : "For sale"}
        </button>
      ))}
    </div>
  );

  const progress = exportState && (
    <div aria-live="polite" className="w-full">
      <div className="flex justify-between font-body text-xs text-white/70">
        <span>{exportState.label}…</span>
        <span className="tabular-nums">
          {exportState.done}/{exportState.total}
        </span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-edgeline-red transition-[width] duration-200" style={{ width: `${exportPercent}%` }} />
      </div>
    </div>
  );

  const dialog = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-generator-title"
      tabIndex={-1}
      className="admin-shell fixed inset-0 z-[60] flex h-dvh flex-col outline-none"
    >
      {/* Header */}
      <header className="flex shrink-0 items-center gap-2 border-b border-white/[0.08] px-2 pb-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] sm:gap-3 sm:px-4">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close post generator"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white/70 hover:bg-white/[0.06] hover:text-white disabled:opacity-40 ${focusRing}`}
        >
          <XIcon className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 id="post-generator-title" className="truncate font-body text-[15px] font-semibold text-white">
            Instagram post
          </h2>
          <p className="truncate font-body text-[13px] text-white/55">{title}</p>
        </div>
        {typeSwitch}
      </header>

      {/* Body: one scroll area on phones; independent columns on desktop. */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:flex lg:overflow-hidden">
        {/* Preview */}
        <section aria-label="Preview" className="flex flex-col lg:min-h-0 lg:min-w-0 lg:flex-1">
          {(warning || loadError || failedUrls.length > 0) && (
            <div className="space-y-2 px-4 pt-3 lg:px-6">
              {warning && (
                <p className="flex items-start gap-2 rounded-md border border-amber-400/20 bg-amber-500/[0.07] px-3 py-2 font-body text-[13px] text-amber-100/90">
                  <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" /> {warning}
                </p>
              )}
              {loadError && (
                <p role="alert" className="rounded-md border border-red-400/30 bg-red-500/[0.08] px-3 py-2 font-body text-[13px] text-red-100">
                  {loadError} Close this window and try again.
                </p>
              )}
              {failedUrls.length > 0 && (
                <p className="rounded-md border border-amber-400/20 bg-amber-500/[0.07] px-3 py-2 font-body text-[13px] text-amber-100/90">
                  {failedUrls.length} photo{failedUrls.length === 1 ? "" : "s"} couldn&apos;t be loaded and show as a branded placeholder.
                  Remove {failedUrls.length === 1 ? "it" : "them"} under Photos &amp; order.
                </p>
              )}
            </div>
          )}

          <div ref={stageRef} className="relative flex items-center justify-center px-4 py-4 lg:min-h-0 lg:flex-1 lg:px-16 lg:py-6">
            {assets && previewWidth > 0 ? (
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
                className={`rounded-sm shadow-2xl shadow-black/70 ${adjusting ? "cursor-grab touch-none ring-2 ring-white/70 active:cursor-grabbing" : "touch-pan-y"}`}
              />
            ) : (
              <div
                className="flex animate-pulse items-center justify-center rounded-sm bg-white/[0.04] font-body text-sm text-white/50"
                style={{ width: previewWidth || 280, height: ((previewWidth || 280) * H) / W }}
              >
                {loadError ? "Preview unavailable" : "Preparing slides…"}
              </div>
            )}

            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => go(-1)}
                  disabled={selectedIndex === 0}
                  aria-label="Previous slide"
                  className={`absolute left-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75 disabled:opacity-0 lg:left-4 ${focusRing}`}
                >
                  <ChevronLeftIcon className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  disabled={selectedIndex === slides.length - 1}
                  aria-label="Next slide"
                  className={`absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75 disabled:opacity-0 lg:right-4 ${focusRing}`}
                >
                  <ChevronRightIcon className="h-5 w-5" />
                </button>
              </>
            )}
          </div>

          {/* Slide toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 lg:px-6">
            <p className="font-body text-sm text-white/70" aria-live="polite">
              <span className="font-medium tabular-nums text-white">
                {selectedIndex + 1} / {slides.length}
              </span>{" "}
              · {KIND_LABEL[selected.kind]}
            </p>
            {canAdjust && !adjusting && (
              <Button size="sm" variant="secondary" onClick={() => setAdjusting(true)}>
                <SlidersIcon className="h-4 w-4" /> Adjust photo
              </Button>
            )}
          </div>

          {adjusting && selected.imageUrl && (
            <div className="mx-4 mt-3 space-y-4 rounded-lg border border-white/10 bg-white/[0.03] p-4 lg:mx-6">
              <div className="flex items-center justify-between gap-3">
                <p className="font-body text-[13px] text-white/65">Drag the preview to reposition.</p>
                <Button size="sm" variant="primary" onClick={() => setAdjusting(false)}>
                  <CheckIcon className="h-4 w-4" /> Done
                </Button>
              </div>
              <div className="flex rounded-lg border border-white/10 p-0.5" role="radiogroup" aria-label="Photo framing">
                {(["fill", "fit"] as const).map((fit) => (
                  <button
                    key={fit}
                    type="button"
                    role="radio"
                    aria-checked={selected.transform.fit === fit}
                    onClick={() => updateSlide(selected.id, { fit, offsetX: 0, offsetY: 0 })}
                    className={`min-h-[40px] flex-1 rounded-md font-body text-[13px] font-medium ${focusRing} ${
                      selected.transform.fit === fit ? "bg-white/[0.12] text-white" : "text-white/55"
                    }`}
                  >
                    {fit === "fill" ? "Fill frame" : "Show whole photo"}
                  </button>
                ))}
              </div>
              <label className="block">
                <span className={labelClass}>Zoom · {selected.transform.zoom.toFixed(1)}×</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={selected.transform.zoom}
                  onChange={(e) => updateSlide(selected.id, { zoom: Number(e.target.value) })}
                  className="h-8 w-full accent-edgeline-red"
                />
              </label>
              <Button size="sm" variant="ghost" onClick={() => updateSlide(selected.id, { ...DEFAULT_TRANSFORM, fit: selected.transform.fit })}>
                <RefreshIcon className="h-4 w-4" /> Reset framing
              </Button>
            </div>
          )}

          {/* Thumbnails */}
          <ol className="flex gap-2 overflow-x-auto px-4 pb-4 pt-3 lg:px-6" aria-label="Slides">
            {slides.map((slide, index) => (
              <li
                key={slide.id}
                id={`thumb-${slide.id}`}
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
                  onClick={() => {
                    setAdjusting(false);
                    setSelectedId(slide.id);
                  }}
                  aria-current={slide.id === selected.id ? "true" : undefined}
                  aria-label={`Slide ${index + 1}: ${KIND_LABEL[slide.kind]}`}
                  className={`relative block overflow-hidden rounded-sm ring-2 transition ${focusRing} ${
                    slide.id === selected.id ? "ring-white" : "ring-transparent opacity-70 hover:opacity-100"
                  }`}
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
                      displayWidth={56}
                      ariaLabel=""
                    />
                  ) : (
                    <span className="block bg-white/[0.05]" style={{ width: 56, height: (56 * H) / W }} />
                  )}
                  <span className="absolute bottom-0.5 left-0.5 rounded-sm bg-black/70 px-1 font-body text-[10px] font-medium tabular-nums text-white">
                    {index + 1}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        {/* Controls */}
        <aside aria-label="Download and options" className="border-t border-white/[0.08] lg:w-[400px] lg:shrink-0 lg:overflow-y-auto lg:overscroll-contain lg:border-l lg:border-t-0">
          {/* Download */}
          <div className="space-y-3 p-4 sm:p-5">
            <div className="hidden lg:block">
              <Button variant="primary" size="lg" className="w-full" onClick={onDownloadAll} disabled={!assets || busy}>
                <DownloadIcon className="h-5 w-5" /> {allLabel} {slideWord}
              </Button>
            </div>
            <div className="hidden grid-cols-2 gap-2 lg:grid">
              <Button onClick={onDownloadCurrent} disabled={!assets || busy}>
                <DownloadIcon className="h-4 w-4" /> This slide
              </Button>
              <Button onClick={downloadZip} disabled={!assets || busy}>
                <DownloadIcon className="h-4 w-4" /> ZIP + caption
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 lg:hidden">
              <Button onClick={downloadZip} disabled={!assets || busy} className={shareSupported ? "" : "col-span-2"}>
                <DownloadIcon className="h-4 w-4" /> ZIP + caption
              </Button>
              {shareSupported && (
                <Button onClick={shareAll} disabled={!assets || busy}>
                  <ShareIcon className="h-4 w-4" /> Share…
                </Button>
              )}
            </div>
            {shareSupported && (
              <div className="hidden lg:block">
                <Button className="w-full" onClick={shareAll} disabled={!assets || busy}>
                  <ShareIcon className="h-4 w-4" /> Share…
                </Button>
              </div>
            )}
            {progress}
            <p className="font-body text-xs text-white/50">
              {slideWord} · {format === "portrait" ? "1080×1350" : "1080×1080"} JPEG.{" "}
              {mobile && shareSupported
                ? "Save opens your phone's share sheet: choose Save Images to put them in Photos. "
                : shareSupported
                  ? "Share opens your device's share sheet, where you can save the images or send them to Instagram. "
                  : mobile
                    ? "This browser can't save straight to Photos, so slides download as one ZIP file. "
                    : ""}
              Your browser may ask to allow several downloads at once.
            </p>
          </div>

          {/* Caption */}
          <div className="border-t border-white/[0.08] p-4 sm:p-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label htmlFor="post-caption" className="font-body text-sm font-medium text-white">
                Caption
              </label>
              <span className={`font-body text-xs tabular-nums ${caption.length > INSTAGRAM_CAPTION_LIMIT * 0.95 ? "text-amber-300" : "text-white/55"}`}>
                {caption.length.toLocaleString()}/{INSTAGRAM_CAPTION_LIMIT.toLocaleString()} · {countHashtags(caption)} #
              </span>
            </div>
            <textarea
              id="post-caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value.slice(0, INSTAGRAM_CAPTION_LIMIT))}
              rows={9}
              className={`${inputClass} resize-y whitespace-pre-wrap break-words leading-relaxed`}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant={copied ? "secondary" : "primary"} onClick={copyCaption} className="min-w-[9rem] flex-1 sm:flex-none">
                {copied ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
                {copied ? "Copied" : "Copy caption"}
              </Button>
              {aiEnabled && (
                <Button onClick={refineCaption} loading={captionBusy}>
                  {!captionBusy && <SparkleIcon className="h-4 w-4" />} {captionBusy ? "Refining…" : "Refine with AI"}
                </Button>
              )}
              {captionBeforeAi !== null && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setCaption(captionBeforeAi);
                    setCaptionBeforeAi(null);
                  }}
                >
                  Undo AI
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={() => {
                  setCaption(buildCaption(vehicle, postType, captionOptions(content.showPrice)));
                  setCaptionBeforeAi(null);
                }}
              >
                <RefreshIcon className="h-4 w-4" /> Rewrite
              </Button>
            </div>
            <p role="status" className="sr-only">
              {copied ? "Caption copied to clipboard" : ""}
            </p>
          </div>

          {/* Customise */}
          <Disclosure title="Photos & order" summary={`${includedPhotos.size}/${photoUrls.length} photos · ${slideWord}`}>
            <div>
              <p className={labelClass}>Selected slide</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => moveSlide(selectedIndex, selectedIndex - 1)} disabled={selectedIndex <= 1}>
                  <ChevronLeftIcon className="h-4 w-4" /> Earlier
                </Button>
                <Button size="sm" onClick={() => moveSlide(selectedIndex, selectedIndex + 1)} disabled={selectedIndex === 0 || selectedIndex >= slides.length - 1}>
                  Later <ChevronRightIcon className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="danger-ghost" onClick={() => removeSlide(selected.id)} disabled={selected.kind === "cover"}>
                  <TrashIcon className="h-4 w-4" /> Remove
                </Button>
              </div>
              {slides.length < MIN_RECOMMENDED_SLIDES && (
                <p className="mt-2 font-body text-xs text-amber-200/80">
                  {slideWord} — add photos or the specs/closing slides to reach {MIN_RECOMMENDED_SLIDES}.
                </p>
              )}
            </div>

            <div>
              <p className={labelClass}>Photos in this post</p>
              {photoUrls.length === 0 ? (
                <p className="font-body text-[13px] text-white/55">This listing has no photos yet, so the cover uses a branded design.</p>
              ) : (
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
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
                          className={`relative block aspect-square w-full overflow-hidden rounded-md ring-2 transition ${focusRing} ${included ? "ring-white/80" : "opacity-40 ring-transparent hover:opacity-70"}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                          {included && (
                            <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-black">
                              <CheckIcon className="h-3 w-3" />
                            </span>
                          )}
                          {failedUrls.includes(url) && (
                            <span className="absolute inset-x-0 bottom-0 bg-amber-500/90 py-0.5 text-center font-body text-[10px] font-semibold text-black">Failed</span>
                          )}
                        </button>
                        {isCover ? (
                          <span className="mt-1 flex min-h-[32px] items-center justify-center gap-1 font-body text-[11px] font-medium text-red-300">
                            <StarIcon className="h-3 w-3" /> Cover
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCoverPhoto(url)}
                            className={`mt-1 min-h-[32px] w-full rounded font-body text-[11px] text-white/55 hover:text-white ${focusRing}`}
                          >
                            Make cover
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
                <label key={kind} className="flex min-h-[36px] items-center gap-3 font-body text-sm text-white/80">
                  <input
                    type="checkbox"
                    checked={slides.some((s) => s.kind === kind)}
                    onChange={() => toggleExtraSlide(kind)}
                    disabled={kind === "specs" && content.specRows.length === 0}
                    className={checkboxClass}
                  />
                  {kind === "specs" ? "Specifications slide" : postType === "sold" ? "Closing slide (sourcing offer)" : "Closing slide (contact details)"}
                </label>
              ))}
            </div>
          </Disclosure>

          <Disclosure title="Text" summary="Headline, name, price">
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
                <span className={labelClass}>Price on cover</span>
                <input
                  className={inputClass}
                  value={content.priceText}
                  maxLength={30}
                  placeholder="Leave blank to hide"
                  onChange={(e) => setContent({ ...content, priceText: e.target.value })}
                />
              </label>
              <label className="col-span-2 flex min-h-[36px] items-center gap-3 font-body text-sm text-white/80">
                <input type="checkbox" checked={content.showPrice} onChange={(e) => setContent({ ...content, showPrice: e.target.checked })} className={checkboxClass} />
                Show price on the cover
              </label>
            </div>
          </Disclosure>

          <Disclosure title="Layout & format" summary="Advanced">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={labelClass}>Format</span>
                <select className={selectClass} value={format} onChange={(e) => setFormat(e.target.value as PostFormat)}>
                  <option value="portrait">4:5 Portrait</option>
                  <option value="square">1:1 Square</option>
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Logo</span>
                <select
                  className={selectClass}
                  value={content.logoPosition}
                  onChange={(e) => setContent({ ...content, logoPosition: e.target.value as PostContent["logoPosition"] })}
                >
                  <option value="top-left">Top left</option>
                  <option value="top-right">Top right</option>
                </select>
              </label>
              <label className="col-span-2 block">
                <span className={labelClass}>Background behind fitted photos</span>
                <select
                  className={selectClass}
                  value={content.backdrop}
                  onChange={(e) => setContent({ ...content, backdrop: e.target.value as PostContent["backdrop"] })}
                >
                  <option value="brand">Edgeline black</option>
                  <option value="blur">Soft blur of the photo</option>
                </select>
              </label>
            </div>
            <div className="space-y-1">
              {(
                [
                  ["showSlideNumbers", "Slide numbers"],
                  ["showModelOnPhotos", "Model name on photo slides"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex min-h-[36px] items-center gap-3 font-body text-sm text-white/80">
                  <input type="checkbox" checked={content[key]} onChange={(e) => setContent({ ...content, [key]: e.target.checked })} className={checkboxClass} />
                  {label}
                </label>
              ))}
            </div>
            <div>
              <p className={labelClass}>Specifications slide</p>
              <ul className="space-y-2">
                {content.specRows.map((row, i) => (
                  <li key={i} className="flex gap-2">
                    <input
                      aria-label={`Spec ${i + 1} label`}
                      className={`${inputClass} !w-2/5`}
                      value={row.label}
                      maxLength={20}
                      onChange={(e) => setContent({ ...content, specRows: content.specRows.map((r, j) => (j === i ? { ...r, label: e.target.value } : r)) })}
                    />
                    <input
                      aria-label={`Spec ${i + 1} value`}
                      className={`${inputClass} flex-1`}
                      value={row.value}
                      maxLength={40}
                      onChange={(e) => setContent({ ...content, specRows: content.specRows.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)) })}
                    />
                    <button
                      type="button"
                      aria-label={`Remove spec ${i + 1}`}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white/50 hover:bg-white/[0.06] hover:text-white sm:h-10 sm:w-10 ${focusRing}`}
                      onClick={() => setContent({ ...content, specRows: content.specRows.filter((_, j) => j !== i) })}
                    >
                      <XIcon className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
              {content.specRows.length < 8 && (
                <Button size="sm" variant="ghost" className="mt-2" onClick={() => setContent({ ...content, specRows: [...content.specRows, { label: "", value: "" }] })}>
                  Add row
                </Button>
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
                <textarea
                  className={`${inputClass} resize-none`}
                  rows={2}
                  value={content.closingBody}
                  maxLength={140}
                  onChange={(e) => setContent({ ...content, closingBody: e.target.value })}
                />
              </label>
            </div>
            <Button size="sm" variant="ghost" onClick={resetAll}>
              <RefreshIcon className="h-4 w-4" /> Reset everything to defaults
            </Button>
          </Disclosure>
          <div className="h-4 border-t border-white/[0.08] lg:h-8" />
        </aside>
      </div>

      {/* Phone/tablet action bar: the primary download is always on screen. */}
      <footer className="shrink-0 border-t border-white/[0.08] bg-[#0d0d0d] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        {progress && <div className="mb-3">{progress}</div>}
        <div className="flex gap-2">
          <Button variant="primary" size="lg" className="flex-[2]" onClick={onDownloadAll} disabled={!assets || busy}>
            <DownloadIcon className="h-5 w-5" /> {allLabel} ({slides.length})
          </Button>
          <Button size="lg" className="flex-1" onClick={onDownloadCurrent} disabled={!assets || busy}>
            This slide
          </Button>
        </div>
      </footer>
    </div>
  );

  return createPortal(dialog, document.body);
}
