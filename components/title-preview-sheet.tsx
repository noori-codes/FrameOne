"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Info,
  Loader2,
  Play,
  Plus,
  Quote,
  Star,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { toggleList } from "@/app/actions/favorites";
import type { TitlePreviewPayload } from "@/lib/title-preview";
import { LIST_WATCHLIST } from "@/lib/lists";
import { mediaPath, posterUrl } from "@/lib/tmdb";
import { cn } from "@/lib/utils";

const DISMISS_DISTANCE = 140;

export type TitlePreviewTarget = {
  id: number;
  mediaType: "movie" | "tv";
  title?: string;
  posterPath?: string | null;
};

type TitlePreviewSheetProps = {
  target: TitlePreviewTarget;
  onClose: () => void;
  onOpenRelated: (next: TitlePreviewTarget) => void;
};

function youtubeEmbedUrl(key: string) {
  return `https://www.youtube.com/embed/${key}?autoplay=1&rel=0`;
}

/**
 * Premium glass title sheet — backdrop hero, actions, meta, cast, related.
 */
export function TitlePreviewSheet({
  target,
  onClose,
  onOpenRelated,
}: TitlePreviewSheetProps) {
  const router = useRouter();
  const titleId = useId();
  const handleRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLButtonElement>(null);
  const dragSession = useRef<{
    pointerId: number;
    startY: number;
    y: number;
  } | null>(null);
  const ignoreBackdropClick = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [data, setData] = useState<TitlePreviewPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [playingTrailer, setPlayingTrailer] = useState(false);
  const [watchlistPending, startWatchlist] = useTransition();
  const [watchlistSaved, setWatchlistSaved] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    const focusId = window.requestAnimationFrame(() => handleRef.current?.focus());
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      window.cancelAnimationFrame(focusId);
    };
  }, []);

  function onHandlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    // Left button only — ignore right-click / middle-click.
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();

    const handle = event.currentTarget;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    const startY = event.clientY;
    const pointerId = event.pointerId;

    dragSession.current = { pointerId, startY, y: 0 };

    // CSS enter animation uses fill-mode:both and owns `transform`/`opacity`.
    // Kill it so inline drag styles actually paint.
    if (panel) {
      panel.style.animation = "none";
      panel.style.transition = "none";
      panel.style.opacity = "1";
      panel.style.transform = "translate3d(0, 0, 0)";
    }
    if (backdrop) {
      backdrop.style.animation = "none";
      backdrop.style.transition = "none";
      backdrop.style.opacity = "1";
      // Prevent the release-click on the dimmed layer from closing the sheet.
      backdrop.style.pointerEvents = "none";
    }

    try {
      handle.setPointerCapture(pointerId);
    } catch {
      // Older browsers / lost target — window listeners still cover us.
    }

    function onMove(ev: PointerEvent) {
      if (ev.pointerId !== pointerId) return;
      const session = dragSession.current;
      if (!session) return;
      const raw = Math.max(0, ev.clientY - startY);
      const y = raw < 220 ? raw : 220 + (raw - 220) * 0.35;
      session.y = y;
      if (panel) panel.style.transform = `translate3d(0, ${y}px, 0)`;
      if (backdrop) backdrop.style.opacity = String(Math.max(0.35, 1 - y / 500));
    }

    function teardown() {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      try {
        if (handle.hasPointerCapture(pointerId)) {
          handle.releasePointerCapture(pointerId);
        }
      } catch {
        // ignore
      }
    }

    function onUp(ev: PointerEvent) {
      if (ev.pointerId !== pointerId) return;
      teardown();

      const y = dragSession.current?.y ?? 0;
      dragSession.current = null;

      if (backdrop) backdrop.style.pointerEvents = "";

      // Block the synthetic click that browsers fire after a drag release.
      ignoreBackdropClick.current = true;
      window.setTimeout(() => {
        ignoreBackdropClick.current = false;
      }, 400);

      if (y >= DISMISS_DISTANCE) {
        if (panel) {
          panel.style.transition =
            "transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease-out";
          panel.style.transform = `translate3d(0, ${window.innerHeight}px, 0)`;
          panel.style.opacity = "0";
        }
        if (backdrop) {
          backdrop.style.transition = "opacity 240ms ease-out";
          backdrop.style.opacity = "0";
        }
        window.setTimeout(() => onCloseRef.current(), 300);
        return;
      }

      // Not far enough — glide back to rest.
      if (panel) {
        panel.style.transition =
          "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)";
        panel.style.transform = "translate3d(0, 0, 0)";
      }
      if (backdrop) {
        backdrop.style.transition = "opacity 340ms ease-out";
        backdrop.style.opacity = "1";
      }
      window.setTimeout(() => {
        if (panel) {
          panel.style.transition = "";
          // Keep animation:none + resting transform so a second drag still works.
          panel.style.transform = "translate3d(0, 0, 0)";
        }
        if (backdrop) backdrop.style.transition = "";
      }, 360);
    }

    handle.addEventListener("pointermove", onMove, { passive: true });
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);
      setData(null);
      setPlayingTrailer(false);
      setWatchlistSaved(false);
      try {
        const res = await fetch(
          `/api/title-preview/${target.mediaType}/${target.id}`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error("Couldn’t load this title.");
        const payload = (await res.json()) as TitlePreviewPayload;
        if (!cancelled) setData(payload);
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Couldn’t load this title.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [target.id, target.mediaType]);

  const openFull = useCallback(() => {
    onClose();
    router.push(mediaPath(target.mediaType, target.id));
  }, [onClose, router, target.id, target.mediaType]);

  function addToWatchlist() {
    if (!data || watchlistPending || watchlistSaved) return;
    startWatchlist(async () => {
      const formData = new FormData();
      formData.set("movieId", String(data.id));
      formData.set("title", data.title);
      formData.set("posterPath", data.posterPath ?? "");
      formData.set("listType", LIST_WATCHLIST);
      formData.set("mediaType", data.mediaType);
      const result = await toggleList(
        { saved: false, listType: LIST_WATCHLIST },
        formData,
      );
      if (result.error === "Sign in to save titles.") {
        onClose();
        router.push(
          `/signin?callbackUrl=${encodeURIComponent(mediaPath(data.mediaType, data.id))}`,
        );
        return;
      }
      if (!result.error) setWatchlistSaved(true);
    });
  }

  const sheet = (
    <div
      className="title-preview-root fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-5 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        ref={backdropRef}
        type="button"
        tabIndex={-1}
        aria-label="Close preview"
        className="title-preview-backdrop absolute inset-0 bg-[color-mix(in_srgb,var(--background)_55%,transparent)] backdrop-blur-[28px]"
        onClick={() => {
          if (ignoreBackdropClick.current || dragSession.current) return;
          onClose();
        }}
      />

      <div
        ref={panelRef}
        className="title-preview-panel relative z-10 flex max-h-[min(92dvh,920px)] w-full max-w-3xl flex-col overflow-hidden rounded-t-[1.75rem] border border-cream/14 bg-stage/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),inset_0_0_0_1px_rgba(255,255,255,0.04),0_40px_100px_-36px_rgba(0,0,0,0.95)] backdrop-blur-2xl backdrop-saturate-150 will-change-transform sm:rounded-[1.75rem]"
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {/* Hero is flush to the top; drag handle floats over it */}
          <div className="relative">
            <div className="relative aspect-16/10 w-full overflow-hidden bg-stage sm:aspect-[2/1]">
              {playingTrailer && data?.trailerKey ? (
                <iframe
                  title={`${data.title} trailer`}
                  src={youtubeEmbedUrl(data.trailerKey)}
                  className="absolute inset-0 h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <>
                  {(() => {
                    const heroSrc =
                      data?.backdropUrl ??
                      data?.posterUrl ??
                      posterUrl(target.posterPath ?? null, "w780");
                    return heroSrc ? (
                      <Image
                        src={heroSrc}
                        alt=""
                        fill
                        priority
                        sizes="(max-width: 768px) 100vw, 768px"
                        className="object-cover object-[center_20%]"
                      />
                    ) : null;
                  })()}
                  <div
                    aria-hidden
                    className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-black/65 via-black/25 to-transparent"
                  />
                  <div
                    aria-hidden
                    className="absolute inset-x-0 bottom-0 h-[70%] bg-[linear-gradient(180deg,transparent_0%,color-mix(in_srgb,var(--stage)_28%,transparent)_40%,color-mix(in_srgb,var(--stage)_62%,transparent)_72%,color-mix(in_srgb,var(--stage)_78%,transparent)_100%)]"
                  />
                </>
              )}
            </div>

            {/* Left-click + drag down on this bar to dismiss */}
            <div
              ref={handleRef}
              role="button"
              tabIndex={0}
              aria-label="Drag down to close"
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onClose();
                }
              }}
              onPointerDown={onHandlePointerDown}
              onContextMenu={(e) => e.preventDefault()}
              className="absolute inset-x-0 top-0 z-30 flex h-20 cursor-grab touch-none select-none items-start justify-center pt-3.5 active:cursor-grabbing"
            >
              <span
                aria-hidden
                className="h-1.5 w-11 rounded-full bg-cream/45 shadow-[0_1px_8px_rgba(0,0,0,0.45)]"
              />
            </div>

            {/* Overlap hero; top of this block is transparent so the fade continues */}
            <div className="relative -mt-24 bg-[linear-gradient(180deg,transparent_0%,color-mix(in_srgb,var(--stage)_55%,transparent)_56px)] px-5 pt-2 pb-8 sm:-mt-28 sm:px-8 sm:pb-10">
            {loading ? (
              <PreviewSkeleton />
            ) : error || !data ? (
              <div className="rounded-2xl border border-cream/10 bg-black/30 px-5 py-8 text-center">
                <p className="text-sm text-cream/60">
                  {error ?? "This title isn’t available."}
                </p>
                <button
                  type="button"
                  onClick={openFull}
                  className="mt-4 inline-flex min-h-10 items-center rounded-full border border-cream/20 px-4 text-sm text-cream/80 hover:border-amber/40 hover:text-amber"
                >
                  Open full page
                </button>
              </div>
            ) : (
              <>
                <h2
                  id={titleId}
                  className="max-w-[18ch] font-display text-3xl leading-[0.95] tracking-tight text-cream sm:text-4xl md:text-5xl"
                >
                  {data.title}
                </h2>
                {data.tagline ? (
                  <p className="mt-2 max-w-xl text-sm italic text-cream/50 sm:text-[15px]">
                    {data.tagline}
                  </p>
                ) : null}

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  {data.trailerKey ? (
                    <button
                      type="button"
                      onClick={() => setPlayingTrailer(true)}
                      className="cta-shine group relative inline-flex min-h-11 items-center gap-2 overflow-hidden rounded-full bg-amber px-5 text-sm font-semibold text-[color:var(--on-amber)] shadow-[0_14px_40px_-16px_color-mix(in_srgb,var(--amber)_65%,transparent)] transition-[background-color,transform] hover:bg-(--amber-dim) active:scale-[0.98]"
                    >
                      <span className="cta-shine-beam pointer-events-none absolute inset-0" />
                      <Play className="relative size-4 fill-current" aria-hidden />
                      <span className="relative">
                        {data.mediaType === "tv" && data.seasonLabel
                          ? `Play ${data.seasonLabel}`
                          : "Play trailer"}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={openFull}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-cream px-5 text-sm font-semibold text-background transition-transform active:scale-[0.98]"
                    >
                      <Play className="size-4 fill-current" aria-hidden />
                      Open title
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={addToWatchlist}
                    disabled={watchlistPending || watchlistSaved}
                    aria-label={
                      watchlistSaved ? "On your watchlist" : "Add to watchlist"
                    }
                    className={cn(
                      "inline-flex size-11 items-center justify-center rounded-full border transition-[border-color,background-color,color,transform] active:scale-95",
                      watchlistSaved
                        ? "border-amber/40 bg-amber/15 text-amber"
                        : "border-cream/20 bg-black/35 text-cream/85 hover:border-cream/40 hover:bg-black/50 hover:text-cream",
                    )}
                  >
                    {watchlistPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Plus
                        className={cn("size-5", watchlistSaved && "rotate-45")}
                        strokeWidth={2}
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={openFull}
                    className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-full border border-cream/18 bg-black/30 px-4 text-sm font-medium text-cream/85 backdrop-blur-md transition-[border-color,background-color,color] hover:border-cream/35 hover:bg-black/45 hover:text-cream"
                  >
                    <Info className="size-3.5" aria-hidden />
                    More info
                  </button>
                </div>

                {/* Meta + overview glass card */}
                <div className="mt-6 grid gap-5 rounded-2xl border border-cream/10 bg-black/35 p-4 shadow-[inset_0_1px_0_color-mix(in_srgb,white_6%,transparent)] backdrop-blur-md sm:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] sm:gap-6 sm:p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      {data.matchPercent != null ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber">
                          <Star className="size-3.5 fill-amber" aria-hidden />
                          {data.matchPercent}% Match
                        </span>
                      ) : null}
                      {data.voteCount > 0 ? (
                        <span className="text-cream/40">
                          {data.voteCount.toLocaleString()} votes
                        </span>
                      ) : null}
                      {data.year ? (
                        <span className="text-cream/55">{data.year}</span>
                      ) : null}
                      {data.certification ? (
                        <span className="rounded-md border border-cream/20 px-1.5 py-0.5 text-[11px] font-medium tracking-wide text-cream/70 uppercase">
                          {data.certification}
                        </span>
                      ) : null}
                      {data.runtimeLabel ? (
                        <span className="rounded-md border border-cream/20 px-1.5 py-0.5 text-[11px] font-medium text-cream/70">
                          {data.mediaType === "tv"
                            ? `${data.runtimeLabel}/ep`
                            : data.runtimeLabel}
                        </span>
                      ) : null}
                    </div>
                    {data.overview ? (
                      <p className="mt-3 text-sm leading-relaxed text-cream/72 sm:text-[15px]">
                        {data.overview}
                      </p>
                    ) : null}
                    {data.keywords.length > 0 ? (
                      <ul className="mt-3.5 flex flex-wrap gap-1.5">
                        {data.keywords.map((keyword) => (
                          <li
                            key={keyword}
                            className="rounded-full border border-cream/12 bg-cream/[0.03] px-2.5 py-0.5 text-[11px] text-cream/50"
                          >
                            {keyword}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>

                  <div className="min-w-0 space-y-3 text-[12px] leading-relaxed text-cream/55">
                    {data.director ? (
                      <p>
                        <span className="text-cream/35">Director: </span>
                        <span className="text-cream/75">{data.director}</span>
                      </p>
                    ) : null}
                    {data.creators.length > 0 ? (
                      <p>
                        <span className="text-cream/35">Created by: </span>
                        <span className="text-cream/75">
                          {data.creators.join(", ")}
                        </span>
                      </p>
                    ) : null}
                    {data.genres.length > 0 ? (
                      <p>
                        <span className="text-cream/35">Genres: </span>
                        <span className="text-cream/75">
                          {data.genres.join(", ")}
                        </span>
                      </p>
                    ) : null}
                    {data.language ? (
                      <p>
                        <span className="text-cream/35">Language: </span>
                        <span className="text-cream/75">{data.language}</span>
                      </p>
                    ) : null}
                    {data.status ? (
                      <p>
                        <span className="text-cream/35">Status: </span>
                        <span className="text-cream/75">{data.status}</span>
                      </p>
                    ) : null}
                    {data.seasonCount != null ? (
                      <p>
                        <span className="text-cream/35">Seasons: </span>
                        <span className="text-cream/75">
                          {data.seasonCount}
                          {data.episodeCount != null
                            ? ` · ${data.episodeCount} episodes`
                            : ""}
                        </span>
                      </p>
                    ) : null}
                    {data.cast.length > 0 ? (
                      <div className="pt-1">
                        <p className="text-[11px] font-semibold tracking-[0.18em] text-cream/40 uppercase">
                          Cast
                        </p>
                        <ul className="mt-2.5 flex gap-2.5 overflow-x-auto pb-1">
                          {data.cast.map((person) => (
                            <li key={person.id} className="w-14 shrink-0">
                              <Link
                                href={`/person/${person.id}`}
                                onClick={onClose}
                                className="group/cast block"
                              >
                                <span className="relative mx-auto block size-12 overflow-hidden rounded-full bg-stage ring-1 ring-cream/15 transition-[ring-color,transform] group-hover/cast:ring-amber/40">
                                  {person.profileUrl ? (
                                    <Image
                                      src={person.profileUrl}
                                      alt=""
                                      fill
                                      sizes="48px"
                                      className="object-cover"
                                    />
                                  ) : (
                                    <span className="flex h-full items-center justify-center text-xs text-cream/40">
                                      {person.name.slice(0, 1)}
                                    </span>
                                  )}
                                </span>
                                <span className="mt-1.5 block truncate text-center text-[10px] text-cream/50 group-hover/cast:text-cream/75">
                                  {person.name}
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Reviews */}
                {data.reviews.length > 0 ? (
                  <section className="mt-8">
                    <div className="flex items-end justify-between gap-3">
                      <h3 className="font-display text-2xl tracking-tight text-cream">
                        Reviews
                      </h3>
                      {data.reviewCount > data.reviews.length ? (
                        <p className="text-xs tracking-wide text-cream/40">
                          {data.reviewCount.toLocaleString()} on TMDB
                        </p>
                      ) : null}
                    </div>
                    <ul className="mt-4 space-y-3">
                      {data.reviews.map((review) => (
                        <li
                          key={review.id}
                          className="rounded-2xl border border-cream/10 bg-black/30 p-4 shadow-[inset_0_1px_0_color-mix(in_srgb,white_5%,transparent)]"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <Quote
                              className="size-3.5 text-amber/70"
                              aria-hidden
                            />
                            <p className="text-sm font-medium text-cream/85">
                              {review.author}
                            </p>
                            {review.rating != null ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber/25 bg-amber/10 px-2 py-0.5 text-[11px] font-medium text-amber">
                                <Star
                                  className="size-3 fill-amber"
                                  aria-hidden
                                />
                                {review.rating}/10
                              </span>
                            ) : null}
                            {review.createdAt ? (
                              <span className="text-[11px] text-cream/35">
                                {review.createdAt}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-2.5 text-sm leading-relaxed text-cream/65">
                            {review.content.length > 420
                              ? `${review.content.slice(0, 420).trimEnd()}…`
                              : review.content}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {/* Episodes (TV) */}
                {data.episodes.length > 0 ? (
                  <section className="mt-8">
                    <div className="flex items-end justify-between gap-3">
                      <h3 className="font-display text-2xl tracking-tight text-cream">
                        Episodes
                      </h3>
                      {data.seasonLabel ? (
                        <p className="text-xs tracking-wide text-cream/40">
                          {data.seasonLabel}
                        </p>
                      ) : null}
                    </div>
                    <ul className="movie-row-scroller mt-4 flex gap-3 overflow-x-auto pb-1">
                      {data.episodes.map((ep) => (
                        <li
                          key={ep.episodeNumber}
                          className="w-[11.5rem] shrink-0 sm:w-52"
                        >
                          <div className="overflow-hidden rounded-xl border border-cream/10 bg-black/30">
                            <div className="relative aspect-video bg-stage">
                              {ep.stillUrl ? (
                                <Image
                                  src={ep.stillUrl}
                                  alt=""
                                  fill
                                  sizes="208px"
                                  className="object-cover"
                                />
                              ) : null}
                              <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-medium text-cream/85 backdrop-blur-sm">
                                E{ep.episodeNumber}
                              </span>
                            </div>
                            <div className="px-2.5 py-2">
                              <p className="line-clamp-1 text-xs font-medium text-cream/85">
                                {ep.name}
                              </p>
                              {ep.overview ? (
                                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-cream/40">
                                  {ep.overview}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {/* More like this */}
                {data.related.length > 0 ? (
                  <section className="mt-8">
                    <h3 className="font-display text-2xl tracking-tight text-cream">
                      More like this
                    </h3>
                    <ul className="movie-row-scroller mt-4 flex gap-3 overflow-x-auto pb-1">
                      {data.related.map((item) => (
                        <li
                          key={`${item.mediaType}-${item.id}`}
                          className="w-[6.75rem] shrink-0 sm:w-32"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onOpenRelated({
                                id: item.id,
                                mediaType: item.mediaType,
                                title: item.title,
                                posterPath: item.posterPath,
                              })
                            }
                            className="group/rel block w-full text-left"
                          >
                            <span className="relative block aspect-2/3 overflow-hidden rounded-xl bg-stage ring-1 ring-cream/10 transition-[transform,ring-color,box-shadow] group-hover/rel:-translate-y-0.5 group-hover/rel:ring-amber/35 group-hover/rel:shadow-[0_18px_36px_-18px_rgba(0,0,0,0.85)]">
                              {item.posterUrl ? (
                                <Image
                                  src={item.posterUrl}
                                  alt={item.title}
                                  fill
                                  sizes="128px"
                                  className="object-cover transition-transform duration-700 group-hover/rel:scale-[1.04]"
                                />
                              ) : (
                                <span className="flex h-full items-center justify-center p-2 text-center text-[11px] text-cream/45">
                                  {item.title}
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </>
            )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(sheet, document.body);
}

function PreviewSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="h-10 w-2/3 rounded-lg bg-cream/10" />
      <div className="flex gap-2.5">
        <div className="h-11 w-36 rounded-full bg-cream/10" />
        <div className="size-11 rounded-full bg-cream/10" />
        <div className="ml-auto h-11 w-28 rounded-full bg-cream/10" />
      </div>
      <div className="h-36 rounded-2xl bg-cream/[0.07]" />
      <div className="h-6 w-40 rounded bg-cream/10" />
      <div className="flex gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-40 w-28 shrink-0 rounded-xl bg-cream/[0.07]" />
        ))}
      </div>
    </div>
  );
}
