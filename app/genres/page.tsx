import Image from "next/image";
import Link from "next/link";
import {
  SecondaryBody,
  SecondaryPageShell,
} from "@/components/secondary-page-shell";
import { SecondaryHero } from "@/components/secondary-hero";
import { GENRE_MOSAIC_GRID } from "@/lib/layout";
import {
  emptyMoviesPage,
  getMovieGenres,
  getMoviesByGenre,
  mapPool,
  posterUrl,
} from "@/lib/tmdb";

/**
 * /genres — inset catalog hero + mosaic of categories.
 */
export default async function GenresPage() {
  const genres = await getMovieGenres();

  const pages = await mapPool(genres, 6, async (genre) => ({
    genre,
    page: await getMoviesByGenre(genre.id, 1, "popular").catch((err) => {
      console.warn(`Genre cover ${genre.id} failed:`, err);
      return emptyMoviesPage(1);
    }),
  }));

  // Popular titles span multiple genres (e.g. Spider-Man) — keep covers unique.
  const usedMovieIds = new Set<number>();
  const usedPosters = new Set<string>();

  const cards = pages.map(({ genre, page }) => {
    const lead =
      page.results.find(
        (movie) =>
          movie.poster_path &&
          !usedMovieIds.has(movie.id) &&
          !usedPosters.has(movie.poster_path),
      ) ??
      page.results.find(
        (movie) => movie.poster_path && !usedMovieIds.has(movie.id),
      ) ??
      page.results.find((movie) => movie.poster_path) ??
      page.results[0];

    if (lead?.id) usedMovieIds.add(lead.id);
    if (lead?.poster_path) usedPosters.add(lead.poster_path);

    return {
      genre,
      poster: posterUrl(lead?.poster_path ?? null, "w500"),
    };
  });

  return (
    <SecondaryPageShell>
      <SecondaryHero
        eyebrow="Catalog"
        title="Genres"
        description={`${cards.length} categories from TMDB — open one for an endless grid you can sort by popular, top rated, or newest.`}
      />

      <SecondaryBody className="pt-6 sm:pt-8">
        <ul className={GENRE_MOSAIC_GRID}>
          {cards.map(({ genre, poster }, index) => (
            <li key={genre.id}>
              <Link
                href={`/genres/${genre.id}`}
                className="group relative block aspect-3/4 overflow-hidden rounded-xl bg-stage ring-1 ring-cream/10 transition-[transform,ring-color] duration-500 hover:-translate-y-1 hover:ring-amber/35"
              >
                {poster ? (
                  <Image
                    src={poster}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, (max-width: 1280px) 20vw, 16vw"
                    priority={index < 8}
                    className="object-cover opacity-55 transition-[transform,opacity] duration-700 group-hover:scale-[1.04] group-hover:opacity-70"
                  />
                ) : null}
                <div
                  aria-hidden
                  className="absolute inset-0 bg-linear-to-t from-background via-background/50 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4">
                  <span
                    aria-hidden
                    className="mb-2 block h-0.5 w-6 origin-left rounded-full bg-amber/70 transition-transform duration-500 group-hover:w-10"
                  />
                  <h2 className="font-display text-2xl leading-none tracking-tight text-cream transition-colors duration-500 group-hover:text-amber sm:text-[1.75rem]">
                    {genre.name}
                  </h2>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </SecondaryBody>
    </SecondaryPageShell>
  );
}
