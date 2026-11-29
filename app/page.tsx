import { Suspense } from "react";
import { DeferredGenreRows } from "@/components/deferred-genre-rows";
import { HeroCarousel } from "@/components/hero-carousel";
import { HomeEndlessFeed } from "@/components/home-endless-feed";
import { MovieRow } from "@/components/movie-row";
import { SiteFooter } from "@/components/site-footer";
import { TasteCoachmark } from "@/components/taste-coachmark";
import {
  EndlessFeedSkeleton,
  HomeHeroSkeleton,
  MovieRowSkeleton,
} from "@/components/skeletons";
import { getHomeDiscoveryPools } from "@/lib/home-discovery";
import { getHomeHeroPayload } from "@/lib/home-hero";
import { getHomePersonalization } from "@/lib/home-personalization";
import { getTasteRows } from "@/lib/taste-recommendations";
import { tvShowAsMovie, type TmdbMovie } from "@/lib/tmdb";

/**
 * Home is dynamic (auth/cookies for personalization). Shared TMDB data is
 * cached in getHomeTmdbBundle / tmdbFetch — not via page-level ISR.
 */

async function HomeHero() {
  const { slides, preload780, preload1280 } = await getHomeHeroPayload();

  return (
    <>
      {preload780 && preload1280 ? (
        <link
          rel="preload"
          as="image"
          imageSrcSet={`${preload780} 780w, ${preload1280} 1280w`}
          imageSizes="(max-width: 768px) 100vw, 92vw"
          fetchPriority="high"
        />
      ) : null}
      <HeroCarousel slides={slides} />
    </>
  );
}

/**
 * Personalized “because you…” rows — own Suspense so discovery isn’t blocked
 * on TMDB recommendation fan-out.
 */
async function TasteRows() {
  const [rows, personal] = await Promise.all([
    getTasteRows(),
    getHomePersonalization(),
  ]);

  const showCoach = Boolean(personal.userId) && rows.length === 0;

  if (!showCoach && rows.length === 0) return null;

  return (
    <>
      {showCoach ? <TasteCoachmark show /> : null}
      {rows.map((row) => (
        <MovieRow
          key={row.id}
          id={row.id}
          title={
            row.reason === "rated"
              ? `Because you rated ${row.seedTitle}`
              : `Because you watched ${row.seedTitle}`
          }
          subtitle={
            row.reason === "rated"
              ? "Based on your rating"
              : "Based on your diary"
          }
          movies={row.movies}
          mediaType={row.mediaType}
          showFavorite={Boolean(personal.userId)}
          favoriteIds={
            row.mediaType === "tv"
              ? personal.tvFavoriteIds
              : personal.movieFavoriteIds
          }
        />
      ))}
    </>
  );
}

/** Cached TMDB discovery + one personalization read for hearts / watched filter. */
async function DiscoveryRows() {
  const poolsPromise = getHomeDiscoveryPools();
  const personal = await getHomePersonalization();
  const pools = await poolsPromise;

  const usedMovies = new Set<number>(personal.watchedMovieIds);
  function takeMovies(pool: TmdbMovie[], limit = 18) {
    const out: TmdbMovie[] = [];
    for (const movie of pool) {
      if (usedMovies.has(movie.id)) continue;
      usedMovies.add(movie.id);
      out.push(movie);
      if (out.length >= limit) break;
    }
    return out;
  }

  const usedTv = new Set<number>(personal.watchedTvIds);
  function takeTv(pool: TmdbMovie[], limit = 18) {
    const out: TmdbMovie[] = [];
    for (const show of pool) {
      if (usedTv.has(show.id)) continue;
      usedTv.add(show.id);
      out.push(show);
      if (out.length >= limit) break;
    }
    return out;
  }

  function takeBackdrops(pool: TmdbMovie[], limit = 12) {
    const out: TmdbMovie[] = [];
    for (const movie of pool) {
      if (usedMovies.has(movie.id) || !movie.backdrop_path) continue;
      usedMovies.add(movie.id);
      out.push(movie);
      if (out.length >= limit) break;
    }
    return out;
  }

  function takeTvBackdrops(pool: TmdbMovie[], limit = 12) {
    const out: TmdbMovie[] = [];
    for (const show of pool) {
      if (usedTv.has(show.id) || !show.backdrop_path) continue;
      usedTv.add(show.id);
      out.push(show);
      if (out.length >= limit) break;
    }
    return out;
  }

  // Top 10 keeps true day-rank order (don’t skip watched titles).
  const topTenToday = pools.trending.results.slice(0, 10);
  for (const movie of topTenToday) usedMovies.add(movie.id);

  const spotlight = takeBackdrops(pools.trending.results, 10);
  const trendingMovies = takeMovies(pools.trending.results);
  const seriesSpotlight = takeTvBackdrops(
    pools.trendingTv.results.map(tvShowAsMovie),
    10,
  );
  const trendingSeries = takeTv(pools.trendingTv.results.map(tvShowAsMovie));
  const popularWide = takeBackdrops(pools.popular.results, 10);
  const popularFresh = takeMovies(pools.popular.results, 14);
  const criticsWide = takeBackdrops(pools.topRated.results, 10);
  const topRatedMovies = takeMovies(pools.topRated.results);

  const signedIn = Boolean(personal.userId);

  return (
    <>
      {topTenToday.length >= 5 ? (
        <MovieRow
          id="top-ten-today"
          title="Top 10 movies today"
          subtitle="What’s dominating TMDB right now"
          movies={topTenToday}
          href="/browse/trending"
          ranked
          showFavorite={signedIn}
          favoriteIds={personal.movieFavoriteIds}
        />
      ) : null}

      {spotlight.length >= 4 ? (
        <MovieRow
          id="spotlight"
          title="In the spotlight"
          subtitle="Wide picks from today’s movers"
          movies={spotlight}
          href="/browse/trending"
          variant="landscape"
        />
      ) : null}

      <MovieRow
        id="trending"
        title="Trending now"
        movies={trendingMovies}
        href="/browse/trending"
        showFavorite={signedIn}
        favoriteIds={personal.movieFavoriteIds}
      />

      {seriesSpotlight.length >= 4 ? (
        <MovieRow
          id="series-spotlight"
          title="Series to binge"
          subtitle="TV backdrops worth filling a night"
          movies={seriesSpotlight}
          mediaType="tv"
          href="/browse/trending"
          variant="landscape"
        />
      ) : null}

      <MovieRow
        id="trending-series"
        title="Trending series"
        subtitle="TV shows rising on TMDB today"
        movies={trendingSeries}
        mediaType="tv"
        showFavorite={signedIn}
        favoriteIds={personal.tvFavoriteIds}
      />

      {popularWide.length >= 4 ? (
        <MovieRow
          id="popular-wide"
          title="Actually worth the hype"
          subtitle="Popular titles, cinematic frames"
          movies={popularWide}
          href="/browse/popular"
          variant="landscape"
        />
      ) : null}

      {popularFresh.length >= 6 ? (
        <MovieRow
          id="popular"
          title="Worth a look"
          subtitle="Fresh popular picks you haven’t logged"
          movies={popularFresh}
          href="/browse/popular"
          showFavorite={signedIn}
          favoriteIds={personal.movieFavoriteIds}
        />
      ) : null}

      {criticsWide.length >= 4 ? (
        <MovieRow
          id="critics-wide"
          title="Critically acclaimed"
          subtitle="Top-rated stories in widescreen"
          movies={criticsWide}
          href="/browse/top-rated"
          variant="landscape"
        />
      ) : null}

      <MovieRow
        id="top-rated"
        title="Top rated"
        movies={topRatedMovies}
        href="/browse/top-rated"
        showFavorite={signedIn}
        favoriteIds={personal.movieFavoriteIds}
      />
    </>
  );
}

async function HomeGenreRows() {
  const personal = await getHomePersonalization();
  return (
    <DeferredGenreRows
      favoriteIds={personal.movieFavoriteIds}
      excludeIds={personal.watchedMovieIds}
      showFavorite={Boolean(personal.userId)}
    />
  );
}

function RowsSkeleton({ count }: { count: number }) {
  return (
    <div className="flex flex-col gap-14 sm:gap-24">
      {Array.from({ length: count }, (_, i) => (
        <MovieRowSkeleton key={i} />
      ))}
    </div>
  );
}

export default function Home() {
  return (
    <main className="relative flex min-h-dvh flex-1 flex-col overflow-x-hidden">
      <Suspense fallback={<HomeHeroSkeleton />}>
        <HomeHero />
      </Suspense>

      {/*
        Home scroll story:
        1) Hero (cross-request cached, no trailer fan-out)
        2) Discovery first (Top 10 today → trending / series / popular / top rated)
        3) Taste rows (personalized)
        4) Genre wave A/B, deferred on scroll
        5) Endless popular grid
      */}
      <div className="relative z-10 flex min-h-[70vh] w-full flex-col gap-14 border-t border-cream/8 pt-12 pb-12 sm:gap-24 sm:pt-20 sm:pb-20">
        <Suspense fallback={<RowsSkeleton count={5} />}>
          <DiscoveryRows />
        </Suspense>
        <Suspense fallback={<RowsSkeleton count={2} />}>
          <TasteRows />
        </Suspense>
        <Suspense fallback={<RowsSkeleton count={4} />}>
          <HomeGenreRows />
        </Suspense>
        <Suspense fallback={<EndlessFeedSkeleton />}>
          <HomeEndlessFeed />
        </Suspense>
      </div>

      <SiteFooter />
    </main>
  );
}
