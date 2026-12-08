"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { Vehicle } from "@/types/vehicle";
import StatusTag from "@/components/inventory/StatusTag";

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden="true">
      <path d={direction === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Swipeable photo gallery: a native scroll-snap track (momentum swiping on
 * phones, no JS animation), arrow buttons and keys for desktop, and a
 * thumbnail strip. Only the first photo is high priority; the rest load as
 * they approach the viewport.
 */
export default function VehicleGallery({
  vehicle,
}: {
  vehicle: Pick<Vehicle, "make" | "model" | "year" | "images" | "status" | "badge">;
}) {
  const images = vehicle.images;
  const [active, setActive] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const label = `${vehicle.year} ${vehicle.make} ${vehicle.model}`;

  const goTo = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track || images.length === 0) return;
      const next = Math.max(0, Math.min(images.length - 1, index));
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({ left: next * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
    },
    [images.length],
  );

  // Track which photo is showing as the user swipes or scrolls.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setActive(Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      track.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    const thumb = thumbsRef.current?.children[active] as HTMLElement | undefined;
    const strip = thumbsRef.current;
    if (!thumb || !strip) return;
    const left = thumb.offsetLeft - strip.clientWidth / 2 + thumb.clientWidth / 2;
    strip.scrollTo({ left, behavior: "smooth" });
  }, [active]);

  if (images.length === 0) {
    return (
      <div className="relative aspect-[4/3] overflow-hidden bg-placeholder">
        <p className="absolute bottom-0 left-0 px-4 py-3.5 text-[11px] font-medium uppercase tracking-[0.14em] text-ink-soft">
          {label}
        </p>
        <StatusTag vehicle={vehicle} />
      </div>
    );
  }

  const arrow =
    "absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center bg-surface text-ink transition-colors hover:bg-ink hover:text-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-0 sm:flex";

  return (
    <div
      className="min-w-0"
      role="region"
      aria-roledescription="carousel"
      aria-label={`${label} photos`}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          goTo(active + 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          goTo(active - 1);
        }
      }}
    >
      <div className="relative">
        <div
          ref={trackRef}
          tabIndex={0}
          aria-label="Photos — swipe or use the arrow keys"
          className="flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto overscroll-x-contain bg-placeholder [scrollbar-width:none] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink [&::-webkit-scrollbar]:hidden"
        >
          {images.map((img, index) => (
            <div
              key={img.url}
              className="relative h-full w-full shrink-0 snap-center snap-always"
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${images.length}`}
            >
              <Image
                src={img.url}
                alt={img.alt ?? `${label} — photo ${index + 1}`}
                fill
                sizes="(min-width: 1280px) 600px, (min-width: 1024px) 50vw, 100vw"
                priority={index === 0}
                loading={index === 0 ? undefined : "lazy"}
                className="object-cover"
              />
            </div>
          ))}
        </div>
        <StatusTag vehicle={vehicle} />

        {images.length > 1 && (
          <>
            <button type="button" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Previous photo" className={`${arrow} left-0`}>
              <Chevron direction="left" />
            </button>
            <button
              type="button"
              onClick={() => goTo(active + 1)}
              disabled={active === images.length - 1}
              aria-label="Next photo"
              className={`${arrow} right-0`}
            >
              <Chevron direction="right" />
            </button>
            <div className="pointer-events-none absolute bottom-0 right-0 bg-surface px-3 py-2 text-[11px] font-semibold tabular-nums tracking-[0.16em] text-ink" aria-live="polite">
              {active + 1} / {images.length}
            </div>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div ref={thumbsRef} className="mt-3 flex gap-3 overflow-x-auto pb-1 [scrollbar-width:thin]">
          {images.map((img, index) => (
            <button
              key={img.url}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`Show photo ${index + 1}`}
              aria-current={index === active ? "true" : undefined}
              className={`relative h-14 w-20 shrink-0 overflow-hidden border-b-2 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink sm:h-16 sm:w-24 ${
                index === active ? "border-ink" : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              <Image src={img.url} alt="" fill sizes="96px" loading="lazy" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
