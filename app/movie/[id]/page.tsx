import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock3,
  Star,
} from "lucide-react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { DetailBackLink } from "@/components/detail-back-link";
import { DetailBox } from "@/components/detail-box";
import { FavoriteMetaForm } from "@/components/favorite-meta-form";
import { DetailActionRail } from "@/components/detail-action-rail";
import { MovieHeroActions } from "@/components/movie-hero-actions";
import { WatchedDiaryForm } from "@/components/watched-diary-form";
import { MovieRow } from "@/components/movie-row";
import { TitleCastRail } from "@/components/title-cast-rail";
import { TitleMedia } from "@/components/title-media";
import { WhereToWatch } from "@/components/where-to-watch";
import { prisma } from "@/lib/prisma";
import {
  backdropUrl,
  getMovie,
  getMovieCertification,
  getMovieCollectionParts,
  getMovieKeywords,
  getMovieStills,
  getMovieTrailerKeyFromVideos,
  getMovieVideoClips,
  getSimilarMovies,
  getWatchProviders,
  posterUrl,
  type TmdbCrewMember,
} from "@/lib/tmdb";
import { getHomePersonalization } from "@/lib/home-personalization";
import { DETAIL_INSET } from "@/lib/layout";
import { getPreferredWatchRegion } from "@/lib/watch-region-server";
import { cn } from "@/lib/utils";

type MoviePageProps = {
  params: Promise<{ id: string }>;
};

const KEY_CREW_JOBS: { job: string; label: string }[] = [
  { job: "Director", label: "Director" },
  { job: "Director of Photography", label: "Cinematography" },
  { job: "Original Music Composer", label: "Music" },
  { job: "Editor", label: "Editor" },
  { job: "Producer", label: "Producer" },
];

function formatReleaseDate(date: string) {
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

function formatRuntime(runtime: number | null) {
  if (runtime == null || runtime <= 0) return null;
  const hours = Math.floor(runtime / 60);
  const minutes = runtime % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function formatMoney(amount: number | undefined) {
  if (amount == null || amount <= 0) return null;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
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
    for (const person of matches.slice(0, job === "Producer" ? 3 : 1)) {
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
}: MoviePageProps): Promise<Metadata> {
  const { id } = await params;
  const movie = await getMovie(id);
  if (!movie) return { title: "Movie not found" };
  return {
    title: movie.title,
    description: movie.overview.slice(0, 160),
  };
}

export default async function MoviePage({ params }: MoviePageProps) {
  const { id } = await params;
  const movie = await getMovie(id, {
    appendToResponse: [
      "credits",
      "videos",
      "images",
      "keywords",
      "release_dates",
    ],
  });
  if (!movie) notFound();

  const session = await auth();
  const userId = session?.user?.id;
  const collectionId = movie.belongs_to_collection?.id ?? null;
  const watchRegion = await getPreferredWatchRegion();

  const [
    favorite,
    watchlistItem,
    watchedItem,
    similar,
    watchOffer,
    collectionParts,
    personal,
  ] = await Promise.all([
      userId
        ? prisma.favorite.findUnique({
            where: {
              userId_movieId_listType_mediaType: {
                userId,
                movieId: movie.id,
                listType: "favorite",
                mediaType: "movie",
              },
            },
          })
        : Promise.resolve(null),
      userId
        ? prisma.favorite.findUnique({
            where: {
              userId_movieId_listType_mediaType: {
                userId,
                movieId: movie.id,
                listType: "watchlist",
                mediaType: "movie",
              },
            },
          })
        : Promise.resolve(null),
      userId
        ? prisma.favorite.findUnique({
            where: {
              userId_movieId_listType_mediaType: {
                userId,
                movieId: movie.id,
                listType: "watched",
                mediaType: "movie",
              },
            },
          })
        : Promise.resolve(null),
      getSimilarMovies(movie.id, 20),
      getWatchProviders("movie", movie.id, watchRegion),
      collectionId
        ? getMovieCollectionParts(collectionId)
        : Promise.resolve([]),
      getHomePersonalization(),
    ]);

  const trailerKey = getMovieTrailerKeyFromVideos(movie.videos?.results);
  const clips = getMovieVideoClips(movie.videos?.results);
  const stills = getMovieStills(movie);
  const keywords = getMovieKeywords(movie).slice(0, 12);
  const certification = getMovieCertification(movie, watchRegion);

  const poster = posterUrl(movie.poster_path, "w500");
  const backdrop = backdropUrl(movie.backdrop_path);
  const releaseYear = movie.release_date?.slice(0, 4) || null;
  const runtime = formatRuntime(movie.runtime);
  const director = movie.credits?.crew.find(
    (person) => person.job === "Director",
  );
  const writers = movie.credits?.crew
    .filter((person) =>
      ["Writer", "Screenplay", "Story"].includes(person.job),
    )
    .filter(
      (person, index, all) =>
        all.findIndex((other) => other.id === person.id) === index,
    )
    .slice(0, 4);
  const cast = movie.credits?.cast.slice(0, 12) ?? [];
  const keyCrew = pickKeyCrew(movie.credits?.crew);
  const crewForPanel = keyCrew
    .filter(({ label }) => label !== "Director")
    .slice(0, 5);
  const language =
    movie.spoken_languages?.find(
      (item) => item.iso_639_1 === movie.original_language,
    )?.english_name ?? movie.original_language?.toUpperCase();
  const companies = movie.production_companies
    ?.map((company) => company.name)
    .join(", ");
  const countries = movie.production_countries
    ?.map((country) => country.name)
    .join(", ");
  const watchedDate = formatWatchedDate(watchedItem?.watchedAt);
  const collectionMovies = collectionParts.filter(
    (part) => part.id !== movie.id,
  );
  const signedIn = Boolean(session?.user);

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
                        alt={movie.title}
                        fill
                        sizes="112px"
                        className="object-cover"
                        priority
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-2 text-center font-display text-lg text-cream/45">
                        {movie.title.slice(0, 1)}
                      </div>
                    )}
                  </div>
                </div>

                <p className="hero-line hero-line-1 mb-4 inline-flex items-center gap-1.5 rounded-full bg-amber px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-(--on-amber) uppercase sm:mb-5 sm:text-[11px]">
                  <Star className="size-3 fill-current" aria-hidden />
                  Film
                </p>

                <h1 className="hero-line hero-line-2 max-w-[16ch] font-marquee text-[2.75rem] font-semibold leading-[0.9] tracking-[0.03em] wrap-break-word text-cream uppercase drop-shadow-[0_10px_40px_rgba(0,0,0,0.55)] sm:text-6xl md:text-7xl lg:text-[5.25rem]">
                  {movie.title}
                </h1>

                {movie.tagline ? (
                  <p className="hero-line hero-line-3 mt-2 max-w-xl text-sm leading-relaxed text-cream/60 italic sm:mt-3 sm:text-[15px]">
                    “{movie.tagline}”
                  </p>
                ) : null}

                <div className="hero-line hero-line-3 mt-4 flex flex-wrap items-center gap-2.5 text-sm text-cream/55 sm:mt-5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber px-2 py-0.5 text-[12px] font-semibold text-(--on-amber)">
                    <Star className="size-3 fill-current" aria-hidden />
                    {movie.vote_average.toFixed(1)}
                  </span>
                  {certification ? (
                    <span className="rounded-md border border-cream/20 px-1.5 py-0.5 text-[11px] font-medium text-cream/70">
                      {certification}
                    </span>
                  ) : null}
                  {releaseYear ? (
                    <span className="text-[13px] tracking-wide">{releaseYear}</span>
                  ) : null}
                  {runtime ? (
                    <span className="inline-flex items-center gap-1.5 text-[13px] tracking-wide">
                      <Clock3 className="size-3.5 text-cream/45" aria-hidden />
                      {runtime}
                    </span>
                  ) : null}
                </div>

                {movie.genres.length > 0 ? (
                  <div className="hero-line hero-line-4 mt-3 flex flex-wrap gap-2 sm:mt-4">
                    {movie.genres.map((genre) => (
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

                {movie.overview ? (
                  <p className="hero-line hero-line-4 mt-4 line-clamp-3 max-w-xl text-[15px] leading-relaxed text-cream/75 sm:mt-5 sm:text-base sm:leading-7">
                    {movie.overview}
                  </p>
                ) : null}

                <div className="hero-line hero-line-5 mt-6 sm:mt-7">
                  <DetailActionRail label={`${movie.title} actions`}>
                    <MovieHeroActions
                      movieId={movie.id}
                      title={movie.title}
                      posterPath={movie.poster_path}
                      trailerKey={trailerKey}
                      watchOffer={watchOffer}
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
                      alt={movie.title}
                      fill
                      sizes="300px"
                      className="object-cover"
                      priority
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-5 text-center font-display text-3xl text-cream/45">
                      {movie.title}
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
              {movie.overview || "No synopsis is available for this movie yet."}
            </p>
            {(director || (writers && writers.length > 0)) && (
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-cream/10 pt-4">
                {director ? (
                  <p className="text-sm text-cream/45">
                    Director{" "}
                    <Link
                      href={`/person/${director.id}`}
                      className="ml-1.5 text-cream/90 transition-colors hover:text-amber"
                    >
                      {director.name}
                    </Link>
                  </p>
                ) : null}
                {writers && writers.length > 0 ? (
                  <p className="text-sm text-cream/45">
                    Written by{" "}
                    <span className="ml-1.5 text-cream/90">
                      {writers.map((writer, i) => (
                        <span key={`${writer.id}-${writer.job}`}>
                          {i > 0 ? ", " : null}
                          <Link
                            href={`/person/${writer.id}`}
                            className="transition-colors hover:text-amber"
                          >
                            {writer.name}
                          </Link>
                        </span>
                      ))}
                    </span>
                  </p>
                ) : null}
              </div>
            )}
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
              title={movie.title}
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
              <FactRow label="Status" value={movie.status} />
              <FactRow
                label="Released"
                value={formatReleaseDate(movie.release_date)}
              />
              <FactRow label="Language" value={language} />
              <FactRow label="Studio" value={companies} />
              <FactRow label="Countries" value={countries} />
              <FactRow label="Budget" value={formatMoney(movie.budget)} />
              <FactRow
                label="Box office"
                value={formatMoney(movie.revenue)}
              />
              {movie.original_title &&
              movie.original_title !== movie.title ? (
                <FactRow
                  label="Original title"
                  value={movie.original_title}
                />
              ) : null}
            </dl>
          </DetailBox>

          <DetailBox
            title="Crew"
            titleId="crew-heading"
            eyebrow="Key people"
            className="lg:col-span-4"
          >
            {crewForPanel.length > 0 ? (
              <ul>
                {crewForPanel.map(({ label, person }) => (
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

            {(movie.homepage ||
              movie.imdb_id ||
              favorite?.rating != null) && (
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
                {movie.homepage ? (
                  <a
                    href={movie.homepage}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-cream/70 transition-colors hover:text-amber"
                  >
                    Official site
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </a>
                ) : null}
                {movie.imdb_id ? (
                  <a
                    href={`https://www.imdb.com/title/${movie.imdb_id}/`}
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
            !movie.homepage &&
            !movie.imdb_id &&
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

        {(clips.length > 0 || stills.length > 0) ? (
          <DetailBox
            title="Videos & stills"
            titleId="media-heading"
            eyebrow="Look & listen"
          >
            <TitleMedia title={movie.title} clips={clips} stills={stills} />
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
                  movieId={movie.id}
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
                movieId={movie.id}
                initialRating={favorite.rating}
                initialNote={favorite.note}
                className={cn("max-w-xl", watchedItem && "mt-5")}
              />
            ) : null}
          </DetailBox>
        ) : null}
      </div>

      <div className="relative z-10 flex w-full flex-col gap-12 pb-14 sm:gap-16 sm:pb-20">
        {collectionMovies.length > 0 && movie.belongs_to_collection ? (
          <MovieRow
            id="collection"
            title={movie.belongs_to_collection.name}
            subtitle={`Part of ${movie.belongs_to_collection.name}`}
            movies={collectionMovies}
            showFavorite={Boolean(personal.userId)}
            favoriteIds={personal.movieFavoriteIds}
          />
        ) : null}

        {similar.length > 0 ? (
          <MovieRow
            id="similar"
            title="More like this"
            subtitle="Recommended from this title"
            movies={similar}
            showFavorite={Boolean(personal.userId)}
            favoriteIds={personal.movieFavoriteIds}
          />
        ) : null}
      </div>
    </main>
  );
}
