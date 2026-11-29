import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type FeaturedShelfBannerProps = {
  href: string;
  title: string;
  eyebrow: string;
  posterUrl?: string | null;
  meta?: ReactNode;
  note?: string | null;
  ctaLabel?: string;
  className?: string;
};

/**
 * Single featured pattern for Favorites / Watchlist — quiet chrome, poster moment.
 */
export function FeaturedShelfBanner({
  href,
  title,
  eyebrow,
  posterUrl,
  meta,
  note,
  ctaLabel = "Open",
  className,
}: FeaturedShelfBannerProps) {
  return (
    <Link
      href={href}
      className={cn(
        "group relative mb-10 flex min-h-[14rem] overflow-hidden rounded-[1.35rem] ring-1 ring-cream/10 sm:min-h-[16rem] sm:rounded-[1.5rem] lg:min-h-[18rem]",
        className,
      )}
    >
      {posterUrl ? (
        <Image
          src={posterUrl}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-50 transition-transform duration-700 group-hover:scale-[1.02]"
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-stage" />
      )}
      <div
        aria-hidden
        className="absolute inset-0 bg-linear-to-r from-background via-background/80 to-background/25"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-linear-to-t from-background/95 via-transparent to-transparent"
      />

      <div className="relative z-10 flex w-full flex-col justify-end gap-5 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-7 lg:p-8">
        <div className="flex min-w-0 items-end gap-4 sm:gap-5">
          {posterUrl ? (
            <div className="relative hidden aspect-2/3 w-24 shrink-0 overflow-hidden rounded-xl ring-1 ring-cream/15 shadow-[0_20px_40px_-20px_rgba(0,0,0,0.9)] sm:block sm:w-28 lg:w-32">
              <Image
                src={posterUrl}
                alt=""
                fill
                sizes="128px"
                className="object-cover"
              />
            </div>
          ) : null}
          <div className="min-w-0 max-w-2xl">
            <p className="text-[10px] font-semibold tracking-[0.2em] text-amber uppercase">
              {eyebrow}
            </p>
            <p className="mt-2 font-display text-3xl leading-none tracking-tight text-cream sm:text-4xl lg:text-5xl">
              {title}
            </p>
            {meta ? <div className="mt-3">{meta}</div> : null}
            {note ? (
              <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-cream/60">
                {note}
              </p>
            ) : null}
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-cream/15 bg-black/35 px-4 py-2 text-sm text-cream/80 backdrop-blur-md transition-[border-color,color] group-hover:border-amber/40 group-hover:text-amber">
          {ctaLabel}
          <ArrowUpRight className="size-3.5" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
