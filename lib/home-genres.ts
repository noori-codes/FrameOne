/** Curated genre waves for the home page (loaded progressively). */
export const HOME_GENRE_WAVES = [
  [
    { id: 28, slug: "action", title: "Action" },
    { id: 35, slug: "comedy", title: "Comedy" },
    { id: 27, slug: "horror", title: "Horror" },
    { id: 878, slug: "scifi", title: "Sci-Fi" },
  ],
  [
    { id: 18, slug: "drama", title: "Drama" },
    { id: 53, slug: "thriller", title: "Thriller" },
    { id: 16, slug: "animation", title: "Animation" },
    { id: 10749, slug: "romance", title: "Romance" },
  ],
  [
    { id: 80, slug: "crime", title: "Crime" },
    { id: 14, slug: "fantasy", title: "Fantasy" },
    { id: 9648, slug: "mystery", title: "Mystery" },
    { id: 12, slug: "adventure", title: "Adventure" },
  ],
  [
    { id: 10751, slug: "family", title: "Family" },
    { id: 36, slug: "history", title: "History" },
    { id: 10402, slug: "music", title: "Music" },
    { id: 10752, slug: "war", title: "War" },
  ],
] as const;

/** Flat list kept for any callers that need every home genre. */
export const HOME_GENRE_ROWS = HOME_GENRE_WAVES.flat();

export const GENRE_FETCH_CONCURRENCY = 4;
export const GENRE_HOME_ROW_SIZE = 12;

export function getHomeGenreWave(index: number) {
  if (index < 0 || index >= HOME_GENRE_WAVES.length) return null;
  return HOME_GENRE_WAVES[index]!;
}
