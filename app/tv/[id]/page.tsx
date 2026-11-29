import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Clock3, Star } from "lucide-react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { DetailBackLink } from "@/components/detail-back-link";
import { DetailBox } from "@/components/detail-box";
import { FavoriteMetaForm } from "@/components/favorite-meta-form";
import { DetailActionRail } from "@/components/detail-action-rail";
import { MovieHeroActions } from "@/components/movie-hero-actions";
import { MovieRow } from "@/components/movie-row";
import { TitleCastRail } from "@/components/title-cast-rail";
import { TitleMedia } from "@/components/title-media";
import {
  TvProgressPanel,
  type TvProgressSeasonData,
} from "@/components/tv-progress-panel";
import { WatchedDiaryForm } from "@/components/watched-diary-form";
import { WhereToWatch } from "@/components/where-to-watch";
import { MEDIA_TV } from "@/lib/lists";
import { prisma } from "@/lib/prisma";
import {
  backdropUrl,
  getMovieTrailerKeyFromVideos,
  getMovieVideoClips,
  getSimilarTv,
  getTv,
  getTvCertification,
  getTvKeywords,
  getTvSeason,
  getTvStills,
  getWatchProviders,
  mapPool,
  posterUrl,
  tvShowAsMovie,
  type TmdbCrewMember,
} from "@/lib/tmdb";
import { getHomePersonalization } from "@/lib/home-personalization";
import { DETAIL_INSET } from "@/lib/layout";
import { getPreferredWatchRegion } from "@/lib/watch-region-server";
import { cn } from "@/lib/utils";

type TvPageProps = {
  params: Promise<{ id: string }>;
};

const KEY_CREW_JOBS: { job: string; label: string }[] = [
  { job: "Director", label: "Director" },
  { job: "Executive Producer", label: "Executive producer" },
  { job: "Producer", label: "Producer" },
  { job: "Writer", label: "Writer" },
  { job: "Original Music Composer", label: "Music" },
];

function formatAirDate(date: string) {
  if (!date) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

function formatEpisodeRuntime(runtimes: number[] | undefined) {
  const minutes = runtimes?.find((value) => value > 0);
  if (minutes == null) return null;
  return `~${minutes}m / ep`;
}

function formatWatchedDate(iso: Date | string | null | undefined) {
  if (!iso) return null;
  const parsed = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function FactRow({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  if (value == null || value === "") return null;
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-cream/8 py-2.5 last:border-0">
      <dt className="shrink-0 text-[11px] tracking-wide text-cream/40 uppercase">
        {label}
      </dt>
      <dd className="min-w-0 text-right text-sm leading-snug text-cream/85 wrap-break-word">
        {value}
      </dd>
    </div>
  );
}

function pickKeyCrew(crew: TmdbCrewMember[] | undefined) {
  if (!crew?.length) return [];
  const out: { label: string; person: TmdbCrewMember }[] = [];
  const used = new Set<string>();
  for (const { job, label } of KEY_CREW_JOBS) {
    const matches = crew.filter((person) => person.job === job);
    for (const person of matches.slice(0, job.includes("Producer") ? 2 : 1)) {
      const key = `${person.id}-${person.job}`;
      if (used.has(key)) continue;
      used.add(key);
      out.push({ label, person });
    }
  }
  return out;
}

export async function generateMetadata({
  params,
}: TvPageProps): Promise<Metadata> {
  const { id } = await params;
  const show = await getTv(id);
  if (!show) return { title: "Series not found" };
  return {
    title: show.name,
    description: show.overview.slice(0, 160),
  };
}

/** Series detail — trailer, lists, cast, media, similar. */
export default async function TvPage({ params }: TvPageProps) {
  const { id } = await params;
  const show = await getTv(id, {
    appendToResponse: [
      "credits",
      "videos",
      "images",
      "keywords",
      "content_ratings",
      "external_ids",
    ],
  });
  if (!show) notFound();

  const session = await auth();
  const userId = session?.user?.id;
  const watchRegion = await getPreferredWatchRegion();

  const seasonSummaries = (show.seasons ?? []).filter(
    (season) => season.episode_count > 0,
  );

  const [
    favorite,
    watchlistItem,
    watchedItem,
    similar,
    watchOffer,
    seasonDetails,
    episodeWatches,
    personal,
  ] = await Promise.all([
      userId
        ? prisma.favorite.findUnique({
            where: {
              userId_movieId_listType_mediaType: {
                userId,
                movieId: show.id,
                listType: "favorite",
                mediaType: MEDIA_TV,
              },
            },
          })
        : Promise.resolve(null),
      userId
        ? prisma.favorite.findUnique({
            where: {
              userId_movieId_listType_mediaType: {
                userId,
                movieId: show.id,
                listType: "watchlist",
                mediaType: MEDIA_TV,
              },
            },
          })
        : Promise.resolve(null),
      userId
        ? prisma.favorite.findUnique({
            where: {
              userId_movieId_listType_mediaType: {
                userId,
                movieId: show.id,
                listType: "watched",
                mediaType: MEDIA_TV,
              },
            },
          })
        : Promise.resolve(null),
      getSimilarTv(show.id, 20),
      getWatchProviders("tv", show.id, watchRegion),
      mapPool(seasonSummaries, 4, async (season) => {
        const detail = await getTvSeason(show.id, season.season_number);
        return {
          ...season,
          episodes: detail?.episodes ?? [],
        } satisfies TvProgressSeasonData;
      }),
      userId
        ? prisma.tvEpisodeWatch.findMany({
            where: { userId, showId: show.id },
            select: {
              seasonNumber: true,
              episodeNumber: true,
            },
          })
        : Promise.resolve([]),
      getHomePersonalization(),
    ]);

  const progressSeasons = seasonDetails;
  const watchedKeys = episodeWatches.map(
    (row) => `${row.seasonNumber}:${row.episodeNumber}`,
  );

  const trailerKey = getMovieTrailerKeyFromVideos(show.videos?.results);
  const clips = getMovieVideoClips(show.videos?.results);
  const stills = getTvStills(show);
  const keywords = getTvKeywords(show).slice(0, 12);
  const certification = getTvCertification(show, watchRegion);

  const poster = posterUrl(show.poster_path, "w500");
  const backdrop = backdropUrl(show.backdrop_path);
  const firstAirYear = show.first_air_date?.slice(0, 4) || null;
  const episodeRuntime = formatEpisodeRuntime(show.episode_run_time);
  const creators = show.created_by?.slice(0, 3) ?? [];
  const cast = show.credits?.cast.slice(0, 12) ?? [];
  const keyCrew = pickKeyCrew(show.credits?.crew);
  const language =
    show.spoken_languages?.find(
      (item) => item.iso_639_1 === show.original_language,
    )?.english_name ?? show.original_language?.toUpperCase();
  const networks = show.networks?.map((network) => network.name).join(", ");
  const companies = show.production_companies
    ?.map((company) => company.name)
    .join(", ");
  const countries = show.production_countries
    ?.map((country) => country.name)
    .join(", ");
  const imdbId = show.external_ids?.imdb_id ?? null;
  const watchedDate = formatWatchedDate(watchedItem?.watchedAt);
  const signedIn = Boolean(session?.user);
  const seasonsLabel =
    show.number_of_seasons != null
      ? `${show.number_of_seasons} ${
          show.number_of_seasons === 1 ? "season" : "seasons"
        }${
          show.number_of_episodes != null
            ? ` · ${show.number_of_episodes} eps`
            : ""
        }`
      : null;

  return (
    <main className="flex min-h-dvh flex-1 flex-col">
      <div className={cn("w-full pt-3 pb-4 sm:pt-3.5 sm:pb-5 lg:pb-6", DETAIL_INSET)}>
        <section className="movie-detail-hero relative isolate flex flex-col overflow-hidden rounded-[1.5rem] bg-stage shadow-[0_32px_80px_-40px_rgba(0,0,0,0.9)] ring-1 ring-cream/10 sm:rounded-[1.75rem]">
          {backdrop ? (
            <Image
              src={backdrop}
              alt=""
              fill
              priority
              sizes="(max-width: 768px) 100vw, 92vw"
              className="pointer-events-none object-cover object-[center_22%]"
            />
          ) : null}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-background/10"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-linear-to-t from-background via-background/50 to-transparent"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-linear-to-r from-background/92 via-background/45 to-transparent lg:via-background/28"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_82%_36%,color-mix(in_srgb,var(--amber)_16%,transparent),transparent_46%)]"
          />
          <div aria-hidden className="film-grain absolute inset-0 opacity-60" />

          <div className="relative z-10 mx-auto flex w-full flex-1 flex-col px-5 pb-8 pt-5 sm:px-8 sm:pb-10 lg:px-10 lg:pb-12">
            <DetailBackLink />

            <div className="mt-auto grid grid-cols-1 items-end gap-7 pt-8 sm:gap-10 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-12 lg:pt-12 xl:grid-cols-[minmax(0,1fr)_300px]">
              <div className="min-w-0 lg:pb-1">
                <div className="relative mb-5 w-[5.5rem] sm:mb-6 sm:w-28 lg:hidden">
                  <div className="relative aspect-2/3 overflow-hidden rounded-xl bg-stage shadow-[0_20px_50px_-24px_rgba(0,0,0,0.95)] ring-1 ring-cream/15">
                    {poster ? (
                      <Image
                        src={poster}
                        alt={show.name}
                        fill
                        sizes="112px"
                        className="object-cover"
                        priority
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-2 text-center font-display text-lg text-cream/45">
                        {show.name.slice(0, 1)}
                      </div>
                    )}
                  </div>
                </div>

                <p className="hero-line hero-line-1 mb-4 inline-flex items-center gap-1.5 rounded-full bg-amber px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-(--on-amber) uppercase sm:mb-5 sm:text-[11px]">
                  <Star className="size-3 fill-current" aria-hidden />
                  Series
                </p>

                <h1 className="hero-line hero-line-2 max-w-[16ch] font-marquee text-[2.75rem] font-semibold leading-[0.9] tracking-[0.03em] wrap-break-word text-cream uppercase drop-shadow-[0_10px_40px_rgba(0,0,0,0.55)] sm:text-6xl md:text-7xl lg:text-[5.25rem]">
                  {show.name}
                </h1>

                {show.tagline ? (
                  <p className="hero-line hero-line-3 mt-2 max-w-xl text-sm leading-relaxed text-cream/60 italic sm:mt-3 sm:text-[15px]">
                    “{show.tagline}”
                  </p>
                ) : null}

                <div className="hero-line hero-line-3 mt-4 flex flex-wrap items-center gap-2.5 text-sm text-cream/55 sm:mt-5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber px-2 py-0.5 text-[12px] font-semibold text-(--on-amber)">
                    <Star className="size-3 fill-current" aria-hidden />
                    {show.vote_average.toFixed(1)}
                  </span>
                  {certification ? (
                    <span className="rounded-md border border-cream/20 px-1.5 py-0.5 text-[11px] font-medium text-cream/70">
                      {certification}
                    </span>
                  ) : null}
                  {firstAirYear ? (
                    <span className="text-[13px] tracking-wide">{firstAirYear}</span>
                  ) : null}
                  {episodeRuntime ? (
                    <span className="inline-flex items-center gap-1.5 text-[13px] tracking-wide">
                      <Clock3 className="size-3.5 text-cream/45" aria-hidden />
                      {episodeRuntime}
                    </span>
                  ) : null}
                  {seasonsLabel ? (
                    <span className="text-[13px] tracking-wide text-cream/50">
                      {seasonsLabel}
                    </span>
                  ) : null}
                </div>

                {show.genres.length > 0 ? (
                  <div className="hero-line hero-line-4 mt-3 flex flex-wrap gap-2 sm:mt-4">
                    {show.genres.map((genre) => (
                      <Link
                        key={genre.id}
                        href={`/genres/${genre.id}`}
                        className="inline-flex min-h-8 items-center rounded-full border border-cream/15 bg-black/25 px-3 text-xs text-cream/75 backdrop-blur-md transition-[border-color,color,background-color] hover:border-amber/40 hover:bg-amber/10 hover:text-amber sm:min-h-9 sm:text-sm"
                      >
                        {genre.name}
                      </Link>
                    ))}
                  </div>
                ) : null}

                {show.overview ? (
                  <p className="hero-line hero-line-4 mt-4 line-clamp-3 max-w-xl text-[15px] leading-relaxed text-cream/75 sm:mt-5 sm:text-base sm:leading-7">
                    {show.overview}
                  </p>
                ) : null}

                <div className="hero-line hero-line-5 mt-6 sm:mt-7">
                  <DetailActionRail label={`${show.name} actions`}>
                    <MovieHeroActions
                      movieId={show.id}
                      title={show.name}
                      posterPath={show.poster_path}
                      trailerKey={trailerKey}
                      watchOffer={watchOffer}
                      mediaType={MEDIA_TV}
                      initialFavorite={Boolean(favorite)}
                      initialWatchlist={Boolean(watchlistItem)}
                      initialWatched={Boolean(watchedItem)}
                      signedIn={signedIn}
                    />
                  </DetailActionRail>
                </div>
              </div>

              <div className="relative hidden lg:block">
                <div className="relative aspect-2/3 w-full overflow-hidden rounded-2xl bg-stage shadow-[0_36px_90px_-28px_rgba(0,0,0,0.95)] ring-1 ring-cream/15">
                  {poster ? (
                    <Image
                      src={poster}
                      alt={show.name}
                      fill
                      sizes="300px"
                      className="object-cover"
                      priority
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-5 text-center font-display text-3xl text-cream/45">
                      {show.name}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-3 grid gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-12">
          <DetailBox
            title="Story"
            titleId="overview-heading"
            eyebrow="Synopsis"
            className="lg:col-span-7"
          >
            <p className="text-[15px] leading-relaxed text-cream/70 sm:text-base sm:leading-7">
              {show.overview || "No synopsis is available for this series yet."}
            </p>
            {creators.length > 0 ? (
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-cream/10 pt-4">
                <p className="text-sm text-cream/45">
                  Created by{" "}
                  <span className="ml-1.5 text-cream/90">
                    {creators.map((person, i) => (
                      <span key={person.id}>
                        {i > 0 ? ", " : null}
                        <Link
                          href={`/person/${person.id}`}
                          className="transition-colors hover:text-amber"
                        >
                          {person.name}
                        </Link>
                      </span>
                    ))}
                  </span>
                </p>
              </div>
            ) : null}
          </DetailBox>

          <DetailBox
            title="Where to watch"
            titleId="where-to-watch-heading"
            eyebrow="Streaming"
            className="lg:col-span-5"
            action={
              watchOffer?.link ? (
                <a
                  href={watchOffer.link}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-cream/50 transition-colors hover:text-amber"
                >
                  All options
                  <ArrowUpRight className="size-3.5" aria-hidden />
                </a>
              ) : null
            }
          >
            <WhereToWatch
              offer={watchOffer}
              region={watchRegion}
              title={show.name}
              hideHeading
            />
          </DetailBox>

          <DetailBox
            title="Details"
            titleId="details-heading"
            eyebrow="At a glance"
            className="lg:col-span-4"
          >
            <dl>
              <FactRow label="Status" value={show.status} />
              <FactRow
                label="First aired"
                value={formatAirDate(show.first_air_date)}
              />
              <FactRow
                label="Last aired"
                value={
                  show.last_air_date ? formatAirDate(show.last_air_date) : null
                }
              />
              <FactRow label="Network" value={networks} />
              <FactRow label="Language" value={language} />
              <FactRow label="Studio" value={companies} />
              <FactRow label="Countries" value={countries} />
              <FactRow label="Seasons" value={show.number_of_seasons} />
              <FactRow label="Episodes" value={show.number_of_episodes} />
              {show.original_name && show.original_name !== show.name ? (
                <FactRow label="Original title" value={show.original_name} />
              ) : null}
            </dl>
          </DetailBox>

          <DetailBox
            title="Crew"
            titleId="crew-heading"
            eyebrow="Key people"
            className="lg:col-span-4"
          >
            {keyCrew.length > 0 ? (
              <ul>
                {keyCrew.map(({ label, person }) => (
                  <li
                    key={`${person.id}-${person.job}`}
                    className="flex items-baseline justify-between gap-3 border-b border-cream/8 py-2.5 last:border-0"
                  >
                    <span className="shrink-0 text-[11px] tracking-wide text-cream/40 uppercase">
                      {label}
                    </span>
                    <Link
                      href={`/person/${person.id}`}
                      className="min-w-0 truncate text-right text-sm text-cream/85 transition-colors hover:text-amber"
                    >
                      {person.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-cream/45">
                No key crew credits available yet.
              </p>
            )}
          </DetailBox>

          <DetailBox
            title="More"
            titleId="more-heading"
            eyebrow="Extras"
            className="lg:col-span-4"
          >
            {keywords.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {keywords.map((keyword) => (
                  <li key={keyword.id}>
                    <span className="inline-flex min-h-7 items-center rounded-full border border-cream/12 bg-black/20 px-2.5 text-xs text-cream/55">
                      {keyword.name}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            {(show.homepage || imdbId || favorite?.rating != null) && (
              <div
                className={cn(
                  "flex flex-col gap-2.5",
                  keywords.length > 0 && "mt-5 border-t border-cream/10 pt-4",
                )}
              >
                {favorite?.rating != null ? (
                  <span className="inline-flex items-center gap-1.5 text-sm text-cream/55">
                    Your rating{" "}
                    <span className="inline-flex items-center gap-1 font-semibold text-amber">
                      <Star className="size-3.5 fill-current" aria-hidden />
                      {favorite.rating}/10
                    </span>
                  </span>
                ) : null}
                {show.homepage ? (
                  <a
                    href={show.homepage}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-cream/70 transition-colors hover:text-amber"
                  >
                    Official site
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </a>
                ) : null}
                {imdbId ? (
                  <a
                    href={`https://www.imdb.com/title/${imdbId}/`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-cream/70 transition-colors hover:text-amber"
                  >
                    IMDb
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </a>
                ) : null}
              </div>
            )}

            {keywords.length === 0 &&
            !show.homepage &&
            !imdbId &&
            favorite?.rating == null ? (
              <p className="text-sm text-cream/45">
                No extra links or themes listed yet.
              </p>
            ) : null}
          </DetailBox>
        </div>
      </div>

      <div
        className={cn(
          "relative z-10 flex w-full flex-col gap-3 pt-3 pb-14 sm:gap-4 sm:pt-4 sm:pb-20",
          DETAIL_INSET,
        )}
      >
        {cast.length > 0 ? (
          <DetailBox
            title="Cast"
            titleId="cast-heading"
            eyebrow="The people"
            action={
              <span className="text-xs text-cream/40">
                {cast.length} featured
              </span>
            }
          >
            <TitleCastRail people={cast} />
          </DetailBox>
        ) : null}

        {clips.length > 0 || stills.length > 0 ? (
          <DetailBox
            title="Videos & stills"
            titleId="media-heading"
            eyebrow="Look & listen"
          >
            <TitleMedia title={show.name} clips={clips} stills={stills} />
          </DetailBox>
        ) : null}

        {signedIn && progressSeasons.length > 0 ? (
          <DetailBox
            title="Progress"
            titleId="tv-progress-heading"
            eyebrow="Continue"
          >
            <TvProgressPanel
              showId={show.id}
              showName={show.name}
              seasons={progressSeasons}
              watchedKeys={watchedKeys}
              hideHeading
            />
          </DetailBox>
        ) : null}

        {!signedIn && progressSeasons.length > 0 ? (
          <DetailBox title="Progress" eyebrow="Continue">
            <p className="max-w-xl text-sm leading-relaxed text-cream/55">
              Sign in to check off episodes, mark whole seasons, and see what’s
              up next on {show.name}.
            </p>
            <Link
              href={`/signin?callbackUrl=${encodeURIComponent(`/tv/${show.id}`)}`}
              className="mt-5 inline-flex rounded-full border border-cream/15 px-5 py-2.5 text-sm text-cream/75 transition-colors hover:border-amber/40 hover:text-amber"
            >
              Sign in to track
            </Link>
          </DetailBox>
        ) : null}

        {signedIn && (watchedItem || favorite) ? (
          <DetailBox
            title="Your notes"
            titleId="your-shelf-heading"
            eyebrow="Personal"
          >
            {watchedItem ? (
              <div className="max-w-xl">
                {watchedDate ? (
                  <p className="text-sm text-cream/55">
                    Last watched{" "}
                    <span className="text-cream/85">{watchedDate}</span>
                    {(watchedItem.rewatchCount ?? 0) > 0 ? (
                      <span className="text-cream/40">
                        {" "}
                        · {watchedItem.rewatchCount} rewatch
                        {watchedItem.rewatchCount === 1 ? "" : "es"}
                      </span>
                    ) : null}
                  </p>
                ) : null}
                <WatchedDiaryForm
                  key={`${watchedItem.id}-${watchedItem.watchedAt}-${watchedItem.note}-${watchedItem.rewatchCount}`}
                  movieId={show.id}
                  mediaType={MEDIA_TV}
                  initialWatchedAt={watchedItem.watchedAt}
                  initialNote={watchedItem.note}
                  rewatchCount={watchedItem.rewatchCount}
                  className="mt-4"
                />
              </div>
            ) : null}

            {favorite ? (
              <FavoriteMetaForm
                key={`${favorite.id}-${favorite.rating}-${favorite.note}`}
                movieId={show.id}
                mediaType={MEDIA_TV}
                initialRating={favorite.rating}
                initialNote={favorite.note}
                className={cn("max-w-xl", watchedItem && "mt-5")}
              />
            ) : null}
          </DetailBox>
        ) : null}
      </div>

      {similar.length > 0 ? (
        <div className="relative z-10 pb-14 sm:pb-20">
          <MovieRow
            id="similar"
            title="More like this"
            subtitle="Recommended from this series"
            movies={similar.map(tvShowAsMovie)}
            mediaType="tv"
            showFavorite={Boolean(personal.userId)}
            favoriteIds={personal.tvFavoriteIds}
          />
        </div>
      ) : null}
    </main>
  );
}
