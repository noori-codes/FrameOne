import {
  backdropUrl,
  getMovie,
  getMovieCertification,
  getMovieTrailerKeyFromVideos,
  getSimilarMovies,
  getSimilarTv,
  getTv,
  getTvCertification,
  getTvSeason,
  posterUrl,
  profileUrl,
  type MediaKind,
  type TmdbMovie,
} from "@/lib/tmdb";

export type TitlePreviewCast = {
  id: number;
  name: string;
  character: string;
  profilePath: string | null;
  profileUrl: string | null;
};

export type TitlePreviewRelated = {
  id: number;
  title: string;
  posterPath: string | null;
  posterUrl: string | null;
  voteAverage: number;
  mediaType: MediaKind;
};

export type TitlePreviewEpisode = {
  episodeNumber: number;
  name: string;
  overview: string;
  stillPath: string | null;
  stillUrl: string | null;
  runtime: number | null;
};

export type TitlePreviewPayload = {
  id: number;
  mediaType: MediaKind;
  title: string;
  overview: string;
  year: string | null;
  runtimeLabel: string | null;
  certification: string | null;
  voteAverage: number;
  matchPercent: number | null;
  genres: string[];
  backdropUrl: string | null;
  posterUrl: string | null;
  posterPath: string | null;
  trailerKey: string | null;
  cast: TitlePreviewCast[];
  related: TitlePreviewRelated[];
  episodes: TitlePreviewEpisode[];
  seasonLabel: string | null;
};

function formatRuntime(runtime: number | null | undefined) {
  if (runtime == null || runtime <= 0) return null;
  const hours = Math.floor(runtime / 60);
  const minutes = runtime % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function mapRelated(
  items: TmdbMovie[],
  mediaType: MediaKind,
): TitlePreviewRelated[] {
  return items.slice(0, 10).map((item) => ({
    id: item.id,
    title: item.title,
    posterPath: item.poster_path,
    posterUrl: posterUrl(item.poster_path, "w342"),
    voteAverage: item.vote_average,
    mediaType,
  }));
}

export async function buildTitlePreview(
  kind: MediaKind,
  id: number,
): Promise<TitlePreviewPayload | null> {
  if (kind === "tv") {
    const show = await getTv(id, {
      appendToResponse: ["credits", "videos", "content_ratings"],
    });
    if (!show) return null;

    const seasons = (show.seasons ?? []).filter(
      (s) => s.season_number > 0 && s.episode_count > 0,
    );
    const firstSeason = seasons[0];
    const seasonDetail = firstSeason
      ? await getTvSeason(show.id, firstSeason.season_number).catch(() => null)
      : null;

    const episodes: TitlePreviewEpisode[] = (seasonDetail?.episodes ?? [])
      .slice(0, 8)
      .map((ep) => ({
        episodeNumber: ep.episode_number,
        name: ep.name,
        overview: ep.overview ?? "",
        stillPath: ep.still_path ?? null,
        stillUrl: ep.still_path
          ? backdropUrl(ep.still_path, "w780")
          : null,
        runtime: ep.runtime ?? null,
      }));

    const relatedShows = await getSimilarTv(show.id, 10);
    const related = mapRelated(
      relatedShows.map((s) => ({
        id: s.id,
        title: s.name,
        overview: s.overview,
        poster_path: s.poster_path,
        backdrop_path: s.backdrop_path,
        vote_average: s.vote_average,
        release_date: s.first_air_date ?? "",
        genre_ids: s.genre_ids,
      })),
      "tv",
    );

    const vote = show.vote_average ?? 0;
    return {
      id: show.id,
      mediaType: "tv",
      title: show.name,
      overview: show.overview ?? "",
      year: show.first_air_date?.slice(0, 4) || null,
      runtimeLabel: null,
      certification: getTvCertification(show),
      voteAverage: vote,
      matchPercent: vote > 0 ? Math.round(vote * 10) : null,
      genres: (show.genres ?? []).map((g) => g.name).slice(0, 4),
      backdropUrl: backdropUrl(show.backdrop_path),
      posterUrl: posterUrl(show.poster_path, "w500"),
      posterPath: show.poster_path,
      trailerKey: getMovieTrailerKeyFromVideos(show.videos?.results),
      cast: (show.credits?.cast ?? []).slice(0, 6).map((person) => ({
        id: person.id,
        name: person.name,
        character: person.character,
        profilePath: person.profile_path,
        profileUrl: profileUrl(person.profile_path, "w185"),
      })),
      related,
      episodes,
      seasonLabel: firstSeason
        ? `Season ${firstSeason.season_number}`
        : null,
    };
  }

  const movie = await getMovie(id, {
    appendToResponse: ["credits", "videos", "release_dates"],
  });
  if (!movie) return null;

  const relatedMovies = await getSimilarMovies(movie.id, 10);
  const vote = movie.vote_average ?? 0;

  return {
    id: movie.id,
    mediaType: "movie",
    title: movie.title,
    overview: movie.overview ?? "",
    year: movie.release_date?.slice(0, 4) || null,
    runtimeLabel: formatRuntime(movie.runtime),
    certification: getMovieCertification(movie),
    voteAverage: vote,
    matchPercent: vote > 0 ? Math.round(vote * 10) : null,
    genres: (movie.genres ?? []).map((g) => g.name).slice(0, 4),
    backdropUrl: backdropUrl(movie.backdrop_path),
    posterUrl: posterUrl(movie.poster_path, "w500"),
    posterPath: movie.poster_path,
    trailerKey: getMovieTrailerKeyFromVideos(movie.videos?.results),
    cast: (movie.credits?.cast ?? []).slice(0, 6).map((person) => ({
      id: person.id,
      name: person.name,
      character: person.character,
      profilePath: person.profile_path,
      profileUrl: profileUrl(person.profile_path, "w185"),
    })),
    related: mapRelated(relatedMovies, "movie"),
    episodes: [],
    seasonLabel: null,
  };
}
