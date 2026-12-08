"use client";

import { useEffect, useRef, useState } from "react";
import type { Testimonial } from "@/types/testimonial";

/**
 * One review at a time on a native scroll-snap track: swipe on phones,
 * Previous / Next everywhere, and the counter follows the scroll position.
 */
export default function QuoteCarousel({
  testimonials,
  labels,
}: {
  testimonials: Pick<Testimonial, "id" | "quote" | "name" | "location">[];
  /** region: accessible name of the scrollable track. */
  labels: { region: string; previous: string; next: string; reviewOf: string };
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const total = testimonials.length;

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

  const goTo = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const next = (index + total) % total;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: next * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
  };

  const control =
    "min-h-[44px] text-xs font-semibold uppercase tracking-[0.16em] text-ink transition-colors hover:text-[color:var(--red-text)]";

  return (
    <div>
      <div
        ref={trackRef}
        tabIndex={0}
        aria-label={labels.region}
        className="mt-7 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink [&::-webkit-scrollbar]:hidden"
      >
        {testimonials.map((testimonial, index) => (
          <div
            key={testimonial.id}
            role="group"
            aria-roledescription="slide"
            aria-label={labels.reviewOf.replace("{index}", String(index + 1)).replace("{total}", String(total))}
            className="w-full min-w-0 shrink-0 snap-start lg:pr-32"
          >
            <figure className="m-0">
              <blockquote className="quote-mark max-w-[36ch] font-serif text-[clamp(1.45rem,3.2vw,2.6rem)] font-light leading-[1.22] text-ink">
                {testimonial.quote}
              </blockquote>
              <figcaption className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-ink">
                {testimonial.name}
                {testimonial.location && (
                  <span className="font-medium text-ink-muted">&nbsp;·&nbsp; {testimonial.location}</span>
                )}
              </figcaption>
            </figure>
          </div>
        ))}
      </div>

      {total > 1 && (
        <div className="mt-8 flex items-center gap-6 border-t border-line pt-4">
          <span className="mr-auto font-serif text-lg tabular-nums text-ink" aria-live="polite">
            {active + 1} / {total}
          </span>
          <button type="button" onClick={() => goTo(active - 1)} className={control}>
            {labels.previous}
          </button>
          <button type="button" onClick={() => goTo(active + 1)} className={control}>
            {labels.next}
          </button>
        </div>
      )}
    </div>
  );
}
