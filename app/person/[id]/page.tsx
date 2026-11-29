import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  Cake,
  Clapperboard,
  ExternalLink,
  MapPin,
  Tv,
} from "lucide-react";
import { notFound } from "next/navigation";
import { HScrollRail } from "@/components/h-scroll-rail";
import { MovieCard } from "@/components/movie-card";
import {
  SecondaryBody,
  SecondaryPageShell,
} from "@/components/secondary-page-shell";
import { DETAIL_INSET, INSET_STAGE } from "@/lib/layout";
import { getHomePersonalization } from "@/lib/home-personalization";
import {
  backdropUrl,
  getPerson,
  getPersonCombinedCredits,
  getPersonKnownFor,
  personCreditTitle,
  profileUrl,
  type TmdbPersonCredit,
} from "@/lib/tmdb";
import { cn } from "@/lib/utils";

type PersonPageProps = {
  params: Promise<{ id: string }>;
};

function formatDate(date: string | null) {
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

function creditYear(credit: TmdbPersonCredit) {
  const raw = credit.release_date || credit.first_air_date || "";
  return raw.slice(0, 4) || null;
}

function ageFromDates(birthday: string | null, deathday: string | null) {
  if (!birthday) return null;
  const birth = new Date(`${birthday}T00:00:00Z`);
  if (Number.isNaN(birth.getTime())) return null;
  const end = deathday ? new Date(`${deathday}T00:00:00Z`) : new Date();
  if (Number.isNaN(end.getTime())) return null;
  let age = end.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = end.getUTCMonth() - birth.getUTCMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && end.getUTCDate() < birth.getUTCDate())
  ) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

function splitBio(biography: string) {
  const trimmed = biography.trim();
  if (!trimmed) {
    return {
      lead: "No biography is available for this person yet.",
      rest: null as string | null,
    };
  }
  const parts = trimmed.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 1) {
    const sentenceBreak = trimmed.match(/^(.+?[.!?])\s+([\s\S]+)$/);
    if (sentenceBreak) {
      return { lead: sentenceBreak[1]!, rest: sentenceBreak[2]! };
    }
    return { lead: trimmed, rest: null };
  }
  return { lead: parts[0]!, rest: parts.slice(1).join("\n\n") };
}

function ExternalChip({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group inline-flex min-h-10 items-center gap-2 rounded-lg border border-cream/12 bg-black/35 px-4 text-xs font-medium tracking-wide text-cream/75 backdrop-blur-md transition-[border-color,color] duration-300 hover:border-cream/25 hover:text-cream"
    >
      {label}
      <ExternalLink
        className="size-3 opacity-45 transition-opacity group-hover:opacity-80"
        aria-hidden
      />
    </a>
  );
}

function MetaStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: ReactNode;
}) {
  return (
    <div className="title-detail-card min-w-0 rounded-xl px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.18em] text-cream/40 uppercase">
        {icon}
        {label}
      </p>
      <p className="mt-1 truncate text-sm font-medium text-cream/90">{value}</p>
    </div>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  if (value == null || value === "") return null;
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 border-b border-cream/8 py-3.5 last:border-0 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <dt className="text-[11px] font-semibold tracking-[0.16em] text-cream/40 uppercase">
        {label}
      </dt>
      <dd className="min-w-0 text-sm leading-relaxed text-cream/88">{value}</dd>
    </div>
  );
}

function pickHeroBackdrop(knownFor: TmdbPersonCredit[]) {
  for (const credit of knownFor) {
    if (credit.backdrop_path) return backdropUrl(credit.backdrop_path);
  }
  return null;
}

export async function generateMetadata({
  params,
}: PersonPageProps): Promise<Metadata> {
  const { id } = await params;
  const person = await getPerson(id);
  if (!person) return { title: "Person not found" };
  const bio = person.biography?.trim();
  return {
    title: person.name,
    description: bio
      ? bio.slice(0, 160)
      : `${person.name} on FrameOne — filmography and details from TMDB.`,
  };
}

export default async function PersonPage({ params }: PersonPageProps) {
  const { id } = await params;
  const [person, credits, personal] = await Promise.all([
    getPerson(id),
    getPersonCombinedCredits(id),
    getHomePersonalization(),
  ]);
  if (!person) notFound();
  const showFavorite = Boolean(personal.userId);

  const department = person.known_for_department || "Acting";
  const knownFor = getPersonKnownFor(credits, department, 24);
  const portrait = profileUrl(person.profile_path, "h632");
  const backdrop = pickHeroBackdrop(knownFor);
  const birthday = formatDate(person.birthday);
  const deathday = formatDate(person.deathday);
  const age = ageFromDates(person.birthday, person.deathday);
  const aka = person.also_known_as?.filter(Boolean).slice(0, 8) ?? [];
  const external = person.external_ids;
  const { lead, rest } = splitBio(person.biography ?? "");

  const movieCredits = knownFor.filter((c) => c.media_type === "movie");
  const tvCredits = knownFor.filter((c) => c.media_type === "tv");
  const titleCount = knownFor.length;

  const nameParts = person.name.trim().split(/\s+/);
  const lastName =
    nameParts.length > 1 ? nameParts[nameParts.length - 1]! : null;
  const firstNames =
    nameParts.length > 1 ? nameParts.slice(0, -1).join(" ") : person.name;

  return (
    <SecondaryPageShell footer>
      <div className={cn("w-full pt-3 pb-3 sm:pt-3.5 sm:pb-4", DETAIL_INSET)}>
        <header
          className={cn(
            INSET_STAGE,
            "min-h-[min(52vh,520px)] sm:min-h-[min(54vh,560px)]",
          )}
        >
          {backdrop ? (
            <Image
              src={backdrop}
              alt=""
              fill
              priority
              sizes="100vw"
              className="pointer-events-none object-cover object-[center_20%] opacity-35"
            />
          ) : (
            <div
              aria-hidden
              className="absolute inset-0 bg-[radial-gradient(ellipse_at_82%_28%,color-mix(in_srgb,var(--amber)_14%,transparent),transparent_52%)]"
            />
          )}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-linear-to-t from-background via-background/55 to-transparent"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-linear-to-r from-background/90 via-background/40 to-transparent"
          />
          <div className="film-grain pointer-events-none absolute inset-0" />

          <div className="relative z-10 flex w-full flex-col px-5 pt-5 pb-8 sm:px-8 sm:pt-6 sm:pb-10 lg:px-10 lg:pb-12">
            <Link
              href="/"
              className="inline-flex min-h-9 w-fit items-center gap-2 rounded-full border border-cream/15 bg-black/35 px-3.5 text-xs font-medium text-cream/70 backdrop-blur-md transition-[border-color,color] hover:border-cream/30 hover:text-cream sm:text-sm"
            >
              <ArrowLeft className="size-4" aria-hidden />
              Back to browse
            </Link>

            <div className="mt-8 grid grid-cols-1 items-end gap-7 sm:mt-10 sm:gap-8 lg:grid-cols-[minmax(160px,220px)_minmax(0,1fr)] lg:gap-12">
              <div className="relative mx-auto w-full max-w-[180px] sm:max-w-[200px] lg:mx-0 lg:max-w-none">
                <div className="relative aspect-3/4 overflow-hidden rounded-xl bg-stage shadow-[0_28px_70px_-28px_rgba(0,0,0,0.95)] ring-1 ring-cream/15">
                  {portrait ? (
                    <Image
                      src={portrait}
                      alt={person.name}
                      fill
                      priority
                      sizes="(max-width: 1024px) 200px, 220px"
                      className="object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center font-display text-6xl text-cream/20">
                      {person.name.slice(0, 1)}
                    </div>
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-[0.2em] text-amber uppercase">
                  {department}
                </p>

                <h1
                  aria-label={person.name}
                  className="mt-2 max-w-4xl font-display leading-[0.9] text-balance wrap-break-word text-cream"
                >
                  <span className="block text-3xl text-cream/75 sm:text-4xl md:text-5xl">
                    {firstNames}
                  </span>
                  {lastName ? (
                    <span className="mt-0.5 block text-4xl sm:text-5xl md:text-6xl lg:text-7xl">
                      {lastName}
                    </span>
                  ) : null}
                </h1>

                <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:max-w-xl">
                  {age != null ? (
                    <MetaStat
                      label={deathday ? "Age at death" : "Age"}
                      value={`${age}`}
                      icon={<Cake className="size-3 text-amber" aria-hidden />}
                    />
                  ) : null}
                  {person.place_of_birth ? (
                    <MetaStat
                      label="From"
                      value={
                        person.place_of_birth
                          .split(",")
                          .slice(-2)
                          .join(",")
                          .trim() || person.place_of_birth
                      }
                      icon={
                        <MapPin className="size-3 text-amber" aria-hidden />
                      }
                    />
                  ) : null}
                  {titleCount > 0 ? (
                    <MetaStat
                      label="Known titles"
                      value={String(titleCount)}
                      icon={
                        <Clapperboard
                          className="size-3 text-amber"
                          aria-hidden
                        />
                      }
                    />
                  ) : null}
                </div>

                {(external?.imdb_id ||
                  external?.instagram_id ||
                  external?.twitter_id ||
                  person.homepage) && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {external?.imdb_id ? (
                      <ExternalChip
                        href={`https://www.imdb.com/name/${external.imdb_id}`}
                        label="IMDb"
                      />
                    ) : null}
                    {external?.instagram_id ? (
                      <ExternalChip
                        href={`https://www.instagram.com/${external.instagram_id}`}
                        label="Instagram"
                      />
                    ) : null}
                    {external?.twitter_id ? (
                      <ExternalChip
                        href={`https://x.com/${external.twitter_id}`}
                        label="X"
                      />
                    ) : null}
                    {person.homepage ? (
                      <ExternalChip href={person.homepage} label="Website" />
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
      </div>

      <SecondaryBody className="space-y-10 py-8 sm:space-y-12 sm:py-10 lg:py-12">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <section
            aria-labelledby="bio-heading"
            className="title-detail-card rounded-2xl p-5 sm:rounded-[1.35rem] sm:p-6"
          >
            <p className="text-[10px] font-semibold tracking-[0.2em] text-amber uppercase">
              Life on record
            </p>
            <h2
              id="bio-heading"
              className="mt-1.5 font-display text-2xl tracking-tight text-cream sm:text-3xl"
            >
              Biography
            </h2>

            <p className="mt-5 max-w-3xl text-base leading-7 text-cream/80 sm:text-[17px] sm:leading-8">
              {lead}
            </p>
            {rest ? (
              <div className="mt-4 max-w-3xl space-y-4 text-sm leading-7 text-cream/55 sm:text-[15px] sm:leading-8">
                {rest.split(/\n+/).map((paragraph, i) => (
                  <p key={i} className="whitespace-pre-line">
                    {paragraph}
                  </p>
                ))}
              </div>
            ) : null}
          </section>

          <aside>
            <div className="title-detail-card overflow-hidden rounded-2xl sm:rounded-[1.35rem] lg:sticky lg:top-24">
              <div className="border-b border-cream/10 px-5 py-4 sm:px-6">
                <p className="text-[10px] font-semibold tracking-[0.2em] text-amber uppercase">
                  Profile
                </p>
                <p className="mt-1 font-display text-2xl tracking-tight text-cream">
                  Details
                </p>
              </div>
              <dl className="px-5 py-2 sm:px-6">
                <DetailRow label="Craft" value={department} />
                <DetailRow label="Born" value={birthday} />
                <DetailRow
                  label={deathday ? "Age at death" : "Age"}
                  value={age}
                />
                <DetailRow label="Died" value={deathday} />
                <DetailRow label="Birthplace" value={person.place_of_birth} />
              </dl>
              {aka.length > 0 ? (
                <div className="border-t border-cream/10 px-5 py-4 sm:px-6">
                  <p className="text-[10px] font-semibold tracking-[0.18em] text-cream/40 uppercase">
                    Also known as
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {aka.map((name) => (
                      <li
                        key={name}
                        className="rounded-lg border border-cream/12 bg-cream/[0.03] px-2.5 py-1 text-xs text-cream/70"
                      >
                        {name}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </aside>
        </div>

        {movieCredits.length > 0 ? (
          <KnownForSection
            id="known-movies"
            eyebrow="Cinema"
            title="Films"
            icon={<Clapperboard className="size-3.5" aria-hidden />}
            credits={movieCredits}
            showFavorite={showFavorite}
            favoriteIds={personal.movieFavoriteIds}
          />
        ) : null}

        {tvCredits.length > 0 ? (
          <KnownForSection
            id="known-series"
            eyebrow="Television"
            title="Series"
            icon={<Tv className="size-3.5" aria-hidden />}
            credits={tvCredits}
            showFavorite={showFavorite}
            favoriteIds={personal.tvFavoriteIds}
          />
        ) : null}
      </SecondaryBody>
    </SecondaryPageShell>
  );
}

function KnownForSection({
  id,
  eyebrow,
  title,
  icon,
  credits,
  showFavorite = false,
  favoriteIds = [],
}: {
  id: string;
  eyebrow: string;
  title: string;
  icon: ReactNode;
  credits: TmdbPersonCredit[];
  showFavorite?: boolean;
  favoriteIds?: number[];
}) {
  const favoriteSet = favoriteIds.length > 0 ? new Set(favoriteIds) : null;

  return (
    <section aria-labelledby={id} className="min-w-0 space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-amber uppercase">
            <span className="text-amber">{icon}</span>
            {eyebrow}
          </p>
          <h2
            id={id}
            className="mt-1.5 font-display text-2xl tracking-tight text-cream sm:text-3xl"
          >
            {title}
          </h2>
        </div>
        <span className="mb-1 text-xs tracking-wide text-cream/40">
          {credits.length} titles
        </span>
      </div>

      <HScrollRail
        label={title}
        itemCount={credits.length}
        fadeTone="background"
        controlsTopClassName="top-[38%]"
        showHint={credits.length > 6}
      >
        <ul className="flex gap-3 pb-1 sm:gap-3.5 lg:gap-4">
          {credits.map((credit, i) => {
            const year = creditYear(credit);
            const role = credit.character
              ? `as ${credit.character}`
              : credit.job || null;

            return (
              <li
                key={`${credit.media_type}-${credit.id}`}
                className="min-w-0 shrink-0 grow-0 basis-[9.75rem] sm:basis-44 md:basis-48 lg:basis-52"
              >
                <MovieCard
                  id={credit.id}
                  title={personCreditTitle(credit)}
                  posterPath={credit.poster_path}
                  mediaType={credit.media_type}
                  showTitle
                  showFavorite={showFavorite}
                  initialFavorite={favoriteSet?.has(credit.id) ?? false}
                  priority={i < 4}
                  sizes="(max-width: 640px) 156px, (max-width: 768px) 176px, 208px"
                />
                {role || year ? (
                  <p className="mt-1 line-clamp-2 text-xs leading-snug text-cream/40">
                    {role ? (
                      <span className="text-cream/50">{role}</span>
                    ) : null}
                    {role && year ? (
                      <span className="text-cream/25"> · </span>
                    ) : null}
                    {year ? <span>{year}</span> : null}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </HScrollRail>
    </section>
  );
}
