"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { renderSlide, type RenderAssets } from "@/lib/social/render";
import { POST_FORMATS, type PostContent, type PostFormat, type Slide } from "@/lib/social/types";

interface SlideCanvasProps {
  slide: Slide;
  index: number;
  total: number;
  coverUrl?: string;
  content: PostContent;
  format: PostFormat;
  assets: RenderAssets | null;
  /** CSS width in px; the bitmap is sized for the device pixel ratio. */
  displayWidth: number;
  assetsVersion: number;
  className?: string;
  ariaLabel: string;
  onPointerDown?: React.PointerEventHandler<HTMLCanvasElement>;
}

const SlideCanvas = forwardRef<HTMLCanvasElement | null, SlideCanvasProps>(function SlideCanvas(
  { slide, index, total, coverUrl, content, format, assets, displayWidth, assetsVersion, className, ariaLabel, onPointerDown },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useImperativeHandle(ref, () => canvasRef.current as HTMLCanvasElement);

  const { width: W, height: H } = POST_FORMATS[format];
  const displayHeight = Math.round((displayWidth * H) / W);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !assets || displayWidth <= 0) return;
    const frame = requestAnimationFrame(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.min(W, Math.round(displayWidth * dpr));
      const scale = pixelWidth / W;
      canvas.width = pixelWidth;
      canvas.height = Math.round(H * scale);
      const ctx = canvas.getContext("2d", { colorSpace: "srgb" } as CanvasRenderingContext2DSettings);
      if (!ctx) return;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      renderSlide(ctx, { slide, index, total, coverUrl, content, format, assets });
    });
    return () => cancelAnimationFrame(frame);
  }, [slide, index, total, coverUrl, content, format, assets, displayWidth, assetsVersion, W, H]);

  return (
    <canvas
      ref={canvasRef}
      // Thumbnails sit inside an already-labelled button: no label, so hide them.
      {...(ariaLabel ? { role: "img", "aria-label": ariaLabel } : { "aria-hidden": true })}
      onPointerDown={onPointerDown}
      className={className}
      style={{ width: displayWidth, height: displayHeight }}
    />
  );
});

export default SlideCanvas;
