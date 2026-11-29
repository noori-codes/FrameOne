"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { HScrollRail } from "@/components/h-scroll-rail";
import { LandscapeCard } from "@/components/landscape-card";
import { MovieCard } from "@/components/movie-card";
import type { MediaKind, TmdbMovie } from "@/lib/tmdb";
import { cn } from "@/lib/utils";

type MovieRowProps = {
  id: string;
  title: string;
  subtitle?: string;
  movies: TmdbMovie[];
  /** Optional “See all” link (e.g. /genres/35). */
  href?: string;
  /** Defaults to movie; use `tv` for series rows. */
  mediaType?: MediaKind;
  favoriteIds?: number[];
  /** Mount favorite hearts (signed-in only). */
  showFavorite?: boolean;
  /** Netflix-style rank numerals beside posters (Top 10). */
  ranked?: boolean;
  /** Poster tiles (default) or wide backdrop tiles. */
  variant?: "poster" | "landscape";
};

/**
 * Horizontal catalog row — poster or landscape tiles with scroll fades + arrows.
 */
export function MovieRow({
  id,
  title,
  subtitle,
  movies,
  href,
  mediaType = "movie",
  favoriteIds,
  showFavorite = false,
  ranked = false,
  variant = "poster",
}: MovieRowProps) {
  const isLandscape = variant === "landscape";
  const row = movies;
  const favoriteSet =
    favoriteIds && favoriteIds.length > 0 ? new Set(favoriteIds) : null;

  if (row.length === 0) return null;

  return (
    <section
      id={id}
      aria-label={title}
      className="row-reveal scroll-mt-24 space-y-4 sm:space-y-5"
    >
      <div className="flex items-end justify-between gap-3 px-5 sm:gap-4 sm:px-8 lg:px-12 xl:px-16">
        <div className="min-w-0">
          <h2 className="font-display text-2xl tracking-tight text-cream sm:text-3xl md:text-4xl">
            {href ? (
              <Link
                href={href}
                className="group inline-flex max-w-full items-center gap-1.5 text-cream transition-colors duration-200 hover:text-amber"
              >
                <span className="truncate">{title}</span>
                <ChevronRight
                  aria-hidden
                  strokeWidth={2.5}
                  className="size-[0.7em] shrink-0 text-cream/30 transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-amber"
                />
              </Link>
            ) : (
              title
            )}
          </h2>
          {subtitle ? (
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-cream/45 sm:text-[15px]">
              {subtitle}
            </p>
          ) : null}
        </div>
      </div>

      <HScrollRail
        label={title}
        itemCount={row.length}
        fadeTone="background"
        controlsTopClassName={isLandscape ? "top-[38%]" : "top-[46%]"}
        trackClassName="movie-row-scroller px-5 pt-1 pb-5 sm:px-8 lg:px-12 xl:px-16"
      >
        <ul
          className={cn(
            "flex snap-x snap-mandatory",
            ranked
              ? "gap-1 sm:gap-1.5 lg:gap-2"
              : isLandscape
                ? "gap-3 sm:gap-4"
                : "gap-3 sm:gap-3.5 lg:gap-4",
          )}
        >
          {row.map((movie, i) => (
            <li
              key={movie.id}
              className={cn(
                "min-w-0 shrink-0 grow-0 snap-start",
                ranked
                  ? "relative basis-[11.5rem] sm:basis-[13.5rem] md:basis-[15.5rem] lg:basis-[17.5rem] xl:basis-[19rem]"
                  : isLandscape
                    ? "basis-[min(85vw,22rem)] sm:basis-[28rem] md:basis-[30rem] lg:basis-[32rem]"
                    : "basis-[9.75rem] sm:basis-48 md:basis-56 lg:basis-[15.5rem] xl:basis-[17rem]",
              )}
            >
              {isLandscape ? (
                <LandscapeCard
                  id={movie.id}
                  title={movie.title}
                  backdropPath={movie.backdrop_path}
                  posterPath={movie.poster_path}
                  voteAverage={movie.vote_average}
                  year={movie.release_date?.slice(0, 4)}
                  mediaType={mediaType}
                  priority={i < 2}
                />
              ) : ranked ? (
                <div className="relative flex items-end">
                  <span
                    aria-hidden
                    className="pointer-events-none absolute bottom-1 left-0 z-0 translate-x-[-6%] font-marquee text-[5.5rem] leading-none font-semibold text-transparent [-webkit-text-stroke:2px_color-mix(in_srgb,var(--cream)_55%,transparent)] sm:text-[6.5rem] md:text-[7.5rem] lg:text-[8.5rem]"
                  >
                    {i + 1}
                  </span>
                  <div className="relative z-10 ml-[2.1rem] min-w-0 flex-1 sm:ml-[2.4rem] md:ml-[2.75rem]">
                    <MovieCard
                      id={movie.id}
                      title={movie.title}
                      posterPath={movie.poster_path}
                      voteAverage={movie.vote_average}
                      mediaType={mediaType}
                      showFavorite={showFavorite}
                      initialFavorite={favoriteSet?.has(movie.id) ?? false}
                      priority={i < 3}
                      sizes="(max-width: 640px) 140px, (max-width: 768px) 160px, (max-width: 1024px) 180px, 200px"
                    />
                  </div>
                </div>
              ) : (
                <MovieCard
                  id={movie.id}
                  title={movie.title}
                  posterPath={movie.poster_path}
                  voteAverage={movie.vote_average}
                  mediaType={mediaType}
                  showFavorite={showFavorite}
                  initialFavorite={favoriteSet?.has(movie.id) ?? false}
                  sizes="(max-width: 640px) 156px, (max-width: 768px) 192px, (max-width: 1024px) 224px, (max-width: 1280px) 248px, 272px"
                />
              )}
            </li>
          ))}
          <li
            aria-hidden
            className="w-3 shrink-0 grow-0 basis-3 sm:w-5 sm:basis-5"
          />
        </ul>
      </HScrollRail>
    </section>
  );
}
