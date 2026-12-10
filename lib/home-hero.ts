import type { HeroSlide } from "@/components/hero-carousel";
import { shuffleHeroPicks, todayKey } from "@/lib/daily-hero";
import {
  getHomeTmdbBundle,
  homeTmdbBundleHasContent,
} from "@/lib/home-tmdb-bundle";
import { getRedisClient } from "@/lib/redis";
import { tmdbImageUrl } from "@/lib/tmdb-image-loader";
import { backdropUrl, posterUrl, type TmdbMovie } from "@/lib/tmdb";

const HERO_GROUP_SIZE = 3;
const HERO_CACHE_TTL_SECONDS = 24 * 60 * 60;
const REDIS_TIMEOUT_MS = 200;
const REDIS_COOLDOWN_MS = 60_000;

export type HomeHeroPayload = {
  slides: HeroSlide[];
  preload780: string | null;
  preload1280: string | null;
};

const EMPTY_HERO: HomeHeroPayload = {
  slides: [],
  preload780: null,
  preload1280: null,
};

let redisDisabledUntil = 0;

async function withRedisTimeout<T>(promise: Promise<T>): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error(`Hero Redis timed out after ${REDIS_TIMEOUT_MS}ms`)),
          REDIS_TIMEOUT_MS,
        );
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function noteRedisFailure(error: unknown) {
  redisDisabledUntil = Date.now() + REDIS_COOLDOWN_MS;
  console.warn("Home hero Redis unavailable; using TMDB cache fallback:", error);
}

function buildSlidesFromPools(
  latestMovies: TmdbMovie[],
  topRated: TmdbMovie[],
  trending: TmdbMovie[],
  day: string,
): HeroSlide[] {
  const used = new Set<number>();
  const dayIndex = Math.floor(
    Date.parse(`${day}T00:00:00.000Z`) / (24 * 60 * 60 * 1000),
  );

  function pickGroup(movies: TmdbMovie[], categoryLabel: string) {
    const picks: { movie: TmdbMovie; categoryLabel: string }[] = [];
    const candidates = shuffleHeroPicks(
      movies.filter(
        (movie) =>
          !used.has(movie.id) &&
          movie.backdrop_path &&
          !movie.genre_ids?.includes(16),
      ),
      categoryLabel,
    );

    for (let offset = 0; offset < candidates.length; offset++) {
      const movie = candidates[(dayIndex + offset) % candidates.length];
      if (!movie || used.has(movie.id)) continue;
      used.add(movie.id);
      picks.push({ movie, categoryLabel });
      if (picks.length === HERO_GROUP_SIZE) break;
    }

    return picks;
  }

  const selected = [
    ...pickGroup(latestMovies, "Latest releases"),
    ...pickGroup(topRated, "Top rated"),
    ...pickGroup(trending, "Trending now"),
  ];
  const [featured, ...remaining] = selected;
  const picks = featured
    ? [featured, ...shuffleHeroPicks(remaining, day)]
    : [];

  return picks.map(({ movie, categoryLabel }) => ({
    id: movie.id,
    title: movie.title,
    categoryLabel,
    overview: movie.overview,
    tagline: null,
    backdropUrl: backdropUrl(movie.backdrop_path),
    posterUrl: posterUrl(movie.poster_path, "w500"),
    meta: movie.release_date?.slice(0, 4) ?? "",
    rating: movie.vote_average,
    trailerKey: null,
  }));
}

/**
 * Hero slides from the shared home TMDB bundle (no trailer fan-out).
 */
export async function getHomeHeroPayload(): Promise<HomeHeroPayload> {
  const day = todayKey();
  const cacheKey = `frameone:home-hero:v2:${day}`;
  let redis = null;

  if (Date.now() >= redisDisabledUntil) {
    try {
      redis = getRedisClient();
    } catch (err) {
      noteRedisFailure(err);
    }
  }

  if (redis) {
    try {
      const cached = await withRedisTimeout(
        redis.get<HomeHeroPayload>(cacheKey),
      );
      if (cached && Array.isArray(cached.slides) && cached.slides.length > 0) {
        return cached;
      }
    } catch (err) {
      noteRedisFailure(err);
      redis = null;
    }
  }

  try {
    const bundle = await getHomeTmdbBundle();
    if (!homeTmdbBundleHasContent(bundle)) return EMPTY_HERO;

    const slides = buildSlidesFromPools(
      bundle.latest,
      bundle.topRated.results,
      bundle.trending.results,
      day,
    );
    if (slides.length === 0) return EMPTY_HERO;

    const firstBackdrop = slides[0]?.backdropUrl;
    const payload = {
      slides,
      preload780: firstBackdrop ? tmdbImageUrl(firstBackdrop, 780) : null,
      preload1280: firstBackdrop ? tmdbImageUrl(firstBackdrop, 1280) : null,
    };

    if (redis) {
      try {
        await withRedisTimeout(
          redis.set(cacheKey, payload, { ex: HERO_CACHE_TTL_SECONDS }),
        );
      } catch (err) {
        noteRedisFailure(err);
      }
    }

    return payload;
  } catch (err) {
    console.warn("Home hero payload failed:", err);
    return EMPTY_HERO;
  }
}
