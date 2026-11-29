"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

type HScrollRailProps = {
  label: string;
  children: ReactNode;
  className?: string;
  /** Classes on the scrollable track (the overflow container). */
  trackClassName?: string;
  /** Stable length for overflow rechecks (e.g. cast count). */
  itemCount?: number;
  /**
   * Edge fade base — `stage` for glass cards, `background` for home rows.
   */
  fadeTone?: "stage" | "background";
  /** Show the “Scroll for more →” cue at the start. Default true. */
  showHint?: boolean;
  /** Vertical anchor for overlay arrows (poster rows sit lower). */
  controlsTopClassName?: string;
};

const navBtn =
  "pointer-events-auto absolute z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-cream/18 bg-black/55 text-cream shadow-[0_12px_28px_-14px_rgba(0,0,0,0.9)] backdrop-blur-md transition-[border-color,color,background-color,opacity,transform] hover:border-amber/45 hover:bg-amber/15 hover:text-amber active:scale-95 disabled:pointer-events-none disabled:opacity-0 sm:size-10";

const fadeFrom = {
  stage: "from-[color-mix(in_srgb,var(--stage)_90%,black)]",
  background: "from-[color-mix(in_srgb,var(--background)_92%,black)]",
} as const;

/**
 * Horizontal scroller with edge fades + prev/next arrows when content overflows.
 */
export function HScrollRail({
  label,
  children,
  className,
  trackClassName,
  itemCount,
  fadeTone = "stage",
  showHint = true,
  controlsTopClassName = "top-[42%]",
}: HScrollRailProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [overflows, setOverflows] = useState(false);

  const update = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const hasOverflow = max > 12;
    const nextCanPrev = hasOverflow && el.scrollLeft > 8;
    const nextCanNext = hasOverflow && el.scrollLeft < max - 8;

    // Bail when unchanged so scroll doesn't thrash re-renders.
    setOverflows((v) => (v === hasOverflow ? v : hasOverflow));
    setCanPrev((v) => (v === nextCanPrev ? v : nextCanPrev));
    setCanNext((v) => (v === nextCanNext ? v : nextCanNext));
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const t = window.setTimeout(update, 160);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
      window.clearTimeout(t);
    };
  }, [update, itemCount]);

  const scrollPage = useCallback((dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const delta = Math.max(el.clientWidth * 0.78, 220) * dir;
    el.scrollBy({ left: delta, behavior: "smooth" });
  }, []);

  const fade = fadeFrom[fadeTone];
  const hintVisible = overflows && canNext && !canPrev;

  return (
    <div className={cn("relative", className)}>
      {/*
        Keep hint height reserved once the row overflows so fading it out
        on first scroll doesn't collapse layout and jump the track.
      */}
      {showHint && overflows ? (
        <p
          aria-hidden
          className={cn(
            "mb-2 h-4 text-[11px] tracking-wide text-cream/35 uppercase transition-opacity duration-300",
            hintVisible ? "opacity-100" : "opacity-0",
            fadeTone === "background" &&
              "px-5 sm:px-8 lg:px-12 xl:px-16",
          )}
        >
          Scroll for more →
        </p>
      ) : null}

      <div className="relative">
        <div
          ref={scrollerRef}
          className={cn(
            "overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            trackClassName,
          )}
        >
          {children}
        </div>

        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 w-12 bg-linear-to-r to-transparent transition-opacity duration-300 sm:w-16 lg:w-20",
            fade,
            canPrev ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 w-12 bg-linear-to-l to-transparent transition-opacity duration-300 sm:w-16 lg:w-20",
            fade,
            canNext ? "opacity-100" : "opacity-0",
          )}
        />

        {overflows ? (
          <>
            <button
              type="button"
              aria-label={`Previous ${label}`}
              disabled={!canPrev}
              onClick={() => scrollPage(-1)}
              className={cn(
                navBtn,
                controlsTopClassName,
                "left-2 sm:left-4 lg:left-6",
              )}
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Next ${label}`}
              disabled={!canNext}
              onClick={() => scrollPage(1)}
              className={cn(
                navBtn,
                controlsTopClassName,
                "right-2 sm:right-4 lg:right-6",
              )}
            >
              <ChevronRight className="size-4" />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
