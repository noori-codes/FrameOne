import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ChartColumn, Lock, LogOut } from "lucide-react";
import { auth, signOut } from "@/auth";
import {
  AvatarForm,
  ChangePasswordForm,
  UpdateNameForm,
} from "@/components/profile-forms";
import { ListHeaderMosaic } from "@/components/list-header-mosaic";
import { ProfileActivityFeed } from "@/components/profile-activity-feed";
import { ProfileShelfStrip } from "@/components/profile-shelf-strip";
import {
  SecondaryBody,
  SecondaryPageShell,
} from "@/components/secondary-page-shell";
import { DETAIL_INSET, INSET_STAGE, PAGE_GUTTER } from "@/lib/layout";
import { LIST_FAVORITE, LIST_WATCHED, LIST_WATCHLIST } from "@/lib/lists";
import { getProfileActivity } from "@/lib/profile-activity";
import { prisma } from "@/lib/prisma";
import { posterUrl } from "@/lib/tmdb";
import { cn } from "@/lib/utils";

function SettingsPanel({
  eyebrow,
  title,
  description,
  icon,
  children,
  className = "",
}: {
  eyebrow: string;
  title: string;
  description?: string;
  icon: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "title-detail-card overflow-hidden rounded-2xl sm:rounded-[1.35rem]",
        className,
      )}
    >
      <div className="flex items-start gap-3.5 border-b border-cream/8 px-5 py-5 sm:px-6">
        <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-cream/12 bg-cream/[0.04] text-cream/70">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-[0.2em] text-amber uppercase">
            {eyebrow}
          </p>
          <h2 className="mt-1 font-display text-2xl tracking-tight text-cream sm:text-3xl">
            {title}
          </h2>
          {description ? (
            <p className="mt-1.5 text-sm leading-relaxed text-cream/50">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      <div className="px-5 py-5 sm:px-6 sm:py-6">{children}</div>
    </section>
  );
}

function StatChip({
  href,
  label,
  value,
  icon,
}: {
  href?: string;
  label: string;
  value: ReactNode;
  icon?: ReactNode;
}) {
  const inner = (
    <>
      <dt className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] text-cream/40 uppercase">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 font-display text-3xl tracking-tight text-cream tabular-nums transition-colors group-hover:text-amber">
        {value}
      </dd>
    </>
  );

  const className =
    "title-detail-card group min-w-[6.5rem] rounded-2xl px-4 py-3 text-left transition-[border-color] hover:border-cream/20";

  if (href) {
    return (
      <Link href={href} className={className}>
        {inner}
      </Link>
    );
  }

  return <div className={className}>{inner}</div>;
}

export default async function ProfilePage() {
  let session;
  try {
    session = await auth();
  } catch {
    redirect("/signin");
  }
  if (!session?.user?.id) redirect("/signin");

  const userId = session.user.id;

  let user: {
    email: string;
    name: string | null;
    image: string | null;
    createdAt: Date;
  } | null = null;

  try {
    user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true, image: true, createdAt: true },
    });
  } catch (err) {
    console.error("Profile DB error:", err);
    redirect("/signin");
  }

  if (!user) {
    await signOut({ redirectTo: "/signup" });
  }

  let image = user!.image;
  if (image && !image.startsWith("/api/avatars/")) {
    image = `/api/avatars/${userId}?v=${Date.now()}`;
    await prisma.user
      .update({
        where: { id: userId },
        data: { image },
      })
      .catch(() => undefined);
  }

  const [
    favorites,
    watchlist,
    watched,
    ratedCount,
    favoriteCount,
    watchlistCount,
    watchedCount,
    activity,
  ] = await Promise.all([
    prisma.favorite.findMany({
      where: { userId, listType: LIST_FAVORITE },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: {
        id: true,
        movieId: true,
        title: true,
        posterPath: true,
        mediaType: true,
      },
    }),
    prisma.favorite.findMany({
      where: { userId, listType: LIST_WATCHLIST },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: {
        id: true,
        movieId: true,
        title: true,
        posterPath: true,
        mediaType: true,
      },
    }),
    prisma.favorite.findMany({
      where: { userId, listType: LIST_WATCHED },
      orderBy: [{ watchedAt: "desc" }, { createdAt: "desc" }],
      take: 12,
      select: {
        id: true,
        movieId: true,
        title: true,
        posterPath: true,
        mediaType: true,
      },
    }),
    prisma.favorite.count({
      where: {
        userId,
        listType: LIST_FAVORITE,
        rating: { not: null },
      },
    }),
    prisma.favorite.count({
      where: { userId, listType: LIST_FAVORITE },
    }),
    prisma.favorite.count({
      where: { userId, listType: LIST_WATCHLIST },
    }),
    prisma.favorite.count({
      where: { userId, listType: LIST_WATCHED },
    }),
    getProfileActivity(userId),
  ]);

  const mosaic = [...favorites, ...watchlist, ...watched]
    .filter((item) => item.posterPath)
    .slice(0, 6)
    .map((item) => posterUrl(item.posterPath, "w500"))
    .filter((src): src is string => Boolean(src));

  const memberSince = user!.createdAt.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
  });

  const toShelf = (
    rows: {
      id: string;
      movieId: number;
      title: string;
      posterPath: string | null;
      mediaType: string;
    }[],
  ) =>
    rows.map((row) => ({
      id: row.id,
      movieId: row.movieId,
      title: row.title,
      posterPath: row.posterPath,
      mediaType: (row.mediaType === "tv" ? "tv" : "movie") as "tv" | "movie",
    }));

  return (
    <SecondaryPageShell footer className="overflow-x-hidden">
      <div className={cn("w-full pt-3 pb-3 sm:pt-3.5 sm:pb-4", DETAIL_INSET)}>
        <header
          className={cn(
            INSET_STAGE,
            "min-h-[min(48vh,440px)] sm:min-h-[min(50vh,480px)]",
          )}
        >
          {mosaic.length > 0 ? (
            <ListHeaderMosaic sources={mosaic} inset />
          ) : (
            <div
              aria-hidden
              className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,color-mix(in_srgb,var(--amber)_14%,transparent),transparent_52%)]"
            />
          )}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-linear-to-t from-background via-background/55 to-transparent"
          />
          <div className="film-grain pointer-events-none absolute inset-0" />

          <div className="relative z-10 flex w-full flex-col px-5 pt-10 pb-8 sm:px-8 sm:pt-12 sm:pb-10 lg:px-10 lg:pb-12">
            <p className="text-center text-[10px] font-semibold tracking-[0.2em] text-amber uppercase lg:text-left">
              Your FrameOne
            </p>

            <div className="mt-8 flex flex-col items-center gap-8 lg:mt-10 lg:flex-row lg:items-center lg:gap-12 xl:gap-16">
              <AvatarForm
                name={user!.name}
                email={user!.email}
                image={image}
              />

              <div className="min-w-0 flex-1 space-y-5 text-center lg:text-left">
                <UpdateNameForm defaultName={user!.name ?? ""} />

                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-cream/50 lg:justify-start">
                  <span className="break-all">{user!.email}</span>
                  <span className="hidden text-cream/25 sm:inline" aria-hidden>
                    ·
                  </span>
                  <span>Member since {memberSince}</span>
                </div>

                <dl className="flex flex-wrap justify-center gap-3 sm:gap-4 lg:justify-start">
                  <StatChip
                    href="/favorites"
                    label="Favorites"
                    value={favoriteCount}
                  />
                  <StatChip
                    href="/watchlist"
                    label="Watchlist"
                    value={watchlistCount}
                  />
                  <StatChip
                    href="/watched"
                    label="Watched"
                    value={watchedCount}
                  />
                  <StatChip label="Rated" value={ratedCount} />
                  <StatChip
                    href="/stats"
                    label="Stats"
                    value="Year"
                    icon={
                      <ChartColumn
                        className="size-3 text-amber/80"
                        aria-hidden
                      />
                    }
                  />
                </dl>
              </div>
            </div>
          </div>
        </header>
      </div>

      <SecondaryBody className="space-y-12 sm:space-y-14">
        <ProfileShelfStrip
          title="Favorites"
          href="/favorites"
          count={favoriteCount}
          emptyLabel="No favorites yet"
          items={toShelf(favorites)}
        />
        <ProfileShelfStrip
          title="Watchlist"
          href="/watchlist"
          count={watchlistCount}
          emptyLabel="Watchlist is empty"
          items={toShelf(watchlist)}
        />
        <ProfileShelfStrip
          title="Watched"
          href="/watched"
          count={watchedCount}
          emptyLabel="Nothing logged yet"
          items={toShelf(watched)}
        />
        <ProfileActivityFeed items={activity} />
      </SecondaryBody>

      <div className={cn("relative w-full py-8 sm:py-10", PAGE_GUTTER)}>
        <details className="title-detail-card group rounded-2xl open:border-cream/15 sm:rounded-[1.35rem]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 sm:px-6 [&::-webkit-details-marker]:hidden">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.2em] text-cream/40 uppercase">
                Account
              </p>
              <p className="mt-1 text-sm text-cream/65">Password & sign out</p>
            </div>
            <span className="text-xs tracking-wide text-cream/35 uppercase transition-colors group-open:text-amber">
              Settings
            </span>
          </summary>
          <div className="border-t border-cream/8 px-5 py-5 sm:px-6 sm:py-6">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
              <SettingsPanel
                eyebrow="Security"
                title="Password"
                description="Keep your seat locked. Minimum 6 characters."
                icon={<Lock className="size-4" aria-hidden />}
              >
                <ChangePasswordForm />
              </SettingsPanel>

              <SettingsPanel
                eyebrow="Session"
                title="Sign out"
                description="End this session on this device. Your lists stay saved."
                icon={<LogOut className="size-4" aria-hidden />}
              >
                <form
                  action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/" });
                  }}
                >
                  <button
                    type="submit"
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-cream/15 bg-black/30 px-5 text-sm text-cream/75 transition-colors hover:border-red-400/45 hover:bg-red-500/10 hover:text-red-300 sm:w-fit"
                  >
                    <LogOut className="size-4" aria-hidden />
                    Sign out of FrameOne
                  </button>
                </form>
              </SettingsPanel>
            </div>
          </div>
        </details>
      </div>
    </SecondaryPageShell>
  );
}
