import { Heart } from "lucide-react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { EmptyShelfState } from "@/components/empty-shelf-state";
import { FavoriteCard } from "@/components/favorite-card";
import {
  FavoritesSortNav,
  parseFavoritesSort,
} from "@/components/favorites-sort-nav";
import { FeaturedShelfBanner } from "@/components/featured-shelf-banner";
import {
  ListPageLayout,
  ShelfPosterGrid,
} from "@/components/list-page-layout";
import { ListPageNav } from "@/components/list-page-nav";
import { RatingStars } from "@/components/rating-stars";
import { LIST_FAVORITE, mediaHref } from "@/lib/lists";
import { prisma } from "@/lib/prisma";
import { posterUrl } from "@/lib/tmdb";

type FavoritesPageProps = {
  searchParams: Promise<{ sort?: string }>;
};

export default async function FavoritesPage({
  searchParams,
}: FavoritesPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const { sort: sortRaw } = await searchParams;
  const sort = parseFavoritesSort(sortRaw);

  const favorites = await prisma.favorite.findMany({
    where: { userId: session.user.id, listType: LIST_FAVORITE },
    orderBy:
      sort === "title"
        ? { title: "asc" }
        : sort === "rating"
          ? [{ rating: "desc" }, { createdAt: "desc" }]
          : { createdAt: "desc" },
  });

  const mosaic = favorites
    .filter((f) => f.posterPath)
    .slice(0, 5)
    .map((f) => posterUrl(f.posterPath, "w500"))
    .filter((src): src is string => Boolean(src));

  const featured =
    [...favorites]
      .filter((f) => f.rating != null)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0] ??
    favorites[0] ??
    null;

  const featuredPoster = featured
    ? posterUrl(featured.posterPath, "w780")
    : null;
  const featuredHref = featured
    ? mediaHref(
        featured.mediaType === "tv" ? "tv" : "movie",
        featured.movieId,
      )
    : null;

  const rated = favorites.filter((f) => f.rating != null);
  const avgRating =
    rated.length > 0
      ? rated.reduce((sum, f) => sum + (f.rating ?? 0), 0) / rated.length
      : null;
  const filmCount = favorites.filter((f) => f.mediaType !== "tv").length;
  const seriesCount = favorites.length - filmCount;
  const noteCount = favorites.filter((f) => f.note?.trim()).length;

  return (
    <ListPageLayout
      eyebrow="Your shelf"
      title="Favorites"
      mosaicSources={mosaic}
      description={
        favorites.length === 0
          ? "Titles you love — rate them and leave a short note."
          : undefined
      }
      meta={
        favorites.length > 0 ? (
          <dl className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-cream/55">
            <div className="flex items-baseline gap-1.5">
              <dt className="sr-only">Saved</dt>
              <dd>
                <span className="font-medium text-cream/85">
                  {favorites.length}
                </span>{" "}
                saved
              </dd>
            </div>
            {avgRating != null ? (
              <div className="flex items-baseline gap-1.5">
                <dt className="sr-only">Average rating</dt>
                <dd>
                  <span className="font-medium text-amber">
                    {avgRating.toFixed(1)}
                  </span>{" "}
                  avg
                </dd>
              </div>
            ) : null}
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
            {noteCount > 0 ? (
              <div>
                <dt className="sr-only">Notes</dt>
                <dd>
                  {noteCount} note{noteCount === 1 ? "" : "s"}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : undefined
      }
      actions={
        <>
          <ListPageNav active="favorites" />
          {favorites.length > 0 ? <FavoritesSortNav active={sort} /> : null}
        </>
      }
    >
      {favorites.length === 0 ? (
        <EmptyShelfState
          icon={<Heart className="size-6" aria-hidden />}
          title="Start your shelf"
          description="Heart a title anywhere in FrameOne. Come back here to rate it and write why it stuck."
          actions={[
            { href: "/search", label: "Find something to love", primary: true },
            { href: "/genres", label: "Browse genres" },
          ]}
        />
      ) : (
        <>
          {featured && featuredHref ? (
            <FeaturedShelfBanner
              href={featuredHref}
              title={featured.title}
              eyebrow={featured.rating != null ? "Top rated" : "Latest save"}
              posterUrl={featuredPoster}
              note={featured.note}
              meta={
                <RatingStars value={featured.rating} size="md" showValue />
              }
            />
          ) : null}

          <ShelfPosterGrid>
            {favorites.map((fav, i) => (
              <FavoriteCard
                key={fav.id}
                priority={i < 8}
                favorite={{
                  id: fav.id,
                  movieId: fav.movieId,
                  title: fav.title,
                  posterPath: fav.posterPath,
                  rating: fav.rating,
                  note: fav.note,
                  mediaType: fav.mediaType === "tv" ? "tv" : "movie",
                }}
              />
            ))}
          </ShelfPosterGrid>
        </>
      )}
    </ListPageLayout>
  );
}
