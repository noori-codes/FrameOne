import { Skeleton } from "@/components/skeletons";
import { DETAIL_INSET, PAGE_GUTTER } from "@/lib/layout";
import { cn } from "@/lib/utils";

export default function StatsLoading() {
  return (
    <main
      className="relative flex min-h-dvh w-full flex-1 flex-col overflow-x-hidden bg-background"
      aria-busy
      aria-label="Loading stats"
    >
      <div className={cn("w-full pt-3 pb-3 sm:pt-3.5 sm:pb-4", DETAIL_INSET)}>
        <div className="relative flex min-h-[min(40vh,360px)] flex-col overflow-hidden rounded-[1.5rem] bg-stage ring-1 ring-cream/10 sm:rounded-[1.75rem]">
          <div className="relative z-10 mt-auto flex w-full flex-col gap-6 px-5 pb-7 pt-16 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:pb-9 lg:px-10">
            <div>
              <Skeleton className="h-3 w-36" />
              <Skeleton className="mt-2 h-12 w-40 sm:h-14 sm:w-52" />
              <Skeleton className="mt-4 h-4 w-full max-w-xl" />
            </div>
            <Skeleton className="h-11 w-36 rounded-full" />
          </div>
        </div>
      </div>

      <div
        className={cn(
          "relative w-full flex-1 space-y-6 py-8 sm:space-y-8 sm:py-10",
          PAGE_GUTTER,
        )}
      >
        <div>
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-2 h-8 w-56" />
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton
                key={i}
                className="min-h-[7.5rem] w-full rounded-2xl sm:min-h-[8.5rem]"
              />
            ))}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 w-full rounded-[1.35rem]" />
          <Skeleton className="h-72 w-full rounded-[1.35rem]" />
        </div>
        <Skeleton className="h-56 w-full rounded-[1.35rem]" />
      </div>
    </main>
  );
}
