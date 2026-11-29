"use client";

import Image from "next/image";
import { useState } from "react";
import { HScrollRail } from "@/components/h-scroll-rail";
import { TrailerButton } from "@/components/trailer-button";
import {
  stillUrl,
  type TmdbImageAsset,
  type TmdbVideo,
} from "@/lib/tmdb";
import { cn } from "@/lib/utils";

type TitleMediaProps = {
  title: string;
  clips: TmdbVideo[];
  stills: TmdbImageAsset[];
  className?: string;
};

const PRIMARY_CLIPS = 4;

/**
 * Horizontal videos + stills strips with scroll affordances.
 * Intended to sit inside a DetailBox (or similar).
 */
export function TitleMedia({
  title,
  clips,
  stills,
  className,
}: TitleMediaProps) {
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [showAllClips, setShowAllClips] = useState(false);

  if (clips.length === 0 && stills.length === 0) return null;

  const visibleClips = showAllClips
    ? clips
    : clips.slice(0, PRIMARY_CLIPS);
  const hiddenCount = Math.max(0, clips.length - PRIMARY_CLIPS);

  return (
    <div className={cn("space-y-6", className)}>
      {clips.length > 0 ? (
        <div className="space-y-3">
          <p className="text-[10px] font-semibold tracking-[0.18em] text-cream/40 uppercase">
            Videos
          </p>
          <HScrollRail label="Videos" itemCount={visibleClips.length}>
            <ul className="flex gap-3 pb-1 sm:gap-3.5">
              {visibleClips.map((clip) => (
                <li
                  key={clip.key}
                  className="w-[14.5rem] shrink-0 sm:w-[16rem]"
                >
                  <div className="relative aspect-video overflow-hidden rounded-xl bg-stage ring-1 ring-cream/10">
                    <Image
                      src={`https://i.ytimg.com/vi/${clip.key}/hqdefault.jpg`}
                      alt=""
                      fill
                      sizes="256px"
                      className="object-cover"
                    />
                    <div
                      aria-hidden
                      className="absolute inset-0 bg-black/35"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <TrailerButton
                        youtubeKey={clip.key}
                        title={`${title} — ${clip.name}`}
                        label={
                          clip.type === "Trailer" ? "Play trailer" : "Play"
                        }
                        variant="ghost"
                        className="!min-h-10 !border-cream/25 !bg-black/55 !px-4 !text-cream backdrop-blur-md hover:!border-amber/45 hover:!text-amber"
                      />
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-1 text-sm font-medium text-cream/80">
                    {clip.name}
                  </p>
                  <p className="text-[11px] tracking-wide text-cream/40 uppercase">
                    {clip.type}
                  </p>
                </li>
              ))}
            </ul>
          </HScrollRail>
          {hiddenCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowAllClips((v) => !v)}
              className="text-sm font-medium text-cream/55 transition-colors hover:text-amber"
            >
              {showAllClips
                ? "Show fewer videos"
                : `More videos (${hiddenCount})`}
            </button>
          ) : null}
        </div>
      ) : null}

      {stills.length > 0 ? (
        <div className="space-y-3">
          <p className="text-[10px] font-semibold tracking-[0.18em] text-cream/40 uppercase">
            Stills
          </p>
          <HScrollRail label="Stills" itemCount={stills.length}>
            <ul className="flex gap-3 pb-1 sm:gap-3">
              {stills.map((still) => {
                const src = stillUrl(still.file_path, "w780");
                if (!src) return null;
                return (
                  <li
                    key={still.file_path}
                    className="w-[12.5rem] shrink-0 sm:w-52"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox(stillUrl(still.file_path, "w1280"))
                      }
                      className="group relative block aspect-video w-full overflow-hidden rounded-xl bg-stage ring-1 ring-cream/10 transition-[ring-color,transform] duration-500 hover:-translate-y-0.5 hover:ring-amber/35"
                    >
                      <Image
                        src={src}
                        alt=""
                        fill
                        sizes="208px"
                        className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </HScrollRail>
        </div>
      ) : null}

      {lightbox ? (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Still preview"
          onClick={() => setLightbox(null)}
        >
          <div className="relative aspect-video w-full max-w-5xl overflow-hidden rounded-2xl ring-1 ring-cream/15">
            <Image
              src={lightbox}
              alt=""
              fill
              sizes="90vw"
              className="object-contain bg-black"
              priority
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
