import { Check } from "lucide-react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { EmptyShelfState } from "@/components/empty-shelf-state";
import {
  ListPageLayout,
  ShelfPosterGrid,
} from "@/components/list-page-layout";
import { ListPageNav } from "@/components/list-page-nav";
import { WatchedCard } from "@/components/watched-card";
import {
  parseWatchedRange,
  WatchedRangeNav,
  watchedRangeStart,
} from "@/components/watched-range-nav";
import {
  parseWatchedSort,
  WatchedSortNav,
} from "@/components/watched-sort-nav";
import { LIST_WATCHED } from "@/lib/lists";
import { prisma } from "@/lib/prisma";
import { posterUrl } from "@/lib/tmdb";

type WatchedPageProps = {
  searchParams: Promise<{ sort?: string; range?: string }>;
};

function activityDate(watchedAt: Date | null, createdAt: Date) {
  return watchedAt ?? createdAt;
}

export default async function WatchedPage({ searchParams }: WatchedPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const { sort: sortRaw, range: rangeRaw } = await searchParams;
  const sort = parseWatchedSort(sortRaw);
  const range = parseWatchedRange(rangeRaw);
  const rangeStart = watchedRangeStart(range);

  const allItems = await prisma.favorite.findMany({
    where: { userId: session.user.id, listType: LIST_WATCHED },
    orderBy:
      sort === "title"
        ? { title: "asc" }
        : [{ watchedAt: "desc" }, { createdAt: "desc" }],
  });

  const items = rangeStart
    ? allItems.filter(
        (item) => activityDate(item.watchedAt, item.createdAt) >= rangeStart,
      )
    : allItems;

  const mosaic = items
    .filter((item) => item.posterPath)
    .slice(0, 5)
    .map((item) => posterUrl(item.posterPath, "w500"))
    .filter((src): src is string => Boolean(src));

  const filmCount = items.filter((item) => item.mediaType !== "tv").length;
  const seriesCount = items.length - filmCount;
  const rewatchTotal = items.reduce(
    (sum, item) => sum + (item.rewatchCount ?? 0),
    0,
  );
  const emptyBecauseFilter = allItems.length > 0 && items.length === 0;

  return (
    <ListPageLayout
      eyebrow="Diary"
      title="Watched"
      mosaicSources={mosaic}
      description={
        allItems.length === 0
          ? "Titles you’ve finished — your personal watch diary."
          : undefined
      }
      meta={
        allItems.length > 0 ? (
          <dl className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-cream/55">
            <div className="flex items-baseline gap-1.5">
              <dt className="sr-only">Logged</dt>
              <dd>
                <span className="font-medium text-cream/85">{items.length}</span>{" "}
                {range === "all"
                  ? "logged"
                  : range === "week"
                    ? "this week"
                    : "this month"}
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
            {rewatchTotal > 0 ? (
              <div>
                <dt className="sr-only">Rewatches</dt>
                <dd>
                  {rewatchTotal} rewatch{rewatchTotal === 1 ? "" : "es"}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : undefined
      }
      actions={
        <>
          <ListPageNav active="watched" />
          {allItems.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <WatchedRangeNav active={range} sort={sort} />
              <WatchedSortNav active={sort} range={range} />
            </div>
          ) : null}
        </>
      }
    >
      {allItems.length === 0 ? (
        <EmptyShelfState
          icon={<Check className="size-6" aria-hidden />}
          title="Nothing logged yet"
          description="Open a title and tap Mark watched. Finished queue items will land here too — then add a short diary note or log a rewatch."
          actions={[
            {
              href: "/search",
              label: "Find something to watch",
              primary: true,
            },
            { href: "/watchlist", label: "Open watchlist" },
          ]}
        />
      ) : emptyBecauseFilter ? (
        <EmptyShelfState
          align="start"
          icon={<Check className="size-5" aria-hidden />}
          title="Nothing in this range"
          description={`No titles logged ${range === "week" ? "in the last 7 days" : "this calendar month"}. Try All, or mark something watched today.`}
          actions={[{ href: "/watched", label: "Show all watched" }]}
        />
      ) : (
        <ShelfPosterGrid>
          {items.map((item, i) => (
            <WatchedCard
              key={item.id}
              priority={i < 8}
              item={{
                id: item.id,
                movieId: item.movieId,
                title: item.title,
                posterPath: item.posterPath,
                watchedAt: item.watchedAt,
                note: item.note,
                rewatchCount: item.rewatchCount,
                mediaType: item.mediaType === "tv" ? "tv" : "movie",
              }}
            />
          ))}
        </ShelfPosterGrid>
      )}
    </ListPageLayout>
  );
}
