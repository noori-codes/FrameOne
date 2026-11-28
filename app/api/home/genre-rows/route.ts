import { NextResponse } from "next/server";
import {
  GENRE_FETCH_CONCURRENCY,
  GENRE_HOME_ROW_SIZE,
  HOME_GENRE_WAVES,
  getHomeGenreWave,
} from "@/lib/home-genres";
import { getMoviesByGenre, mapPool } from "@/lib/tmdb";

/**
 * GET /api/home/genre-rows?wave=0
 * Deferred home genre carousels — one wave (4 rows) at a time.
 * Empty / failed waves are never CDN-cached (avoids 30m poison).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const waveRaw = Number(searchParams.get("wave") ?? "0");
  const waveIndex =
    Number.isFinite(waveRaw) && waveRaw >= 0
      ? Math.min(HOME_GENRE_WAVES.length - 1, Math.floor(waveRaw))
      : 0;

  const genres = getHomeGenreWave(waveIndex);
  if (!genres) {
    return NextResponse.json({ error: "Unknown wave" }, { status: 404 });
  }

  try {
    const rows = await mapPool(
      [...genres],
      GENRE_FETCH_CONCURRENCY,
      async (genre) => {
        try {
          const page = await getMoviesByGenre(genre.id, 1);
          return {
            id: genre.id,
            slug: genre.slug,
            title: genre.title,
            movies: page.results.slice(0, GENRE_HOME_ROW_SIZE),
          };
        } catch (err) {
          console.warn(`Home genre row ${genre.id} failed:`, err);
          return {
            id: genre.id,
            slug: genre.slug,
            title: genre.title,
            movies: [] as Awaited<
              ReturnType<typeof getMoviesByGenre>
            >["results"],
          };
        }
      },
    );

    const filled = rows.filter((row) => row.movies.length > 0).length;
    if (filled === 0) {
      return NextResponse.json(
        { error: "Genre rows unavailable" },
        {
          status: 503,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }

    // Only CDN-cache when most rows actually have posters.
    const cacheable = filled >= Math.ceil(rows.length / 2);

    return NextResponse.json(
      {
        wave: waveIndex,
        totalWaves: HOME_GENRE_WAVES.length,
        rows,
      },
      {
        headers: {
          "Cache-Control": cacheable
            ? "public, s-maxage=1800, stale-while-revalidate=3600"
            : "private, no-store",
        },
      },
    );
  } catch (error) {
    console.error("Failed to load home genre rows:", error);
    return NextResponse.json(
      { error: "Failed to load genre rows" },
      {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
