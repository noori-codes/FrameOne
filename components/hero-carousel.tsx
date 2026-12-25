"use client";

import { Info, Pause, Play, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { TrailerButton } from "@/components/trailer-button";
import { cn } from "@/lib/utils";

export type HeroSlide = {
  id: number;
  title: string;
  categoryLabel: string;
  overview: string;
  tagline: string | null;
  backdropUrl: string | null;
  posterUrl: string | null;
  meta: string;
  rating: number;
  /** YouTube key from TMDB videos (null if none). */
  trailerKey: string | null;
};

type HeroCarouselProps = {
  slides: HeroSlide[];
};

/** Every slide stays this long — progress bar and advance share the same clock. */
const AUTO_MS = 9000;
const HERO_BACKDROP_SIZES = "(max-width: 480px) 250px, 92vw";

function splitHeroTitle(title: string): [string, string | null] {
  const words = title.trim().split(/\s+/);
  if (words.length < 2) return [title, null];

  let splitAt = 1;
  let shortestDifference = Infinity;

  for (let wordBoundary = 1; wordBoundary < words.length; wordBoundary += 1) {
    const firstLine = words.slice(0, wordBoundary).join(" ");
    const secondLine = words.slice(wordBoundary).join(" ");
    const difference = Math.abs(firstLine.length - secondLine.length);

    if (difference < shortestDifference) {
      splitAt = wordBoundary;
      shortestDifference = difference;
    }
  }

  return [words.slice(0, splitAt).join(" "), words.slice(splitAt).join(" ")];
}

/**
 * Inset stage hero — large rounded panel under the nav that cycles daily picks.
 */
export function HeroCarousel({ slides }: HeroCarouselProps) {
  const [index, setIndex] = useState(0);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const count = slides.length;
  const slide = slides[index] ?? null;
  const upcomingSlides = Array.from(
    { length: Math.min(2, count - 1) },
    (_, offset) => slides[(index + offset + 1) % count],
  ).filter((upcoming): upcoming is HeroSlide => Boolean(upcoming));

  const trailerOpenRef = useRef(trailerOpen);
  const startedAtRef = useRef(0);
  const pausedAtRef = useRef<number | null>(null);
  const elapsedBeforePauseRef = useRef(0);
  const progressRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    trailerOpenRef.current = trailerOpen;
  }, [trailerOpen]);

  const setBar = useCallback((ratio: number) => {
    const el = progressRef.current;
    if (el) {
      el.style.width = `${Math.min(1, Math.max(0, ratio)) * 100}%`;
    }
  }, []);

  const resetClock = useCallback(
    (now = performance.now()) => {
      startedAtRef.current = now;
      elapsedBeforePauseRef.current = 0;
      pausedAtRef.current = null;
      setBar(0);
    },
    [setBar],
  );

  const go = useCallback(
    (dir: -1 | 1) => {
      if (count < 2) return;
      setIndex((i) => (i + dir + count) % count);
    },
    [count],
  );

  const goTo = useCallback(
    (i: number) => {
      if (count < 2) return;
      setIndex(((i % count) + count) % count);
    },
    [count],
  );

  // Restart the shared clock whenever the slide changes (auto or manual).
  useLayoutEffect(() => {
    resetClock();
  }, [index, resetClock]);

  useEffect(() => {
    if (count < 2) return;

    function onKey(e: KeyboardEvent) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const root = rootRef.current;
      const active = document.activeElement;
      // Only when focus is inside the carousel (not global — avoids stealing search/inputs).
      if (!root || !active || !root.contains(active)) return;
      const tag = active instanceof HTMLElement ? active.tagName : "";
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (active instanceof HTMLElement && active.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, go]);

  // Single rAF clock — progress fill + slide advance stay locked together.
  useEffect(() => {
    if (count < 2) return;

    let raf = 0;

    function tick(now: number) {
      const paused =
        isPaused ||
        trailerOpenRef.current ||
        (typeof document !== "undefined" && document.hidden);

      if (paused) {
        if (pausedAtRef.current == null) {
          pausedAtRef.current = now;
          elapsedBeforePauseRef.current = Math.min(
            AUTO_MS,
            Math.max(0, now - startedAtRef.current),
          );
        }
        setBar(elapsedBeforePauseRef.current / AUTO_MS);
        raf = requestAnimationFrame(tick);
        return;
      }

      if (pausedAtRef.current != null) {
        startedAtRef.current = now - elapsedBeforePauseRef.current;
        pausedAtRef.current = null;
      }

      const elapsed = now - startedAtRef.current;

      if (elapsed >= AUTO_MS) {
        resetClock(now);
        setIndex((i) => (i + 1) % count);
        raf = requestAnimationFrame(tick);
        return;
      }

      setBar(elapsed / AUTO_MS);
      raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [count, isPaused, resetClock, setBar]);

  if (!slide) {
    return (
      <section className="w-full px-4 pt-[calc(3.5rem+0.75rem)] pb-4 sm:px-5 sm:pt-[calc(4rem+1rem)] sm:pb-5 lg:px-6 lg:pb-6">
        <div className="relative flex min-h-[min(72dvh,760px)] flex-col justify-end overflow-hidden rounded-[1.5rem] bg-stage sm:rounded-[1.75rem]">
          <div
            aria-hidden
            className="absolute -top-20 left-1/4 size-[28rem] rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--amber)_22%,transparent),transparent_68%)] blur-3xl"
          />
          <div className="relative z-10 flex w-full flex-col px-5 pb-8 pt-16 sm:px-8 sm:pb-10 lg:px-10">
            <h1 className="max-w-xl font-marquee text-5xl font-semibold leading-none tracking-[0.04em] text-cream uppercase sm:text-7xl">
              Movies, lit for the night
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-cream/65">
              Couldn’t reach TMDB just now, so the featured set is empty. Check
              your network or VPN, then try again.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <form action="/">
                <button
                  type="submit"
                  className="cta-shine group relative inline-flex w-fit items-center gap-2 overflow-hidden rounded-full bg-amber px-5 py-2.5 text-sm font-semibold text-(--on-amber) transition-[background-color,box-shadow] hover:bg-(--amber-dim) hover:text-cream hover:shadow-[0_14px_40px_-14px_color-mix(in_srgb,var(--amber)_70%,transparent)]"
                >
                  <span className="cta-shine-beam pointer-events-none absolute inset-0" />
                  <span className="relative">Retry home</span>
                </button>
              </form>
              <Link
                href="/search"
                className="inline-flex w-fit items-center rounded-full border border-cream/20 px-5 py-2.5 text-sm font-medium text-cream/80 transition-colors hover:border-amber/40 hover:text-amber"
              >
                Search instead
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const titleLines = splitHeroTitle(slide.title);

  return (
    <section
      ref={rootRef}
      tabIndex={0}
      className="w-full px-4 pt-[calc(3.5rem+0.75rem)] pb-4 outline-none sm:px-5 sm:pt-[calc(4rem+1rem)] sm:pb-5 lg:px-6 lg:pb-6"
      aria-roledescription="carousel"
      aria-label="Featured movies"
    >
      <div className="relative flex min-h-[min(68dvh,680px)] flex-col overflow-hidden rounded-[1.5rem] bg-stage shadow-[0_32px_80px_-40px_rgba(0,0,0,0.9)] ring-1 ring-cream/10 sm:min-h-[min(78dvh,820px)] sm:rounded-[1.75rem]">
        <div aria-hidden className="absolute inset-0 overflow-hidden">
          {slide.backdropUrl ? (
            <Image
              key={slide.id}
              src={slide.backdropUrl}
              alt=""
              fill
              preload={index === 0 ? true : undefined}
              loading={index === 0 ? undefined : "eager"}
              fetchPriority={index === 0 ? undefined : "high"}
              sizes={HERO_BACKDROP_SIZES}
              className="hero-backdrop object-cover object-[center_20%]"
            />
          ) : (
            <div className="absolute inset-0 bg-stage" />
          )}
          {upcomingSlides.map((upcoming) =>
            upcoming.backdropUrl ? (
              <Image
                key={`preload-${upcoming.id}`}
                src={upcoming.backdropUrl}
                alt=""
                fill
                loading="eager"
                fetchPriority="low"
                sizes={HERO_BACKDROP_SIZES}
                className="pointer-events-none absolute inset-0 object-cover opacity-0"
              />
            ) : null,
          )}
          <div className="absolute inset-0 bg-background/10" />
          <div className="absolute inset-0 bg-linear-to-t from-background via-background/45 to-transparent" />
          <div className="absolute inset-0 bg-linear-to-r from-background/90 via-background/45 to-transparent lg:via-background/30" />
          {/* Soft brand wash only — heavy red + film-grain made backdrops look noisy. */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_82%_36%,color-mix(in_srgb,var(--amber)_7%,transparent),transparent_58%)]" />
        </div>

        <div className="relative z-10 mt-auto flex w-full flex-col px-5 pt-24 pb-10 sm:px-8 sm:pb-11 lg:px-10 lg:pb-12">
          <div key={slide.id} className="w-full min-w-0 max-w-2xl">
            <p className="hero-line hero-line-1 mb-4 inline-flex items-center gap-1.5 rounded-full bg-amber px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-(--on-amber) uppercase sm:mb-5 sm:text-[11px]">
              <Star className="size-3 fill-current" aria-hidden />
              {slide.categoryLabel}
            </p>

            <h1
              aria-label={slide.title}
              className="hero-line hero-line-2 line-clamp-2 max-w-[14ch] font-marquee text-[2.75rem] font-semibold leading-[0.9] tracking-[0.03em] wrap-break-word text-cream uppercase drop-shadow-[0_10px_40px_rgba(0,0,0,0.55)] sm:text-6xl md:text-7xl lg:text-[5.25rem]"
            >
              {titleLines.map((line, lineIndex) =>
                line ? (
                  <span key={lineIndex} aria-hidden="true" className="block">
                    {line}
                  </span>
                ) : null,
              )}
            </h1>

            <p className="hero-line hero-line-3 mt-4 flex flex-wrap items-center gap-2.5 text-sm text-cream/55 sm:mt-5">
              <span className="inline-flex items-center gap-1 rounded-md bg-amber px-2 py-0.5 text-[12px] font-semibold text-(--on-amber)">
                <Star className="size-3 fill-current" aria-hidden />
                {slide.rating.toFixed(1)}
              </span>
              {slide.meta ? (
                <span className="text-[13px] tracking-wide">{slide.meta}</span>
              ) : null}
            </p>

            <p className="hero-line hero-line-4 mt-3 max-w-lg line-clamp-4 text-[15px] leading-relaxed text-cream/78 sm:mt-4 sm:line-clamp-3 sm:text-base sm:leading-7">
              {slide.overview}
            </p>

            <div className="hero-line hero-line-5 mt-6 flex flex-wrap items-center gap-2.5 sm:mt-7">
              <Link
                href={`/movie/${slide.id}`}
                className="cta-shine group relative inline-flex min-h-11 items-center gap-2 overflow-hidden rounded-lg bg-amber px-5 text-sm font-semibold tracking-wide text-(--on-amber) shadow-[0_12px_28px_-16px_color-mix(in_srgb,var(--amber)_40%,transparent)] transition-[background-color,box-shadow,transform] hover:bg-(--amber-dim) hover:text-cream active:scale-[0.98]"
              >
                <span className="cta-shine-beam pointer-events-none absolute inset-0" />
                <Info className="relative size-4" aria-hidden />
                <span className="relative">More info</span>
              </Link>
              <TrailerButton
                youtubeKey={slide.trailerKey}
                movieId={slide.id}
                title={slide.title}
                label="Watch trailer"
                variant="ghost"
                className="min-h-11 rounded-lg border-cream/25 bg-black/20 px-5 backdrop-blur-md"
                onOpenChange={setTrailerOpen}
              />
            </div>
          </div>
        </div>

        {count > 1 ? (
          <>
            <button
              type="button"
              aria-label={
                isPaused ? "Play featured slides" : "Pause featured slides"
              }
              aria-pressed={isPaused}
              onClick={() => setIsPaused((paused) => !paused)}
              className={cn(
                "absolute top-4 right-4 z-20 inline-flex size-9 items-center justify-center rounded-full border border-cream/15 bg-black/45 text-cream/75 shadow-[0_10px_28px_-16px_rgba(0,0,0,0.85)] backdrop-blur-md transition-[color,border-color,background-color] hover:border-cream/30 hover:text-cream sm:top-5 sm:right-5 sm:size-10",
                isPaused && "border-amber/35 bg-amber/15 text-amber",
              )}
            >
              {isPaused ? (
                <Play className="size-3.5 fill-current" />
              ) : (
                <Pause className="size-3.5" />
              )}
            </button>

            <div
              className="absolute inset-x-0 bottom-0 z-20 flex justify-center px-5 pb-3 sm:px-8 lg:px-10"
              role="tablist"
              aria-label="Featured slides"
            >
              <div className="flex w-full max-w-xs items-center gap-1.5 sm:max-w-sm">
                {slides.map((s, i) => {
                  const isCurrent = i === index;
                  const isPast = i < index;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`Show ${s.title}`}
                      onClick={() => goTo(i)}
                      className="group/seg relative h-5 min-w-0 flex-1"
                    >
                      <span
                        className={cn(
                          "absolute inset-x-0 bottom-0 h-[3px] overflow-hidden rounded-full bg-cream/20 transition-[background-color,height] group-hover/seg:bg-cream/40",
                          isPast && "bg-amber",
                          isCurrent && "h-1 bg-cream/25",
                        )}
                      >
                        {isCurrent ? (
                          <span
                            ref={progressRef}
                            className="absolute inset-y-0 left-0 w-0 rounded-full bg-amber"
                          />
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
