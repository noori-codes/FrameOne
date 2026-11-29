"use client";

import { Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { MouseEvent } from "react";
import { useState } from "react";
import { useTitlePreviewOptional } from "@/components/title-preview-provider";
import {
  backdropUrl,
  mediaPath,
  posterUrl,
  type MediaKind,
} from "@/lib/tmdb";
import { cn } from "@/lib/utils";

type LandscapeCardProps = {
  id: number;
  title: string;
  backdropPath: string | null;
  posterPath?: string | null;
  voteAverage?: number;
  year?: string;
  mediaType?: MediaKind;
  priority?: boolean;
  className?: string;
};

/**
 * Wide backdrop tile for spotlight rows — art + title; click opens preview.
 */
export function LandscapeCard({
  id,
  title,
  backdropPath,
  posterPath = null,
  voteAverage,
  year,
  mediaType = "movie",
  priority = false,
  className,
}: LandscapeCardProps) {
  const preview = useTitlePreviewOptional();
  const src =
    backdropUrl(backdropPath, "w780") ?? posterUrl(posterPath, "w500");
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;
  const rating =
    voteAverage != null && voteAverage > 0 ? voteAverage.toFixed(1) : null;
  const detailHref = mediaPath(mediaType, id);

  function onCardClick(event: MouseEvent<HTMLAnchorElement>) {
    if (!preview) return;
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    preview.openPreview({
      id,
      mediaType,
      title,
      posterPath,
    });
  }

  return (
    <article
      className={cn(
        "group relative isolate overflow-hidden rounded-xl bg-stage ring-1 ring-cream/10 transition-[transform,box-shadow,ring-color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform hover:-translate-y-1 hover:ring-cream/20 hover:shadow-[0_28px_56px_-24px_rgba(0,0,0,0.9)]",
        className,
      )}
    >
      <Link
        href={detailHref}
        onClick={onCardClick}
        className="relative block aspect-video w-full"
        aria-label={title}
      >
        {showImage ? (
          <Image
            src={src!}
            alt=""
            fill
            priority={priority}
            sizes="(max-width: 640px) 85vw, (max-width: 1024px) 42vw, 28vw"
            onError={() => setFailed(true)}
            className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
          />
        ) : (
          <span className="absolute inset-0 bg-stage" />
        )}
        <div
          aria-hidden
          className="absolute inset-0 bg-linear-to-t from-black via-black/45 to-transparent opacity-90"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-linear-to-r from-black/55 via-transparent to-transparent"
        />
      </Link>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-3.5 sm:p-4">
        {rating || year ? (
          <p className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] text-cream/55">
            {rating ? (
              <span className="inline-flex items-center gap-1 text-amber">
                <Star className="size-3 fill-current" aria-hidden />
                {rating}
              </span>
            ) : null}
            {year ? <span>{year}</span> : null}
          </p>
        ) : null}
        <h3 className="line-clamp-2 font-display text-lg leading-tight tracking-tight text-cream sm:text-xl">
          {title}
        </h3>
      </div>
    </article>
  );
}
