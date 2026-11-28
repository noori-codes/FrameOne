"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Info,
  Loader2,
  Play,
  Plus,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { toggleList } from "@/app/actions/favorites";
import type { TitlePreviewPayload } from "@/lib/title-preview";
import { LIST_WATCHLIST } from "@/lib/lists";
import { mediaPath } from "@/lib/tmdb";
import { cn } from "@/lib/utils";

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
  const closeRef = useRef<HTMLButtonElement>(null);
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
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const focusId = window.requestAnimationFrame(() => closeRef.current?.focus());
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      window.cancelAnimationFrame(focusId);
    };
  }, [onClose]);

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
      className="title-preview-root fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-5 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close preview"
        className="title-preview-backdrop absolute inset-0 bg-[color-mix(in_srgb,var(--background)_55%,transparent)] backdrop-blur-xl"
        onClick={onClose}
      />

      <div className="title-preview-panel glass-panel relative z-10 flex max-h-[min(92dvh,920px)] w-full max-w-3xl flex-col overflow-hidden rounded-t-[1.75rem] border-cream/14 shadow-[0_40px_100px_-36px_rgba(0,0,0,0.95),0_0_0_1px_color-mix(in_srgb,var(--amber)_12%,transparent)] sm:rounded-[1.75rem]">
        <div className="flex shrink-0 items-center justify-center pt-3 pb-1 sm:pt-3.5">
          <span
            aria-hidden
            className="h-1 w-10 rounded-full bg-cream/25"
          />
        </div>

        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3.5 right-3.5 z-20 inline-flex size-9 items-center justify-center rounded-full border border-cream/15 bg-black/45 text-cream/75 backdrop-blur-md transition-[border-color,background-color,color,transform] hover:border-cream/35 hover:bg-black/60 hover:text-cream active:scale-95"
        >
          <X className="size-4" strokeWidth={2} />
        </button>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {/* Hero */}
          <div className="relative aspect-16/10 w-full overflow-hidden bg-stage sm:aspect-16/9">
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
                {(data?.backdropUrl || data?.posterUrl) && (
                  <Image
                    src={data.backdropUrl ?? data.posterUrl!}
                    alt=""
                    fill
                    priority
                    sizes="(max-width: 768px) 100vw, 768px"
                    className="object-cover object-center"
                  />
                )}
                <div
                  aria-hidden
                  className="absolute inset-0 bg-[linear-gradient(180deg,transparent_35%,color-mix(in_srgb,var(--background)_88%,transparent)_78%,var(--background)_100%)]"
                />
                <div
                  aria-hidden
                  className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_20%,color-mix(in_srgb,var(--amber)_14%,transparent),transparent_55%)]"
                />
              </>
            )}
          </div>

          <div className="relative -mt-16 px-5 pb-8 sm:-mt-20 sm:px-8 sm:pb-10">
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
                <div className="mt-6 grid gap-5 rounded-2xl border border-cream/10 bg-black/35 p-4 shadow-[inset_0_1px_0_color-mix(in_srgb,white_6%,transparent)] backdrop-blur-md sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:gap-6 sm:p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      {data.matchPercent != null ? (
                        <span className="font-semibold text-amber">
                          {data.matchPercent}% Match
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
                          {data.runtimeLabel}
                        </span>
                      ) : null}
                      {data.genres.slice(0, 2).map((genre) => (
                        <span
                          key={genre}
                          className="rounded-md border border-cream/15 px-1.5 py-0.5 text-[11px] text-cream/55"
                        >
                          {genre}
                        </span>
                      ))}
                    </div>
                    {data.overview ? (
                      <p className="mt-3 text-sm leading-relaxed text-cream/72 sm:text-[15px]">
                        {data.overview}
                      </p>
                    ) : null}
                  </div>

                  <div className="min-w-0">
                    {data.genres.length > 0 ? (
                      <p className="text-[12px] leading-relaxed text-cream/45">
                        <span className="text-cream/30">Genres: </span>
                        {data.genres.join(", ")}
                      </p>
                    ) : null}
                    {data.cast.length > 0 ? (
                      <div className="mt-4">
                        <p className="text-[11px] font-semibold tracking-[0.18em] text-cream/40 uppercase">
                          Cast
                        </p>
                        <ul className="mt-2.5 flex gap-2.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
