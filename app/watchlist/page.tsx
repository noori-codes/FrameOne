import { Clapperboard } from "lucide-react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { EmptyShelfState } from "@/components/empty-shelf-state";
import { FeaturedShelfBanner } from "@/components/featured-shelf-banner";
import {
  ListPageLayout,
  ShelfPosterGrid,
} from "@/components/list-page-layout";
import { ListPageNav } from "@/components/list-page-nav";
import { WatchlistCard } from "@/components/watchlist-card";
import {
  parseWatchlistSort,
  WatchlistSortNav,
} from "@/components/watchlist-sort-nav";
import { LIST_WATCHLIST, mediaHref } from "@/lib/lists";
import { prisma } from "@/lib/prisma";
import { posterUrl } from "@/lib/tmdb";

type WatchlistPageProps = {
  searchParams: Promise<{ sort?: string }>;
};

export default async function WatchlistPage({
  searchParams,
}: WatchlistPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const { sort: sortRaw } = await searchParams;
  const sort = parseWatchlistSort(sortRaw);

  const items = await prisma.favorite.findMany({
    where: { userId: session.user.id, listType: LIST_WATCHLIST },
    orderBy: sort === "title" ? { title: "asc" } : { createdAt: "desc" },
  });

  const mosaic = items
    .filter((item) => item.posterPath)
    .slice(0, 5)
    .map((item) => posterUrl(item.posterPath, "w500"))
    .filter((src): src is string => Boolean(src));

  // Featured is always the most recently added, regardless of A–Z sort.
  const featured =
    sort === "recent"
      ? (items[0] ?? null)
      : ([...items].sort(
          (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
        )[0] ?? null);

  const featuredPoster = featured
    ? posterUrl(featured.posterPath, "w780")
    : null;
  const featuredHref = featured
    ? mediaHref(
        featured.mediaType === "tv" ? "tv" : "movie",
        featured.movieId,
      )
    : null;

  const filmCount = items.filter((item) => item.mediaType !== "tv").length;
  const seriesCount = items.length - filmCount;

  return (
    <ListPageLayout
      eyebrow="Your queue"
      title="Watchlist"
      mosaicSources={mosaic}
      description={
        items.length === 0
          ? "Titles you want to watch later — separate from favorites."
          : undefined
      }
      meta={
        items.length > 0 ? (
          <dl className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-cream/55">
            <div className="flex items-baseline gap-1.5">
              <dt className="sr-only">Queued</dt>
              <dd>
                <span className="font-medium text-cream/85">{items.length}</span>{" "}
                queued
              </dd>
            </div>
            {filmCount > 0 ? (
              <div>
                <dt className="sr-only">Films</dt>
                <dd>
                  {filmCount} film{filmCount === 1 ? "" : "s"}
                </dd>
              </div>
            ) : null}
            {seriesCount > 0 ? (
              <div>
                <dt className="sr-only">Series</dt>
                <dd>{seriesCount} series</dd>
              </div>
            ) : null}
          </dl>
        ) : undefined
      }
      actions={
        <>
          <ListPageNav active="watchlist" />
          {items.length > 0 ? <WatchlistSortNav active={sort} /> : null}
        </>
      }
    >
      {items.length === 0 ? (
        <EmptyShelfState
          icon={<Clapperboard className="size-6" aria-hidden />}
          title="Queue is empty"
          description="Save titles for later from any movie or series page — they’ll line up here."
          actions={[
            { href: "/search", label: "Browse titles", primary: true },
            { href: "/genres", label: "Browse genres" },
          ]}
        />
      ) : (
        <>
          {featured && featuredHref ? (
            <FeaturedShelfBanner
              href={featuredHref}
              title={featured.title}
              eyebrow="Up next"
              posterUrl={featuredPoster}
              ctaLabel="Watch"
              meta={
                <p className="text-sm text-cream/55">
                  {featured.mediaType === "tv" ? "Series" : "Film"} · most
                  recently added
                </p>
              }
            />
          ) : null}

          <ShelfPosterGrid>
            {items.map((item, i) => (
              <WatchlistCard
                key={item.id}
                priority={i < 8}
                queueIndex={sort === "recent" ? i + 1 : undefined}
                item={{
                  id: item.id,
                  movieId: item.movieId,
                  title: item.title,
                  posterPath: item.posterPath,
                  mediaType: item.mediaType === "tv" ? "tv" : "movie",
                }}
              />
            ))}
          </ShelfPosterGrid>
        </>
      )}
    </ListPageLayout>
  );
}
