import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LinkPendingOverlay } from "@/components/link-pending-overlay";
import { mediaHref, type MediaListType } from "@/lib/lists";
import { posterUrl } from "@/lib/tmdb";

export type ShelfItem = {
  id: string;
  movieId: number;
  title: string;
  posterPath: string | null;
  mediaType: MediaListType;
};

type ProfileShelfStripProps = {
  title: string;
  href: string;
  count: number;
  emptyLabel: string;
  items: ShelfItem[];
};

/**
 * Horizontal poster strip for profile — matches MovieRow poster bases.
 */
export function ProfileShelfStrip({
  title,
  href,
  count,
  emptyLabel,
  items,
}: ProfileShelfStripProps) {
  return (
    <section className="min-w-0">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl tracking-tight text-cream sm:text-3xl">
            {title}
          </h2>
          <p className="mt-1 text-sm text-cream/45">
            {count > 0
              ? `${count} title${count === 1 ? "" : "s"}`
              : emptyLabel}
          </p>
        </div>
        <Link
          href={href}
          className="group inline-flex items-center gap-1 text-sm text-cream/50 transition-colors hover:text-amber"
        >
          See all
          <ArrowUpRight
            className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden
          />
        </Link>
      </div>

      {items.length > 0 ? (
        <ul className="movie-row-scroller mt-5 flex gap-3 overflow-x-auto pb-2 sm:gap-3.5 lg:gap-4">
          {items.map((item, i) => {
            const poster = posterUrl(item.posterPath, "w342");
            return (
              <li
                key={item.id}
                className="min-w-0 shrink-0 grow-0 basis-[9.75rem] sm:basis-48 md:basis-56"
              >
                <Link
                  href={mediaHref(item.mediaType, item.movieId)}
                  className="group/card relative block aspect-2/3 overflow-hidden rounded-xl bg-stage ring-1 ring-cream/10 transition-[transform,ring-color] duration-500 hover:-translate-y-1 hover:ring-amber/35"
                >
                  {poster ? (
                    <Image
                      src={poster}
                      alt={item.title}
                      fill
                      sizes="(max-width: 640px) 156px, (max-width: 768px) 192px, 224px"
                      priority={i < 4}
                      className="object-cover transition-transform duration-700 group-hover/card:scale-[1.04]"
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center p-2 text-center text-[11px] text-cream/45">
                      {item.title}
                    </span>
                  )}
                  <LinkPendingOverlay />
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 to-transparent px-2 pt-8 pb-2 opacity-0 transition-opacity duration-300 group-hover/card:opacity-100">
                    <span className="line-clamp-2 text-[11px] font-medium leading-snug text-cream">
                      {item.title}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Link
          href="/search"
          className="mt-5 flex min-h-36 items-center justify-center rounded-[1.35rem] border border-dashed border-cream/12 bg-cream/[0.02] px-6 text-center text-sm text-cream/40 transition-colors hover:border-cream/25 hover:text-cream/70"
        >
          {emptyLabel} — browse to add some
        </Link>
      )}
    </section>
  );
}
