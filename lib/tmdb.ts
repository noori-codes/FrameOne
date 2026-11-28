import { createHash } from "node:crypto";
import https from "node:https";
import { getRedisClient } from "@/lib/redis";

/**
 * TMDB client (server-only for now).
 *
 * Why this lives in `lib/`: reusable data helpers, not React components.
 * Why we read the key here: `TMDB_API_KEY` stays on the server.
 * Never import this into a Client Component (`"use client"`) or the key can leak.
 */

/** Reuse TLS sockets across TMDB calls in one process (cold-path win). */
const tmdbAgent = new https.Agent({
  keepAlive: true,
  family: 4,
  maxSockets: 10,
  maxFreeSockets: 6,
  scheduling: "lifo",
});

/**
 * Force IPv4 for TMDB. Under many VPNs, Node’s default `fetch` races IPv6
 * CloudFront addresses and hangs until connect timeout while curl -4 works.
 */
function tmdbNetworkFetch(
  url: string,
  { signal }: { signal?: AbortSignal } = {},
): Promise<Response> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
      return;
    }

    const parsed = new URL(url);
    const req = https.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: "GET",
        agent: tmdbAgent,
        family: 4,
        headers: { Accept: "application/json" },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const headers = new Headers();
          for (const [key, value] of Object.entries(res.headers)) {
            if (value == null) continue;
            if (Array.isArray(value)) {
              for (const item of value) headers.append(key, item);
            } else {
              headers.set(key, value);
            }
          }
          resolve(
            new Response(Buffer.concat(chunks), {
              status: res.statusCode ?? 500,
              statusText: res.statusMessage,
              headers,
            }),
          );
        });
      },
    );

    const onAbort = () => {
      req.destroy();
      reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    req.on("error", (err) => {
      signal?.removeEventListener("abort", onAbort);
      reject(err);
    });
    req.on("close", () => signal?.removeEventListener("abort", onAbort));
    req.end();
  });
}

function getBaseUrl() {
  return process.env.TMDB_BASE_URL ?? "https://api.themoviedb.org/3";
}

function getImageBase() {
  return process.env.TMDB_IMAGE_BASE_URL ?? "https://image.tmdb.org/t/p";
}

export type TmdbMovie = {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  /** Present on list/discover/related results — quality floor for recs. */
  vote_count?: number;
  release_date: string;
  /** Present on list/discover results — used to pick a home-row genre. */
  genre_ids?: number[];
};

export type TmdbVideo = {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
};

export type TmdbCollectionRef = {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
};

export type TmdbKeyword = {
  id: number;
  name: string;
};

export type TmdbImageAsset = {
  file_path: string;
  width: number;
  height: number;
  aspect_ratio: number;
  vote_average?: number;
  vote_count?: number;
};

type TmdbReleaseDateEntry = {
  certification: string;
  descriptors?: string[];
  iso_639_1?: string;
  note?: string;
  release_date: string;
  type: number;
};

type TmdbReleaseDatesResult = {
  iso_3166_1: string;
  release_dates: TmdbReleaseDateEntry[];
};

/** Extra fields returned by GET /movie/{id} */
export type TmdbMovieDetails = TmdbMovie & {
  runtime: number | null;
  tagline: string | null;
  genres: { id: number; name: string }[];
  videos?: { results: TmdbVideo[] };
  images?: {
    backdrops?: TmdbImageAsset[];
    posters?: TmdbImageAsset[];
  };
  keywords?: { keywords?: TmdbKeyword[] };
  release_dates?: { results?: TmdbReleaseDatesResult[] };
  belongs_to_collection?: TmdbCollectionRef | null;
  original_title?: string;
  original_language?: string;
  status?: string;
  vote_count?: number;
  popularity?: number;
  budget?: number;
  revenue?: number;
  homepage?: string;
  imdb_id?: string | null;
  production_companies?: {
    id: number;
    name: string;
    origin_country: string;
  }[];
  production_countries?: { iso_3166_1: string; name: string }[];
  spoken_languages?: {
    english_name: string;
    iso_639_1: string;
    name: string;
  }[];
  credits?: {
    cast: TmdbCastMember[];
    crew: TmdbCrewMember[];
  };
  reviews?: {
    page?: number;
    results?: TmdbReview[];
    total_pages?: number;
    total_results?: number;
  };
};

export type TmdbReview = {
  id: string;
  author: string;
  content: string;
  created_at: string;
  url: string;
  author_details?: {
    name?: string;
    username?: string;
    avatar_path?: string | null;
    rating?: number | null;
  };
};

export type MovieAppend =
  | "credits"
  | "videos"
  | "images"
  | "keywords"
  | "release_dates"
  | "reviews";

export type TmdbCastMember = {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
};

export type TmdbCrewMember = {
  id: number;
  name: string;
  job: string;
  department: string;
};

export type TmdbGenre = {
  id: number;
  name: string;
};

type PaginatedMoviesResponse = {
  page: number;
  results: TmdbMovie[];
  total_pages: number;
  total_results: number;
};

/** Friendly shape for UI pagination (camelCase). */
export type PaginatedMovies = {
  results: TmdbMovie[];
  page: number;
  totalPages: number;
  totalResults: number;
};

function toPaginated(data: PaginatedMoviesResponse): PaginatedMovies {
  return {
    results: data.results,
    page: data.page,
    // TMDB can report huge total_pages; cap keeps UI sane
    totalPages: Math.min(data.total_pages, 500),
    totalResults: data.total_results,
  };
}

const EMPTY_PAGE: PaginatedMovies = {
  results: [],
  page: 1,
  totalPages: 0,
  totalResults: 0,
};

function getApiKey() {
  const key = process.env.TMDB_API_KEY;
  if (!key) {
    throw new Error(
      "Missing TMDB_API_KEY. Add it to .env.local and restart `npm run dev`.",
    );
  }
  return key;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isAbortLike(err: unknown) {
  if (!err || typeof err !== "object") return false;
  const name = "name" in err ? String((err as { name?: string }).name) : "";
  return name === "TimeoutError" || name === "AbortError";
}

function warnTmdb(label: string, err: unknown) {
  console.warn(label, err);
}

type CachedTmdbResponse = {
  status: number;
  statusText: string;
  body: string;
};

/** Redis envelope — Redis TTL is the stale window; freshUntil gates hot hits. */
type RedisCachedTmdb = CachedTmdbResponse & {
  freshUntil: number;
};

type MemoryCacheEntry = {
  value: CachedTmdbResponse;
  /** Fresh until this time — served without hitting network. */
  freshUntil: number;
  /** After fresh expires, still usable as fallback until this time. */
  staleUntil: number;
};

const REDIS_READ_TIMEOUT_MS = 200;
const REDIS_FAIL_THRESHOLD = 2;
const REDIS_COOLDOWN_MS = 60_000;
/** VPN / cold starts often need more than a few seconds. */
const TMDB_FETCH_TIMEOUT_MS = 10_000;
const MEMORY_CACHE_MAX = 250;
const STALE_FALLBACK_MS = 24 * 60 * 60 * 1000;
const STALE_FALLBACK_SEC = Math.ceil(STALE_FALLBACK_MS / 1000);

const memoryCache = new Map<string, MemoryCacheEntry>();

let redisFailStreak = 0;
let redisCircuitOpenUntil = 0;

function redisReadsAllowed() {
  return Date.now() >= redisCircuitOpenUntil;
}

function noteRedisSuccess() {
  redisFailStreak = 0;
}

function noteRedisFailure() {
  redisFailStreak += 1;
  if (redisFailStreak < REDIS_FAIL_THRESHOLD) return;
  redisCircuitOpenUntil = Date.now() + REDIS_COOLDOWN_MS;
  redisFailStreak = 0;
  console.warn(
    `TMDB Redis circuit open for ${REDIS_COOLDOWN_MS}ms (Upstash too slow)`,
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error(`Redis read timed out after ${timeoutMs}ms`)),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function getTmdbCacheKey(url: string) {
  const cacheUrl = new URL(url);
  cacheUrl.searchParams.delete("api_key");
  const hash = createHash("sha256").update(cacheUrl.toString()).digest("hex");
  // v2: Redis stores freshUntil + 24h stale TTL (v1 hard-expired with revalidate).
  return `frameone:tmdb:v2:${hash}`;
}

function responseFromCache(cached: CachedTmdbResponse) {
  return new Response(cached.body, {
    status: cached.status,
    statusText: cached.statusText,
    headers: { "Content-Type": "application/json" },
  });
}

/** Never persist empty list payloads — they poison Redis/memory after blips. */
function isEmptyListPayload(body: string) {
  try {
    const data = JSON.parse(body) as { results?: unknown };
    return Array.isArray(data.results) && data.results.length === 0;
  } catch {
    return false;
  }
}

function toCachedPayload(entry: RedisCachedTmdb | CachedTmdbResponse) {
  return {
    status: entry.status,
    statusText: entry.statusText,
    body: entry.body,
  } satisfies CachedTmdbResponse;
}

function memoryGet(cacheKey: string, { allowStale = false } = {}) {
  const entry = memoryCache.get(cacheKey);
  if (!entry) return null;
  const now = Date.now();
  if (entry.freshUntil > now) return entry.value;
  if (allowStale && entry.staleUntil > now) return entry.value;
  if (entry.staleUntil <= now) memoryCache.delete(cacheKey);
  return null;
}

function memorySet(
  cacheKey: string,
  value: CachedTmdbResponse,
  revalidate: number | false,
  freshUntilMs?: number,
) {
  const ttlSec = revalidate === false ? 86_400 : Math.max(1, revalidate);
  const freshUntil = freshUntilMs ?? Date.now() + ttlSec * 1000;
  if (memoryCache.size >= MEMORY_CACHE_MAX) {
    const oldest = memoryCache.keys().next().value;
    if (oldest) memoryCache.delete(oldest);
  }
  memoryCache.set(cacheKey, {
    value,
    freshUntil,
    staleUntil: Date.now() + Math.max(ttlSec * 1000, STALE_FALLBACK_MS),
  });
}

function writeThroughCaches(
  cacheKey: string,
  cached: CachedTmdbResponse,
  revalidate: number | false,
) {
  if (isEmptyListPayload(cached.body)) return;

  const ttlSec = revalidate === false ? 86_400 : Math.max(1, revalidate);
  const freshUntil = Date.now() + ttlSec * 1000;
  memorySet(cacheKey, cached, revalidate, freshUntil);

  const redis = getRedisClient();
  if (!redis || revalidate === 0) return;

  const envelope: RedisCachedTmdb = { ...cached, freshUntil };
  // Keep Redis for the full stale window so cold instances can fall back.
  const redisEx =
    revalidate === false ? undefined : Math.max(ttlSec, STALE_FALLBACK_SEC);

  void redis
    .set(cacheKey, envelope, redisEx == null ? {} : { ex: redisEx })
    .catch(() => {
      // Non-blocking; memory cache still serves the hot path.
    });
}

/**
 * TMDB fetch with memory cache, Redis (circuit-breaker), and short retries.
 * Fresh Redis hits skip the network; stale Redis is only used after TMDB fails.
 */
async function tmdbFetch(
  url: string,
  revalidate: number | false = 3600,
  { timeoutMs = TMDB_FETCH_TIMEOUT_MS }: { timeoutMs?: number } = {},
): Promise<Response> {
  const cacheKey = getTmdbCacheKey(url);

  if (revalidate !== 0) {
    const hot = memoryGet(cacheKey);
    if (hot) return responseFromCache(hot);
  }

  let redisStale: CachedTmdbResponse | null = null;
  const redis = getRedisClient();
  if (redis && revalidate !== 0 && redisReadsAllowed()) {
    try {
      const cached = await withTimeout(
        redis.get<RedisCachedTmdb | CachedTmdbResponse>(cacheKey),
        REDIS_READ_TIMEOUT_MS,
      );
      if (cached?.body) {
        noteRedisSuccess();
        const payload = toCachedPayload(cached);
        const freshUntil =
          "freshUntil" in cached && typeof cached.freshUntil === "number"
            ? cached.freshUntil
            : 0;
        if (freshUntil > Date.now()) {
          memorySet(cacheKey, payload, revalidate, freshUntil);
          return responseFromCache(payload);
        }
        // Past fresh window — hold for network-failure fallback only.
        redisStale = payload;
        memorySet(cacheKey, payload, revalidate, Date.now() - 1);
      } else {
        noteRedisSuccess();
      }
    } catch {
      noteRedisFailure();
    }
  }

  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      // Custom IPv4 transport (VPN-safe). App-level memory/Redis (+ home
      // unstable_cache) cover caching — Next fetch cache is skipped here.
      const res = await tmdbNetworkFetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
      });

      if ((res.status === 429 || res.status >= 500) && attempt < 1) {
        await sleep(300 * (attempt + 1));
        continue;
      }

      if (revalidate !== 0 && res.ok) {
        const body = await res.clone().text();
        if (!isEmptyListPayload(body)) {
          writeThroughCaches(
            cacheKey,
            {
              status: res.status,
              statusText: res.statusText,
              body,
            },
            revalidate,
          );
        }
      }

      return res;
    } catch (err) {
      lastError = err;
      // AbortSignal.timeout already waited the full budget; a second
      // attempt turns a 10s stall into a 20s blank page.
      if (isAbortLike(err)) break;
      if (attempt < 1) await sleep(250 * (attempt + 1));
    }
  }

  const staleMemory =
    revalidate !== 0 ? memoryGet(cacheKey, { allowStale: true }) : null;
  const stale = staleMemory ?? redisStale;
  if (stale) {
    console.warn("TMDB unreachable; serving stale cache for", cacheKey);
    return responseFromCache(stale);
  }

  throw lastError instanceof Error ? lastError : new Error("TMDB fetch failed");
}

/** Run async work with a concurrency cap (avoids blasting TMDB). */
export async function mapPool<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];

  const results = new Array<R>(items.length);
  let next = 0;

  async function run() {
    while (next < items.length) {
      const i = next;
      next += 1;
      results[i] = await worker(items[i]!, i);
    }
  }

  const n = Math.min(Math.max(1, concurrency), items.length);
  await Promise.all(Array.from({ length: n }, () => run()));
  return results;
}

/**
 * TMDB returns paths like `/abc.jpg`, not full URLs.
 * `size` examples: w185, w342, w500, original
 */
export function posterUrl(
  posterPath: string | null,
  size: "w185" | "w342" | "w500" | "w780" | "original" = "w342",
) {
  if (!posterPath) return null;
  return `${getImageBase()}/${size}${posterPath}`;
}

export function profileUrl(
  profilePath: string | null,
  size: "w185" | "w342" | "w500" | "h632" | "original" = "w185",
) {
  if (!profilePath) return null;
  return `${getImageBase()}/${size}${profilePath}`;
}

export function backdropUrl(
  backdropPath: string | null,
  size: "w780" | "w1280" | "original" = "w1280",
) {
  if (!backdropPath) return null;
  return `${getImageBase()}/${size}${backdropPath}`;
}

export function emptyMoviesPage(page = 1): PaginatedMovies {
  return { ...EMPTY_PAGE, page };
}

/** Popular movies from TMDB (page 1 by default). */
export async function getPopularMoviesPage(page = 1): Promise<PaginatedMovies> {
  const url = new URL(`${getBaseUrl()}/movie/popular`);
  url.searchParams.set("api_key", getApiKey());
  url.searchParams.set("page", String(page));

  const res = await tmdbFetch(url.toString(), 1800);

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  return toPaginated((await res.json()) as PaginatedMoviesResponse);
}

export async function getPopularMovies(page = 1): Promise<TmdbMovie[]> {
  return (await getPopularMoviesPage(page)).results;
}

/**
 * Movies trending today (or this week).
 * TMDB: GET /trending/movie/{day|week}
 */
export async function getTrendingMoviesPage(
  window: "day" | "week" = "day",
  page = 1,
): Promise<PaginatedMovies> {
  const url = new URL(`${getBaseUrl()}/trending/movie/${window}`);
  url.searchParams.set("api_key", getApiKey());
  url.searchParams.set("page", String(page));

  const res = await tmdbFetch(url.toString(), 1800);

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  return toPaginated((await res.json()) as PaginatedMoviesResponse);
}

export async function getTrendingMovies(
  window: "day" | "week" = "day",
  page = 1,
): Promise<TmdbMovie[]> {
  return (await getTrendingMoviesPage(window, page)).results;
}

/** Recently released movies, newest first. Throws on failure (callers settle). */
export async function getLatestMovies(page = 1): Promise<TmdbMovie[]> {
  const url = new URL(`${getBaseUrl()}/discover/movie`);
  url.searchParams.set("api_key", getApiKey());
  url.searchParams.set("page", String(page));
  url.searchParams.set("sort_by", "primary_release_date.desc");
  url.searchParams.set(
    "primary_release_date.lte",
    new Date().toISOString().slice(0, 10),
  );
  url.searchParams.set("vote_count.gte", "10");
  url.searchParams.set("include_adult", "false");

  const res = await tmdbFetch(url.toString(), 1800);

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  return toPaginated((await res.json()) as PaginatedMoviesResponse).results;
}

/**
 * Highest-rated movies (all time, TMDB ranking).
 * TMDB: GET /movie/top_rated
 */
export async function getTopRatedMoviesPage(
  page = 1,
): Promise<PaginatedMovies> {
  const url = new URL(`${getBaseUrl()}/movie/top_rated`);
  url.searchParams.set("api_key", getApiKey());
  url.searchParams.set("page", String(page));

  const res = await tmdbFetch(url.toString(), 1800);

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  return toPaginated((await res.json()) as PaginatedMoviesResponse);
}

export async function getTopRatedMovies(page = 1): Promise<TmdbMovie[]> {
  return (await getTopRatedMoviesPage(page)).results;
}

/**
 * Search movies by title text.
 * Returns results + page info so the UI can build Next/Previous links.
 * Empty query → empty page (no network call).
 */
export async function searchMovies(
  query: string,
  page = 1,
): Promise<PaginatedMovies> {
  const q = query.trim();
  if (!q) return EMPTY_PAGE;

  const url = new URL(`${getBaseUrl()}/search/movie`);
  url.searchParams.set("api_key", getApiKey());
  url.searchParams.set("query", q);
  url.searchParams.set("page", String(page));
  url.searchParams.set("include_adult", "false");

  const res = await tmdbFetch(url.toString(), 60);

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as PaginatedMoviesResponse;
  return toPaginated(data);
}

/** Movie or TV hit from multi-search, normalized to the poster card shape. */
export type SearchHit = TmdbMovie & { mediaType: MediaKind };

export type PaginatedSearch = {
  results: SearchHit[];
  page: number;
  totalPages: number;
  totalResults: number;
};

type TmdbMultiResult = {
  id: number;
  media_type: string;
  title?: string;
  name?: string;
  overview?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average?: number;
  release_date?: string;
  first_air_date?: string;
  genre_ids?: number[];
};

type PaginatedMultiResponse = {
  page: number;
  results: TmdbMultiResult[];
  total_pages: number;
  total_results: number;
};

const EMPTY_SEARCH: PaginatedSearch = {
  results: [],
  page: 1,
  totalPages: 0,
  totalResults: 0,
};

/**
 * Search movies + TV via TMDB multi-search (people/other media filtered out).
 */
export async function searchMulti(
  query: string,
  page = 1,
): Promise<PaginatedSearch> {
  const q = query.trim();
  if (!q) return EMPTY_SEARCH;

  const url = new URL(`${getBaseUrl()}/search/multi`);
  url.searchParams.set("api_key", getApiKey());
  url.searchParams.set("query", q);
  url.searchParams.set("page", String(page));
  url.searchParams.set("include_adult", "false");

  const res = await tmdbFetch(url.toString(), 60);

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as PaginatedMultiResponse;
  const results: SearchHit[] = [];

  for (const item of data.results) {
    if (item.media_type !== "movie" && item.media_type !== "tv") continue;
    const title =
      item.media_type === "tv"
        ? (item.name ?? item.title ?? "Untitled")
        : (item.title ?? item.name ?? "Untitled");
    results.push({
      id: item.id,
      title,
      overview: item.overview ?? "",
      poster_path: item.poster_path,
      backdrop_path: item.backdrop_path,
      vote_average: item.vote_average ?? 0,
      release_date:
        item.media_type === "tv"
          ? (item.first_air_date ?? "")
          : (item.release_date ?? ""),
      genre_ids: item.genre_ids,
      mediaType: item.media_type,
    });
  }

  return {
    results,
    page: data.page,
    totalPages: Math.min(data.total_pages, 500),
    totalResults: data.total_results,
  };
}

/** Single movie by id. Returns null when TMDB says 404. */
export async function getMovie(
  id: string | number,
  options: { appendToResponse?: MovieAppend[] } = {},
): Promise<TmdbMovieDetails | null> {
  const url = new URL(`${getBaseUrl()}/movie/${id}`);
  url.searchParams.set("api_key", getApiKey());
  const appendToResponse = options.appendToResponse ?? ["credits"];
  if (appendToResponse.length > 0) {
    url.searchParams.set("append_to_response", appendToResponse.join(","));
  }

  const res = await tmdbFetch(url.toString(), 3600);

  if (res.status === 404) return null;

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  return (await res.json()) as TmdbMovieDetails;
}

export function getMovieTrailerKeyFromVideos(
  videos: TmdbVideo[] | undefined,
): string | null {
  if (!videos) return null;
  const youtube = videos.filter((v) => v.site === "YouTube" && v.key);

  const pick =
    youtube.find((v) => v.type === "Trailer" && v.official) ??
    youtube.find((v) => v.type === "Trailer") ??
    youtube.find((v) => v.type === "Teaser") ??
    youtube[0];

  return pick?.key ?? null;
}

/** YouTube clips for a title page (trailer first, then teasers/featurettes). */
export function getMovieVideoClips(
  videos: TmdbVideo[] | undefined,
  limit = 8,
): TmdbVideo[] {
  if (!videos?.length) return [];
  // Drop TV spots / blooper dumps from the primary strip — they dominate TMDB.
  const skipTypes = new Set(["Teaser Trailer", "TV Spot", "Blooper"]);
  const youtube = videos.filter(
    (v) =>
      v.site === "YouTube" &&
      v.key &&
      !skipTypes.has(v.type) &&
      !/tv\s*spot/i.test(v.name),
  );
  const order = ["Trailer", "Teaser", "Clip", "Featurette", "Behind the Scenes"];
  const ranked = [...youtube].sort((a, b) => {
    const ai = order.indexOf(a.type);
    const bi = order.indexOf(b.type);
    const byType = (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    if (byType !== 0) return byType;
    // Prefer official cuts when TMDB marks them.
    return Number(Boolean(b.official)) - Number(Boolean(a.official));
  });
  const seen = new Set<string>();
  const out: TmdbVideo[] = [];
  for (const clip of ranked) {
    if (seen.has(clip.key)) continue;
    seen.add(clip.key);
    out.push(clip);
    if (out.length >= limit) break;
  }
  return out;
}

/** Theatrical / digital certification for a region (e.g. "PG-13"). */
export function getMovieCertification(
  movie: TmdbMovieDetails,
  region = process.env.TMDB_WATCH_REGION?.trim().toUpperCase() || "US",
): string | null {
  const results = movie.release_dates?.results;
  if (!results?.length) return null;

  const pickFrom = (iso: string) => {
    const entry = results.find((r) => r.iso_3166_1 === iso);
    if (!entry) return null;
    const withCert = entry.release_dates.filter((d) => d.certification?.trim());
    // Prefer theatrical (3) then digital (4) then any
    const preferred =
      withCert.find((d) => d.type === 3) ??
      withCert.find((d) => d.type === 4) ??
      withCert[0];
    return preferred?.certification.trim() || null;
  };

  return pickFrom(region) ?? pickFrom("US") ?? null;
}

export function getMovieKeywords(
  movie: TmdbMovieDetails,
  limit = 12,
): TmdbKeyword[] {
  return (movie.keywords?.keywords ?? []).slice(0, limit);
}

/** Backdrop stills for galleries (skips the hero backdrop when possible). */
export function getMovieStills(
  movie: TmdbMovieDetails,
  limit = 12,
): TmdbImageAsset[] {
  const backdrops = [...(movie.images?.backdrops ?? [])].sort(
    (a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0),
  );
  const hero = movie.backdrop_path;
  const filtered = hero
    ? backdrops.filter((img) => img.file_path !== hero)
    : backdrops;
  return (filtered.length > 0 ? filtered : backdrops).slice(0, limit);
}

export function stillUrl(
  filePath: string | null | undefined,
  size: "w780" | "w1280" | "original" = "w780",
) {
  if (!filePath) return null;
  return `${getImageBase()}/${size}${filePath}`;
}

/**
 * Movies in a TMDB collection (franchise parts), ordered as TMDB returns them.
 * TMDB: GET /collection/{id}
 */
export async function getMovieCollectionParts(
  collectionId: number,
): Promise<TmdbMovie[]> {
  const url = new URL(`${getBaseUrl()}/collection/${collectionId}`);
  url.searchParams.set("api_key", getApiKey());

  try {
    const res = await tmdbFetch(url.toString(), 86400);
    if (res.status === 404) return [];
    if (!res.ok) {
      throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
    }
    const data = (await res.json()) as {
      parts?: Array<
        TmdbMovie & { media_type?: string; release_date?: string }
      >;
    };
    return (data.parts ?? [])
      .filter((part) => part.id && part.title)
      .map((part) => ({
        id: part.id,
        title: part.title,
        overview: part.overview ?? "",
        poster_path: part.poster_path,
        backdrop_path: part.backdrop_path,
        vote_average: part.vote_average ?? 0,
        release_date: part.release_date ?? "",
        genre_ids: part.genre_ids,
      }));
  } catch (err) {
    warnTmdb(`Failed to load collection ${collectionId}:`, err);
    return [];
  }
}

/**
 * Best YouTube trailer key for a movie, or null if TMDB has none.
 * TMDB: GET /movie/{id}/videos
 * Prefers official Trailer → any Trailer → Teaser.
 */
export async function getMovieTrailerKey(
  id: string | number,
): Promise<string | null> {
  const url = new URL(`${getBaseUrl()}/movie/${id}/videos`);
  url.searchParams.set("api_key", getApiKey());

  try {
    const res = await tmdbFetch(url.toString(), 86400);

    if (res.status === 404) return null;

    if (!res.ok) {
      throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
    }

    const data = (await res.json()) as { results: TmdbVideo[] };
    return getMovieTrailerKeyFromVideos(data.results);
  } catch (err) {
    warnTmdb(`Failed to load trailer for movie ${id}:`, err);
    return null;
  }
}

export type TmdbWatchProvider = {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priority: number;
};

/** Normalized JustWatch offers for one region. */
export type WatchProviderOffer = {
  region: string;
  link: string | null;
  /** Free / free-with-ads services. */
  free: TmdbWatchProvider[];
  flatrate: TmdbWatchProvider[];
  rent: TmdbWatchProvider[];
  buy: TmdbWatchProvider[];
};

type TmdbWatchProvidersResponse = {
  id: number;
  results: Record<
    string,
    {
      link?: string;
      flatrate?: TmdbWatchProvider[];
      rent?: TmdbWatchProvider[];
      buy?: TmdbWatchProvider[];
      ads?: TmdbWatchProvider[];
      free?: TmdbWatchProvider[];
    }
  >;
};

function sortProviders(list: TmdbWatchProvider[] | undefined) {
  return [...(list ?? [])].sort(
    (a, b) => a.display_priority - b.display_priority,
  );
}

function getWatchRegion() {
  const raw = process.env.TMDB_WATCH_REGION?.trim().toUpperCase();
  return raw && /^[A-Z]{2}$/.test(raw) ? raw : "US";
}

/**
 * Streaming / rent / buy availability for a title in one region (JustWatch via TMDB).
 * TMDB: GET /movie/{id}/watch/providers · GET /tv/{id}/watch/providers
 */
export async function getWatchProviders(
  kind: MediaKind,
  id: string | number,
  region = getWatchRegion(),
): Promise<WatchProviderOffer | null> {
  const url = new URL(`${getBaseUrl()}/${kind}/${id}/watch/providers`);
  url.searchParams.set("api_key", getApiKey());

  try {
    const res = await tmdbFetch(url.toString(), 21600);
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
    }

    const data = (await res.json()) as TmdbWatchProvidersResponse;
    const entry =
      data.results[region] ??
      data.results.US ??
      Object.values(data.results)[0];

    if (!entry) return null;

    const resolvedRegion =
      data.results[region] != null
        ? region
        : data.results.US != null
          ? "US"
          : (Object.keys(data.results)[0] ?? region);

    const flatrate = sortProviders(entry.flatrate);
    const rent = sortProviders(entry.rent);
    const buy = sortProviders(entry.buy);
    const free = sortProviders([...(entry.free ?? []), ...(entry.ads ?? [])]);

    if (
      flatrate.length === 0 &&
      rent.length === 0 &&
      buy.length === 0 &&
      free.length === 0
    ) {
      return null;
    }

    return {
      region: resolvedRegion,
      link: entry.link ?? null,
      free,
      flatrate,
      rent,
      buy,
    };
  } catch (err) {
    warnTmdb(`Failed to load watch providers for ${kind} ${id}:`, err);
    return null;
  }
}

export function providerLogoUrl(logoPath: string | null) {
  if (!logoPath) return null;
  return `${getImageBase()}/w92${logoPath}`;
}

const RELATED_MIN_VOTES = 80;
const RELATED_MIN_SCORE = 5.8;

function qualityRelatedMovies(pool: TmdbMovie[], seedId: number): TmdbMovie[] {
  return pool.filter(
    (m) =>
      m.id !== seedId &&
      (m.vote_count ?? 0) >= RELATED_MIN_VOTES &&
      (m.vote_average ?? 0) >= RELATED_MIN_SCORE,
  );
}

/**
 * “More like this” for movie detail — prefer TMDB recommendations (editorial
 * quality), then similar. Soft-filter by vote count/score so noise drops out.
 * TMDB: GET /movie/{id}/recommendations · GET /movie/{id}/similar
 */
export async function getSimilarMovies(
  id: string | number,
  limit = 20,
): Promise<TmdbMovie[]> {
  const movieId = Number(id);

  async function fetchList(path: "recommendations" | "similar") {
    const url = new URL(`${getBaseUrl()}/movie/${id}/${path}`);
    url.searchParams.set("api_key", getApiKey());
    url.searchParams.set("page", "1");

    const res = await tmdbFetch(url.toString(), 3600);
    if (res.status === 404) return [] as TmdbMovie[];
    if (!res.ok) {
      throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
    }
    const data = (await res.json()) as PaginatedMoviesResponse;
    return data.results.filter((m) => m.id !== movieId);
  }

  try {
    const recommended = await fetchList("recommendations");
    const qualityRecs = qualityRelatedMovies(recommended, movieId);
    if (qualityRecs.length >= Math.min(6, limit)) {
      return qualityRecs.slice(0, limit);
    }
    if (recommended.length > 0) {
      return recommended.slice(0, limit);
    }

    const similar = await fetchList("similar");
    const qualitySimilar = qualityRelatedMovies(similar, movieId);
    return (qualitySimilar.length >= 4 ? qualitySimilar : similar).slice(
      0,
      limit,
    );
  } catch (err) {
    warnTmdb(`Failed to load similar movies for ${id}:`, err);
    return [];
  }
}

/**
 * Movies recommended from a title (taste / “because you liked”).
 * Prefers recommendations; falls back to similar when empty.
 * TMDB: GET /movie/{id}/recommendations · GET /movie/{id}/similar
 */
export async function getMovieRecommendations(
  id: string | number,
  limit = 20,
): Promise<TmdbMovie[]> {
  const movieId = Number(id);

  async function fetchList(path: "recommendations" | "similar") {
    const url = new URL(`${getBaseUrl()}/movie/${id}/${path}`);
    url.searchParams.set("api_key", getApiKey());
    url.searchParams.set("page", "1");

    const res = await tmdbFetch(url.toString(), 3600);
    if (res.status === 404) return [] as TmdbMovie[];
    if (!res.ok) {
      throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
    }
    const data = (await res.json()) as PaginatedMoviesResponse;
    return data.results.filter((m) => m.id !== movieId);
  }

  try {
    const recommended = await fetchList("recommendations");
    if (recommended.length > 0) return recommended.slice(0, limit);

    const similar = await fetchList("similar");
    return similar.slice(0, limit);
  } catch (err) {
    warnTmdb(`Failed to load recommendations for movie ${id}:`, err);
    return [];
  }
}

/**
 * Official movie genre list (Action, Comedy, …).
 * TMDB: GET /genre/movie/list
 */
export async function getMovieGenres(): Promise<TmdbGenre[]> {
  const url = new URL(`${getBaseUrl()}/genre/movie/list`);
  url.searchParams.set("api_key", getApiKey());

  try {
    const res = await tmdbFetch(url.toString(), 86400);

    if (!res.ok) {
      throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
    }

    const data = (await res.json()) as { genres: TmdbGenre[] };
    return data.genres;
  } catch (err) {
    warnTmdb("Failed to load movie genres:", err);
    return [];
  }
}

/** Sort modes for genre discover (home always uses popular). */
export type GenreSort = "popular" | "top" | "newest";

export const GENRE_SORTS: {
  id: GenreSort;
  label: string;
  tmdb: string;
}[] = [
  { id: "popular", label: "Popular", tmdb: "popularity.desc" },
  { id: "top", label: "Top rated", tmdb: "vote_average.desc" },
  { id: "newest", label: "Newest", tmdb: "primary_release_date.desc" },
];

export function parseGenreSort(raw: string | undefined | null): GenreSort {
  if (raw === "top" || raw === "newest" || raw === "popular") return raw;
  return "popular";
}

/**
 * Discover movies filtered by one genre id.
 * Returns results + page info for pagination UI.
 * TMDB: GET /discover/movie?with_genres=28
 */
export async function getMoviesByGenre(
  genreId: number,
  page = 1,
  sort: GenreSort = "popular",
): Promise<PaginatedMovies> {
  const sortConfig = GENRE_SORTS.find((s) => s.id === sort) ?? GENRE_SORTS[0]!;

  const url = new URL(`${getBaseUrl()}/discover/movie`);
  url.searchParams.set("api_key", getApiKey());
  url.searchParams.set("with_genres", String(genreId));
  url.searchParams.set("page", String(page));
  url.searchParams.set("sort_by", sortConfig.tmdb);
  url.searchParams.set("include_adult", "false");
  // Top-rated without a vote floor is noisy (one-vote 10.0s)
  if (sort === "top") {
    url.searchParams.set("vote_count.gte", "100");
  }

  const res = await tmdbFetch(url.toString(), 3600);

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as PaginatedMoviesResponse;
  return toPaginated(data);
}

/* -------------------------------------------------------------------------- */
/* TV / series (step 1 — detail + trending discovery)                         */
/* -------------------------------------------------------------------------- */

export type MediaKind = "movie" | "tv";

export type TmdbTvShow = {
  id: number;
  name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  /** Present on list/discover/related results — quality floor for recs. */
  vote_count?: number;
  first_air_date: string;
  genre_ids?: number[];
};

export type TvAppend =
  | "credits"
  | "videos"
  | "images"
  | "keywords"
  | "content_ratings"
  | "external_ids"
  | "reviews";

type TmdbContentRating = {
  iso_3166_1: string;
  rating: string;
};

export type TmdbTvSeasonSummary = {
  id: number;
  name: string;
  overview?: string;
  poster_path: string | null;
  season_number: number;
  episode_count: number;
  air_date?: string | null;
};

export type TmdbTvEpisode = {
  id: number;
  name: string;
  overview?: string;
  episode_number: number;
  season_number: number;
  air_date?: string | null;
  runtime?: number | null;
  still_path?: string | null;
};

export type TmdbTvSeasonDetails = {
  id: number;
  name: string;
  overview?: string;
  poster_path: string | null;
  season_number: number;
  air_date?: string | null;
  episodes: TmdbTvEpisode[];
};

export type TmdbTvDetails = TmdbTvShow & {
  tagline: string | null;
  genres: { id: number; name: string }[];
  videos?: { results: TmdbVideo[] };
  images?: {
    backdrops?: TmdbImageAsset[];
    posters?: TmdbImageAsset[];
  };
  /** TV keywords live under `results` (movies use `keywords`). */
  keywords?: { results?: TmdbKeyword[]; keywords?: TmdbKeyword[] };
  content_ratings?: { results?: TmdbContentRating[] };
  original_name?: string;
  original_language?: string;
  status?: string;
  vote_count?: number;
  popularity?: number;
  homepage?: string;
  number_of_seasons?: number;
  number_of_episodes?: number;
  episode_run_time?: number[];
  last_air_date?: string | null;
  in_production?: boolean;
  seasons?: TmdbTvSeasonSummary[];
  networks?: { id: number; name: string; logo_path: string | null }[];
  created_by?: { id: number; name: string; profile_path: string | null }[];
  production_companies?: {
    id: number;
    name: string;
    origin_country: string;
  }[];
  production_countries?: { iso_3166_1: string; name: string }[];
  spoken_languages?: {
    english_name: string;
    iso_639_1: string;
    name: string;
  }[];
  credits?: {
    cast: TmdbCastMember[];
    crew: TmdbCrewMember[];
  };
  external_ids?: { imdb_id?: string | null };
  reviews?: {
    page?: number;
    results?: TmdbReview[];
    total_pages?: number;
    total_results?: number;
  };
};

type PaginatedTvResponse = {
  page: number;
  results: TmdbTvShow[];
  total_pages: number;
  total_results: number;
};

export type PaginatedTv = {
  results: TmdbTvShow[];
  page: number;
  totalPages: number;
  totalResults: number;
};

function toPaginatedTv(data: PaginatedTvResponse): PaginatedTv {
  return {
    results: data.results,
    page: data.page,
    totalPages: Math.min(data.total_pages, 500),
    totalResults: data.total_results,
  };
}

const EMPTY_TV_PAGE: PaginatedTv = {
  results: [],
  page: 1,
  totalPages: 0,
  totalResults: 0,
};

/** Map a TV list item into the poster-row shape (uses `title` like movies). */
export function tvShowAsMovie(show: TmdbTvShow): TmdbMovie {
  return {
    id: show.id,
    title: show.name,
    overview: show.overview,
    poster_path: show.poster_path,
    backdrop_path: show.backdrop_path,
    vote_average: show.vote_average,
    release_date: show.first_air_date ?? "",
    genre_ids: show.genre_ids,
  };
}

export function mediaPath(kind: MediaKind, id: number) {
  return kind === "tv" ? `/tv/${id}` : `/movie/${id}`;
}

/**
 * TV shows trending today (or this week).
 * TMDB: GET /trending/tv/{day|week}
 */
/** Throws on failure — home bundle uses allSettled, not empty stand-ins. */
export async function getTrendingTvPage(
  window: "day" | "week" = "day",
  page = 1,
): Promise<PaginatedTv> {
  const url = new URL(`${getBaseUrl()}/trending/tv/${window}`);
  url.searchParams.set("api_key", getApiKey());
  url.searchParams.set("page", String(page));

  const res = await tmdbFetch(url.toString(), 1800);

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  return toPaginatedTv((await res.json()) as PaginatedTvResponse);
}

/** Single TV show by id. Returns null when TMDB says 404. */
export async function getTv(
  id: string | number,
  options: { appendToResponse?: TvAppend[] } = {},
): Promise<TmdbTvDetails | null> {
  const url = new URL(`${getBaseUrl()}/tv/${id}`);
  url.searchParams.set("api_key", getApiKey());
  const appendToResponse = options.appendToResponse ?? [
    "credits",
    "external_ids",
  ];
  if (appendToResponse.length > 0) {
    url.searchParams.set("append_to_response", appendToResponse.join(","));
  }

  const res = await tmdbFetch(url.toString(), 3600);

  if (res.status === 404) return null;

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  return (await res.json()) as TmdbTvDetails;
}

/**
 * Season detail with episodes.
 * TMDB: GET /tv/{id}/season/{season_number}
 */
export async function getTvSeason(
  showId: string | number,
  seasonNumber: number,
): Promise<TmdbTvSeasonDetails | null> {
  const url = new URL(
    `${getBaseUrl()}/tv/${showId}/season/${seasonNumber}`,
  );
  url.searchParams.set("api_key", getApiKey());

  const res = await tmdbFetch(url.toString(), 3600);

  if (res.status === 404) return null;

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  return (await res.json()) as TmdbTvSeasonDetails;
}

/** TV content rating for a region (e.g. "TV-MA"). */
export function getTvCertification(
  show: TmdbTvDetails,
  region = process.env.TMDB_WATCH_REGION?.trim().toUpperCase() || "US",
): string | null {
  const results = show.content_ratings?.results;
  if (!results?.length) return null;
  const pick = (iso: string) =>
    results.find((r) => r.iso_3166_1 === iso)?.rating?.trim() || null;
  return pick(region) ?? pick("US") ?? null;
}

export function getTvKeywords(
  show: TmdbTvDetails,
  limit = 12,
): TmdbKeyword[] {
  const list = show.keywords?.results ?? show.keywords?.keywords ?? [];
  return list.slice(0, limit);
}

/** Backdrop stills for TV galleries (skips the hero backdrop when possible). */
export function getTvStills(
  show: TmdbTvDetails,
  limit = 12,
): TmdbImageAsset[] {
  const backdrops = [...(show.images?.backdrops ?? [])].sort(
    (a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0),
  );
  const hero = show.backdrop_path;
  const filtered = hero
    ? backdrops.filter((img) => img.file_path !== hero)
    : backdrops;
  return (filtered.length > 0 ? filtered : backdrops).slice(0, limit);
}

/**
 * Best YouTube trailer key for a TV show, or null if TMDB has none.
 * TMDB: GET /tv/{id}/videos
 */
export async function getTvTrailerKey(
  id: string | number,
): Promise<string | null> {
  const url = new URL(`${getBaseUrl()}/tv/${id}/videos`);
  url.searchParams.set("api_key", getApiKey());

  try {
    const res = await tmdbFetch(url.toString(), 86400);

    if (res.status === 404) return null;

    if (!res.ok) {
      throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
    }

    const data = (await res.json()) as { results: TmdbVideo[] };
    return getMovieTrailerKeyFromVideos(data.results);
  } catch (err) {
    warnTmdb(`Failed to load trailer for TV ${id}:`, err);
    return null;
  }
}

function qualityRelatedTv(pool: TmdbTvShow[], seedId: number): TmdbTvShow[] {
  return pool.filter(
    (show) =>
      show.id !== seedId &&
      (show.vote_count ?? 0) >= RELATED_MIN_VOTES &&
      (show.vote_average ?? 0) >= RELATED_MIN_SCORE,
  );
}

/**
 * “More like this” for TV detail — prefer recommendations, then similar,
 * with a soft vote/score floor.
 * TMDB: GET /tv/{id}/recommendations · GET /tv/{id}/similar
 */
export async function getSimilarTv(
  id: string | number,
  limit = 20,
): Promise<TmdbTvShow[]> {
  const showId = Number(id);

  async function fetchList(path: "recommendations" | "similar") {
    const url = new URL(`${getBaseUrl()}/tv/${id}/${path}`);
    url.searchParams.set("api_key", getApiKey());
    url.searchParams.set("page", "1");

    const res = await tmdbFetch(url.toString(), 3600);
    if (res.status === 404) return [] as TmdbTvShow[];
    if (!res.ok) {
      throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
    }
    const data = (await res.json()) as PaginatedTvResponse;
    return data.results.filter((show) => show.id !== showId);
  }

  try {
    const recommended = await fetchList("recommendations");
    const qualityRecs = qualityRelatedTv(recommended, showId);
    if (qualityRecs.length >= Math.min(6, limit)) {
      return qualityRecs.slice(0, limit);
    }
    if (recommended.length > 0) {
      return recommended.slice(0, limit);
    }

    const similar = await fetchList("similar");
    const qualitySimilar = qualityRelatedTv(similar, showId);
    return (qualitySimilar.length >= 4 ? qualitySimilar : similar).slice(
      0,
      limit,
    );
  } catch (err) {
    warnTmdb(`Failed to load similar TV for ${id}:`, err);
    return [];
  }
}

/**
 * TV shows recommended from a title (taste / “because you liked”).
 * Prefers recommendations; falls back to similar when empty.
 * TMDB: GET /tv/{id}/recommendations · GET /tv/{id}/similar
 */
export async function getTvRecommendations(
  id: string | number,
  limit = 20,
): Promise<TmdbTvShow[]> {
  const showId = Number(id);

  async function fetchList(path: "recommendations" | "similar") {
    const url = new URL(`${getBaseUrl()}/tv/${id}/${path}`);
    url.searchParams.set("api_key", getApiKey());
    url.searchParams.set("page", "1");

    const res = await tmdbFetch(url.toString(), 3600);
    if (res.status === 404) return [] as TmdbTvShow[];
    if (!res.ok) {
      throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
    }
    const data = (await res.json()) as PaginatedTvResponse;
    return data.results.filter((show) => show.id !== showId);
  }

  try {
    const recommended = await fetchList("recommendations");
    if (recommended.length > 0) return recommended.slice(0, limit);

    const similar = await fetchList("similar");
    return similar.slice(0, limit);
  } catch (err) {
    warnTmdb(`Failed to load recommendations for TV ${id}:`, err);
    return [];
  }
}

/** Credit on a person (movie or TV) from combined_credits. */
export type TmdbPersonCredit = {
  id: number;
  media_type?: "movie" | "tv";
  title?: string;
  name?: string;
  character?: string;
  job?: string;
  department?: string;
  poster_path: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  popularity?: number;
  /** Cast billing order (lower = more prominent). */
  order?: number;
  /** TV only — how many episodes they appeared in. */
  episode_count?: number;
};

export type TmdbPersonDetails = {
  id: number;
  name: string;
  biography: string;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  profile_path: string | null;
  known_for_department: string;
  also_known_as: string[];
  gender: number;
  homepage: string | null;
  popularity: number;
  combined_credits?: {
    cast: TmdbPersonCredit[];
    crew: TmdbPersonCredit[];
  };
  external_ids?: {
    imdb_id: string | null;
    instagram_id: string | null;
    twitter_id: string | null;
    facebook_id: string | null;
    wikidata_id: string | null;
  };
};

/**
 * Person details + external ids (light — no filmography payload).
 * TMDB: GET /person/{id}?append_to_response=external_ids
 */
export async function getPerson(
  id: string | number,
): Promise<TmdbPersonDetails | null> {
  const url = new URL(`${getBaseUrl()}/person/${id}`);
  url.searchParams.set("api_key", getApiKey());
  url.searchParams.set("append_to_response", "external_ids");

  const res = await tmdbFetch(url.toString(), 3600);

  if (res.status === 404) return null;

  if (!res.ok) {
    throw new Error(`TMDB error: ${res.status} ${res.statusText}`);
  }

  return (await res.json()) as TmdbPersonDetails;
}

/**
 * Combined movie/TV credits for a person (heavy payload — longer timeout + day cache).
 * TMDB: GET /person/{id}/combined_credits
 */
export async function getPersonCombinedCredits(
  id: string | number,
): Promise<{ cast: TmdbPersonCredit[]; crew: TmdbPersonCredit[] } | null> {
  const url = new URL(`${getBaseUrl()}/person/${id}/combined_credits`);
  url.searchParams.set("api_key", getApiKey());

  try {
    const res = await tmdbFetch(url.toString(), 86_400, { timeoutMs: 12_000 });
    if (res.status === 404) return null;
    if (!res.ok) return null;
    return (await res.json()) as {
      cast: TmdbPersonCredit[];
      crew: TmdbPersonCredit[];
    };
  } catch {
    return null;
  }
}

/** Display title for a person credit (movie title or TV name). */
export function personCreditTitle(credit: TmdbPersonCredit) {
  return (credit.title || credit.name || "Untitled").trim();
}

function normalizeCreditMediaType(
  credit: TmdbPersonCredit,
): "movie" | "tv" | null {
  if (credit.media_type === "movie" || credit.media_type === "tv") {
    return credit.media_type;
  }
  if (credit.first_air_date || (credit.name && !credit.title)) return "tv";
  if (credit.release_date || credit.title) return "movie";
  return null;
}

function isJunkCastRole(character: string | undefined) {
  if (!character?.trim()) return true;
  const value = character.toLowerCase().trim();
  return (
    /^(self|himself|herself|narrator|host|guest|cameo|uncredited)\b/.test(
      value,
    ) ||
    value.includes("archive footage") ||
    value.includes("self -") ||
    value.includes("(self)")
  );
}

function crewJobsForDepartment(department: string): string[] | null {
  const dept = department.toLowerCase();
  if (dept.includes("direct")) return ["Director"];
  if (dept.includes("writ")) {
    return ["Writer", "Screenplay", "Story", "Characters", "Teleplay"];
  }
  if (dept.includes("product")) {
    return ["Producer", "Executive Producer", "Co-Producer"];
  }
  if (dept.includes("sound")) return ["Original Music Composer", "Music"];
  if (dept.includes("camera")) return ["Director of Photography"];
  if (dept.includes("edit")) return ["Editor"];
  return null;
}

function creditScore(credit: TmdbPersonCredit) {
  const popularity = credit.popularity ?? 0;
  const orderBoost =
    credit.order != null ? Math.max(0, 12 - credit.order) * 4 : 0;
  const episodeBoost =
    credit.episode_count != null
      ? Math.min(credit.episode_count, 40) * 0.35
      : 0;
  return popularity + orderBoost + episodeBoost;
}

/**
 * Best “known for” titles for a person — department-aware, junk-filtered.
 * Actors get real cast roles (not talk-show Self cameos). Directors/writers
 * get matching crew jobs instead of unrelated acting bits.
 */
export function getPersonKnownFor(
  credits: { cast?: TmdbPersonCredit[]; crew?: TmdbPersonCredit[] } | null,
  department = "Acting",
  limit = 18,
): TmdbPersonCredit[] {
  const jobs = crewJobsForDepartment(department);
  const useCrew = jobs != null;

  const raw = useCrew ? (credits?.crew ?? []) : (credits?.cast ?? []);
  const seen = new Set<string>();
  const unique: TmdbPersonCredit[] = [];

  for (const credit of raw) {
    const mediaType = normalizeCreditMediaType(credit);
    if (!mediaType) continue;
    if (!credit.poster_path) continue;

    if (useCrew) {
      if (!credit.job || !jobs!.includes(credit.job)) continue;
    } else {
      if (isJunkCastRole(credit.character)) continue;
      // One-off TV guest spots feel unrelated — keep recurring / substantial roles.
      if (
        mediaType === "tv" &&
        credit.episode_count != null &&
        credit.episode_count < 3
      ) {
        continue;
      }
    }

    const key = `${mediaType}:${credit.id}:${useCrew ? credit.job : "cast"}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({ ...credit, media_type: mediaType });
  }

  // Prefer one row per title (best-scoring role/job on that title).
  const bestByTitle = new Map<string, TmdbPersonCredit>();
  for (const credit of unique) {
    const titleKey = `${credit.media_type}:${credit.id}`;
    const prev = bestByTitle.get(titleKey);
    if (!prev || creditScore(credit) > creditScore(prev)) {
      bestByTitle.set(titleKey, credit);
    }
  }

  return [...bestByTitle.values()]
    .sort((a, b) => creditScore(b) - creditScore(a))
    .slice(0, limit);
}
