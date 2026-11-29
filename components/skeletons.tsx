import {
  DETAIL_INSET,
  GENRE_MOSAIC_GRID,
  PAGE_GUTTER,
  SHELF_POSTER_GRID,
} from "@/lib/layout";
import { cn } from "@/lib/utils";

export { PAGE_GUTTER, DETAIL_INSET };

/** Pulsing block — cream tint so it reads on both background and stage. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "animate-pulse rounded-lg bg-cream/[0.09]",
        className,
      )}
    />
  );
}

const MOVIE_GRID_CLASS = SHELF_POSTER_GRID;

const DETAIL_CARD =
  "title-detail-card space-y-4 rounded-2xl p-5 sm:rounded-[1.35rem] sm:p-6";

const POSTER_ROW_ITEM =
  "min-w-0 shrink-0 grow-0 basis-[9.75rem] sm:basis-48 md:basis-56 lg:basis-[15.5rem] xl:basis-[17rem]";

export function MoviePosterSkeleton({ className }: { className?: string }) {
  return (
    <Skeleton className={cn("aspect-2/3 w-full rounded-xl", className)} />
  );
}

/** Poster-shaped placeholders in a grid (browse, search, watchlist). */
export function MovieGridSkeleton({
  count = 12,
  className,
  showTitle = true,
}: {
  count?: number;
  className?: string;
  showTitle?: boolean;
}) {
  return (
    <ul className={cn(MOVIE_GRID_CLASS, className)}>
      {Array.from({ length: count }).map((_, i) => (
        <li key={i}>
          <MoviePosterSkeleton />
          {showTitle ? (
            <Skeleton className="mt-2.5 h-3.5 w-[72%]" />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** One horizontal row of posters — mirrors live MovieRow sizing. */
export function MovieRowSkeleton() {
  return (
    <section className="space-y-4 sm:space-y-5">
      <div className={cn("flex items-end justify-between gap-3", PAGE_GUTTER)}>
        <div className="min-w-0">
          <Skeleton className="h-8 w-44 rounded-sm sm:h-10 sm:w-64" />
          <Skeleton className="mt-2 h-3.5 w-36 sm:w-48" />
        </div>
      </div>
      <div className={cn("overflow-hidden pt-1 pb-5", PAGE_GUTTER)}>
        <ul className="flex gap-3 sm:gap-3.5 lg:gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <li key={i} className={POSTER_ROW_ITEM}>
              <MoviePosterSkeleton />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Wide backdrop tiles — mirrors landscape MovieRow. */
export function LandscapeRowSkeleton() {
  return (
    <section className="space-y-4 sm:space-y-5">
      <div className={PAGE_GUTTER}>
        <Skeleton className="h-8 w-52 rounded-sm sm:h-10 sm:w-72" />
        <Skeleton className="mt-2 h-3.5 w-40 sm:w-56" />
      </div>
      <div className={cn("overflow-hidden pt-1 pb-5", PAGE_GUTTER)}>
        <ul className="flex gap-3 sm:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <li
              key={i}
              className="min-w-0 shrink-0 grow-0 basis-[min(85vw,22rem)] sm:basis-[28rem] md:basis-[30rem] lg:basis-[32rem]"
            >
              <Skeleton className="aspect-video w-full rounded-xl" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function HomeHeroSkeleton() {
  return (
    <section className="w-full px-4 pt-[calc(3.5rem+0.75rem)] pb-4 sm:px-5 sm:pt-[calc(4rem+1rem)] sm:pb-5 lg:px-6 lg:pb-6">
      <div className="relative flex min-h-[min(78dvh,820px)] flex-col overflow-hidden rounded-[1.5rem] bg-stage shadow-[0_32px_80px_-40px_rgba(0,0,0,0.9)] ring-1 ring-cream/10 sm:rounded-[1.75rem]">
        <Skeleton className="absolute inset-0 rounded-[inherit] bg-cream/[0.06]" />
        <div
          aria-hidden
          className="absolute inset-0 bg-linear-to-t from-background via-background/45 to-transparent"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-linear-to-r from-background/90 via-background/45 to-transparent"
        />
        <div className="relative z-10 mt-auto flex w-full flex-col px-5 pt-24 pb-10 sm:px-8 sm:pb-11 lg:px-10 lg:pb-12">
          <div className="w-full min-w-0 max-w-2xl">
            <Skeleton className="h-7 w-28 rounded-full" />
            <Skeleton className="mt-5 h-14 w-[90%] max-w-xl rounded-sm sm:h-20 sm:w-full" />
            <Skeleton className="mt-3 h-10 w-[70%] max-w-md rounded-sm sm:h-14" />
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Skeleton className="h-6 w-12 rounded-md" />
              <Skeleton className="h-4 w-28 rounded-sm" />
            </div>
            <Skeleton className="mt-4 h-4 w-full max-w-lg" />
            <Skeleton className="mt-2 h-4 w-[80%] max-w-md" />
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Skeleton className="h-11 w-32 rounded-lg" />
              <Skeleton className="h-11 w-36 rounded-lg" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function EndlessFeedSkeleton() {
  return (
    <section className="border-t border-cream/10 pt-12 sm:pt-16">
      <div className={cn("w-full", PAGE_GUTTER)}>
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-10 w-56" />
        <MovieGridSkeleton count={12} className="mt-10" showTitle={false} />
      </div>
    </section>
  );
}

/** Favorites / watchlist / watched list headers + grid. */
export function ListPageSkeleton({
  label = "Loading list",
  showFeatured = true,
}: {
  label?: string;
  showFeatured?: boolean;
}) {
  return (
    <main
      className="relative flex min-h-dvh w-full flex-1 flex-col bg-background"
      aria-busy
      aria-label={label}
    >
      <div className={cn("w-full pt-3 pb-3 sm:pt-3.5 sm:pb-4", DETAIL_INSET)}>
        <div className="relative flex min-h-[min(40vh,360px)] flex-col overflow-hidden rounded-[1.5rem] bg-stage ring-1 ring-cream/10 sm:rounded-[1.75rem]">
          <div className="relative z-10 mt-auto flex w-full flex-col gap-6 px-5 pb-7 pt-16 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:pb-9 lg:px-10">
            <div>
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-2 h-12 w-48 sm:h-14 sm:w-64" />
              <div className="mt-5 flex gap-4">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-4 w-16" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-9 w-44 rounded-full" />
              <Skeleton className="h-9 w-40 rounded-full" />
            </div>
          </div>
        </div>
      </div>

      <div className={cn("w-full py-8 sm:py-10", PAGE_GUTTER)}>
        {showFeatured ? (
          <Skeleton className="mb-10 h-56 w-full rounded-[1.35rem] sm:h-64 sm:rounded-[1.5rem]" />
        ) : null}
        <MovieGridSkeleton count={12} showTitle={false} />
      </div>
    </main>
  );
}

/** @deprecated Prefer ListPageSkeleton — kept for any leftover imports. */
export function ListPageHeaderSkeleton() {
  return (
    <div className="border-b border-cream/8 bg-stage/30">
      <div className={cn("w-full py-10 sm:py-12", PAGE_GUTTER)}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Skeleton className="h-10 w-48 sm:h-14 sm:w-64" />
            <Skeleton className="mt-3 h-4 w-56" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Browse / genre collection pages (cinematic hero + grid). */
export function CollectionPageSkeleton({
  genreChips = false,
}: {
  genreChips?: boolean;
}) {
  return (
    <main
      className="relative flex min-h-dvh w-full flex-1 flex-col"
      aria-busy
      aria-label="Loading collection"
    >
      <section className="relative isolate overflow-hidden border-b border-cream/8 bg-stage">
        <div
          className={cn(
            "grid min-h-[min(52vh,420px)] w-full grid-cols-1 items-end gap-8 pb-10 pt-8 sm:min-h-[min(48vh,460px)] sm:pb-12 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(200px,14vw)] lg:items-center lg:py-14",
            PAGE_GUTTER,
          )}
        >
          <div className="relative z-10 max-w-3xl">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-6 h-16 w-full max-w-lg rounded-sm sm:mt-8 sm:h-24" />
            <Skeleton className="mt-5 h-4 w-full max-w-md" />
            <div className="mt-6 flex flex-wrap gap-3">
              <Skeleton className="h-8 w-28 rounded-full" />
              <Skeleton className="h-8 w-24 rounded-full" />
            </div>
          </div>
          <Skeleton className="hidden aspect-2/3 w-full justify-self-end rounded-xl lg:block" />
        </div>
      </section>

      <section className="border-b border-cream/8 bg-background/80">
        <div
          className={cn(
            "flex w-full flex-col gap-3 py-3.5 sm:py-4",
            PAGE_GUTTER,
          )}
        >
          {genreChips ? (
            <div className="flex gap-1.5 overflow-hidden">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-20 shrink-0 rounded-full" />
              ))}
            </div>
          ) : null}
          <div className="flex justify-end">
            <Skeleton className="h-9 w-56 rounded-full" />
          </div>
        </div>
      </section>

      <section className={cn("w-full flex-1 py-8 sm:py-10", PAGE_GUTTER)}>
        <MovieGridSkeleton count={12} />
      </section>
    </main>
  );
}

function DetailBoxSkeleton({
  className,
  lines = 3,
}: {
  className?: string;
  lines?: number;
}) {
  return (
    <div className={cn(DETAIL_CARD, className)}>
      <Skeleton className="h-3 w-16 rounded-sm" />
      <Skeleton className="h-7 w-32 rounded-sm" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn(
            "h-4 rounded-sm",
            i === lines - 1 ? "w-[62%]" : "w-full",
          )}
        />
      ))}
    </div>
  );
}

/** Movie / TV title detail shell — mirrors inset hero + bento cards. */
export function TitleDetailSkeleton({
  label = "Loading title",
  showCollectionRow = false,
}: {
  label?: string;
  showCollectionRow?: boolean;
}) {
  return (
    <main
      className="flex min-h-dvh w-full flex-1 flex-col"
      aria-busy
      aria-label={label}
    >
      <div
        className={cn(
          "w-full pt-3 pb-4 sm:pt-3.5 sm:pb-5 lg:pb-6",
          DETAIL_INSET,
        )}
      >
        <section className="movie-detail-hero relative isolate flex flex-col overflow-hidden rounded-[1.5rem] bg-stage shadow-[0_32px_80px_-40px_rgba(0,0,0,0.9)] ring-1 ring-cream/10 sm:rounded-[1.75rem]">
          <div
            aria-hidden
            className="absolute inset-0 bg-linear-to-r from-background/90 via-background/60 to-background/30"
          />
          <div className="relative z-10 mx-auto flex w-full flex-1 flex-col px-5 pb-8 pt-5 sm:px-8 sm:pb-10 lg:px-10 lg:pb-12">
            <Skeleton className="h-10 w-28 rounded-full" />
            <div className="mt-auto grid grid-cols-1 items-end gap-7 pt-8 sm:gap-10 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-12 lg:pt-12 xl:grid-cols-[minmax(0,1fr)_300px]">
              <div className="min-w-0 space-y-4">
                <Skeleton className="aspect-2/3 w-[5.5rem] rounded-xl sm:w-28 lg:hidden" />
                <Skeleton className="h-7 w-24 rounded-full" />
                <Skeleton className="h-14 w-full max-w-3xl rounded-sm sm:h-20" />
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <Skeleton className="h-6 w-12 rounded-md" />
                  <Skeleton className="h-6 w-14 rounded-md" />
                  <Skeleton className="h-6 w-16 rounded-md" />
                  <Skeleton className="h-6 w-20 rounded-md" />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Skeleton className="h-8 w-20 rounded-full" />
                  <Skeleton className="h-8 w-24 rounded-full" />
                  <Skeleton className="h-8 w-16 rounded-full" />
                </div>
                <div className="space-y-2 pt-1">
                  <Skeleton className="h-4 w-full max-w-2xl rounded-sm" />
                  <Skeleton className="h-4 w-[82%] max-w-xl rounded-sm" />
                  <Skeleton className="h-4 w-[64%] max-w-lg rounded-sm" />
                </div>
                <div className="flex flex-wrap gap-2.5 pt-2">
                  <Skeleton className="h-11 w-40 rounded-lg" />
                  <Skeleton className="h-11 w-28 rounded-lg" />
                  <Skeleton className="h-11 w-28 rounded-lg" />
                </div>
              </div>
              <Skeleton className="hidden aspect-2/3 w-full rounded-2xl lg:block" />
            </div>
          </div>
        </section>

        <div className="mt-3 grid gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-12">
          <DetailBoxSkeleton className="lg:col-span-7" lines={4} />
          <DetailBoxSkeleton className="lg:col-span-5" lines={2} />
          <DetailBoxSkeleton className="lg:col-span-4" lines={5} />
          <DetailBoxSkeleton className="lg:col-span-4" lines={5} />
          <DetailBoxSkeleton className="lg:col-span-4" lines={3} />
        </div>
      </div>

      <div
        className={cn(
          "flex flex-col gap-3 pt-3 pb-14 sm:gap-4 sm:pt-4 sm:pb-20",
          DETAIL_INSET,
        )}
      >
        <div className={DETAIL_CARD}>
          <div className="flex items-end justify-between gap-3">
            <div>
              <Skeleton className="h-3 w-20 rounded-sm" />
              <Skeleton className="mt-1.5 h-7 w-24 rounded-sm" />
            </div>
            <Skeleton className="h-3 w-16 rounded-sm" />
          </div>
          <div className="flex gap-3 overflow-hidden sm:gap-3.5">
            {Array.from({ length: 7 }).map((_, i) => (
              <div
                key={i}
                className="w-[6.75rem] shrink-0 space-y-2 sm:w-[7.75rem]"
              >
                <Skeleton className="aspect-2/3 w-full rounded-xl" />
                <Skeleton className="h-3.5 w-[80%]" />
                <Skeleton className="h-3 w-[60%]" />
              </div>
            ))}
          </div>
        </div>

        <div className={DETAIL_CARD}>
          <div>
            <Skeleton className="h-3 w-24 rounded-sm" />
            <Skeleton className="mt-1.5 h-7 w-40 rounded-sm" />
          </div>
          <Skeleton className="h-3 w-14 rounded-sm" />
          <div className="flex gap-3 overflow-hidden sm:gap-3.5">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton
                key={i}
                className="aspect-video w-[14.5rem] shrink-0 rounded-xl sm:w-[16rem]"
              />
            ))}
          </div>
          <Skeleton className="h-3 w-14 rounded-sm" />
          <div className="flex gap-3 overflow-hidden">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton
                key={i}
                className="aspect-video w-[12.5rem] shrink-0 rounded-xl sm:w-52"
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-12 pb-14 sm:gap-16 sm:pb-20">
        {showCollectionRow ? <MovieRowSkeleton /> : null}
        <MovieRowSkeleton />
      </div>
    </main>
  );
}

export function SearchPageSkeleton() {
  return (
    <main
      className="relative flex min-h-dvh w-full flex-1 flex-col bg-background"
      aria-busy
      aria-label="Loading search"
    >
      <div className={cn("w-full pt-3 pb-3 sm:pt-3.5 sm:pb-4", DETAIL_INSET)}>
        <div className="relative flex min-h-[min(42vh,380px)] flex-col overflow-hidden rounded-[1.5rem] bg-stage ring-1 ring-cream/10 sm:rounded-[1.75rem]">
          <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col px-5 pt-14 pb-8 sm:px-8 sm:pt-16 sm:pb-10 lg:px-10">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-2 h-12 w-40 sm:h-14 sm:w-48" />
            <Skeleton className="mt-6 h-12 w-full rounded-full sm:h-14" />
            <div className="mt-5 flex gap-2 overflow-hidden">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-20 shrink-0 rounded-full" />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className={cn("w-full space-y-12 py-8 sm:py-10", PAGE_GUTTER)}>
        <Skeleton className="h-56 w-full rounded-[1.35rem] sm:h-64 sm:rounded-[1.5rem]" />
        <div>
          <Skeleton className="h-3 w-16" />
          <Skeleton className="mt-2 h-9 w-52" />
          <div className="mt-6 flex gap-3 overflow-hidden">
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton
                key={i}
                className="aspect-2/3 w-[9.5rem] shrink-0 rounded-xl sm:w-44"
              />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

export function ProfilePageSkeleton() {
  return (
    <main
      className="relative flex min-h-dvh flex-1 flex-col overflow-x-hidden bg-background"
      aria-busy
      aria-label="Loading account"
    >
      <div className={cn("w-full pt-3 pb-3 sm:pt-3.5 sm:pb-4", DETAIL_INSET)}>
        <div className="relative flex min-h-[min(48vh,440px)] flex-col overflow-hidden rounded-[1.5rem] bg-stage ring-1 ring-cream/10 sm:rounded-[1.75rem]">
          <div className="relative z-10 flex w-full flex-col px-5 pt-10 pb-8 sm:px-8 sm:pt-12 sm:pb-10 lg:px-10">
            <Skeleton className="mx-auto h-3 w-28 lg:mx-0" />
            <div className="mt-8 flex flex-col items-center gap-8 lg:flex-row lg:gap-12">
              <Skeleton className="size-32 shrink-0 rounded-full sm:size-40 lg:size-44" />
              <div className="flex w-full flex-col items-center gap-4 lg:items-start">
                <Skeleton className="h-12 w-56 sm:h-14 sm:w-72" />
                <Skeleton className="h-4 w-64 max-w-full" />
                <div className="flex gap-3">
                  <Skeleton className="h-20 w-28 rounded-2xl" />
                  <Skeleton className="h-20 w-28 rounded-2xl" />
                  <Skeleton className="h-20 w-28 rounded-2xl" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={cn("space-y-12 py-10", PAGE_GUTTER)}>
        {Array.from({ length: 2 }, (_, section) => (
          <div key={section} className="space-y-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <Skeleton className="h-8 w-36" />
                <Skeleton className="mt-2 h-4 w-20" />
              </div>
              <Skeleton className="h-4 w-16" />
            </div>
            <ul className="flex gap-3 overflow-hidden sm:gap-3.5">
              {Array.from({ length: 7 }, (_, i) => (
                <li key={i} className={POSTER_ROW_ITEM}>
                  <MoviePosterSkeleton />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className={cn("py-10", PAGE_GUTTER)}>
        <Skeleton className="h-16 w-full rounded-[1.35rem]" />
      </div>
    </main>
  );
}

export function GenresIndexSkeleton() {
  return (
    <main
      className="relative flex min-h-dvh w-full flex-1 flex-col bg-background"
      aria-busy
      aria-label="Loading genres"
    >
      <div className={cn("w-full pt-3 pb-3 sm:pt-3.5 sm:pb-4", DETAIL_INSET)}>
        <div className="relative flex min-h-[min(40vh,360px)] flex-col overflow-hidden rounded-[1.5rem] bg-stage ring-1 ring-cream/10 sm:rounded-[1.75rem]">
          <div className="relative z-10 mt-auto px-5 pb-7 pt-16 sm:px-8 sm:pb-9 lg:px-10">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-3 h-12 w-48 sm:h-14 sm:w-64" />
            <Skeleton className="mt-4 h-4 w-full max-w-md" />
          </div>
        </div>
      </div>
      <div className={cn("w-full flex-1 py-6 sm:py-8", PAGE_GUTTER)}>
        <ul className={GENRE_MOSAIC_GRID}>
          {Array.from({ length: 18 }).map((_, i) => (
            <li key={i}>
              <Skeleton className="aspect-3/4 w-full rounded-xl" />
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

export function GenreDetailSkeleton() {
  return (
    <main
      className="relative flex min-h-dvh w-full flex-1 flex-col bg-background"
      aria-busy
      aria-label="Loading genre"
    >
      <header
        className={cn("border-b border-cream/8 pt-6 pb-5 lg:hidden", PAGE_GUTTER)}
      >
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-4 h-12 w-48" />
        <Skeleton className="mt-3 h-4 w-full max-w-md" />
      </header>

      <div className="grid w-full flex-1 lg:grid-cols-[minmax(280px,22rem)_minmax(0,1fr)]">
        <aside className="relative hidden overflow-hidden border-r border-cream/8 lg:block">
          <div className="sticky top-16 flex h-[calc(100dvh-4rem)] flex-col px-6 py-8 xl:px-8">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-8 h-14 w-40" />
            <Skeleton className="mt-4 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-48" />
            <Skeleton className="mt-6 h-14 w-full rounded-xl" />
            <Skeleton className="mt-6 h-9 w-full rounded-full" />
            <div className="mt-5 space-y-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full rounded-xl" />
              ))}
            </div>
          </div>
        </aside>
        <section className={cn("py-7 sm:py-8", PAGE_GUTTER)}>
          <Skeleton className="mb-7 h-4 w-40" />
          <MovieGridSkeleton count={10} showTitle={false} />
        </section>
      </div>
    </main>
  );
}

export function PersonPageSkeleton() {
  return (
    <main
      className="flex min-h-dvh flex-1 flex-col"
      aria-busy
      aria-label="Loading person"
    >
      <section className="relative isolate flex min-h-0 flex-col overflow-hidden border-b border-cream/10 bg-stage">
        <div
          className={cn(
            "relative mx-auto flex w-full flex-col pb-6 pt-14 sm:pb-8 sm:pt-16 lg:pb-10 lg:pt-20",
            PAGE_GUTTER,
          )}
        >
          <Skeleton className="h-10 w-28 rounded-full" />
          <div className="mt-6 grid grid-cols-1 items-center gap-6 sm:mt-8 sm:gap-8 lg:grid-cols-[minmax(160px,220px)_minmax(0,1fr)] lg:gap-12">
            <Skeleton className="mx-auto aspect-3/4 w-full max-w-[180px] rounded-xl sm:max-w-[200px] lg:mx-0 lg:max-w-none" />
            <div className="min-w-0 space-y-3">
              <Skeleton className="h-7 w-28 rounded-full" />
              <Skeleton className="h-12 w-[66%] max-w-md sm:h-16" />
              <Skeleton className="h-10 w-[50%] max-w-sm" />
              <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-3">
                <Skeleton className="h-14 rounded-xl" />
                <Skeleton className="h-14 rounded-xl" />
                <Skeleton className="h-14 rounded-xl" />
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Skeleton className="h-10 w-20 rounded-full" />
                <Skeleton className="h-10 w-24 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div
        className={cn(
          "relative mx-auto w-full py-12 sm:py-16 lg:py-20",
          PAGE_GUTTER,
        )}
      >
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16 xl:gap-20">
          <div className="min-w-0 space-y-16">
            <div>
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-2 h-10 w-48" />
              <Skeleton className="mt-8 h-8 w-full max-w-3xl" />
              <Skeleton className="mt-4 h-4 w-full max-w-2xl" />
              <Skeleton className="mt-2 h-4 w-[66%] max-w-xl" />
            </div>
            <div>
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-2 h-10 w-40" />
              <MovieGridSkeleton count={12} className="mt-8" />
            </div>
          </div>
          <div className="hidden space-y-4 border-l border-cream/10 pl-8 lg:block">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-[80%]" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      </div>
    </main>
  );
}
