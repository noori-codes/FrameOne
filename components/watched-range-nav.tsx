import {
  ShelfFilterChip,
  ShelfFilterGroup,
} from "@/components/shelf-filter-chip";

export type WatchedRange = "all" | "week" | "month";
export type WatchedListSort = "recent" | "title";

const RANGES: { id: WatchedRange; label: string }[] = [
  { id: "all", label: "All" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
];

export function parseWatchedRange(
  raw: string | undefined | null,
): WatchedRange {
  if (raw === "week" || raw === "month" || raw === "all") return raw;
  return "all";
}

/** Inclusive lower bound for diary range filters (local calendar). */
export function watchedRangeStart(range: WatchedRange): Date | null {
  if (range === "all") return null;
  const now = new Date();
  if (range === "week") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);
    return start;
  }
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export function watchedListHref(
  sort: WatchedListSort,
  range: WatchedRange,
) {
  const params = new URLSearchParams();
  if (sort !== "recent") params.set("sort", sort);
  if (range !== "all") params.set("range", range);
  const q = params.toString();
  return q ? `/watched?${q}` : "/watched";
}

type WatchedRangeNavProps = {
  active: WatchedRange;
  sort: WatchedListSort;
};

export function WatchedRangeNav({ active, sort }: WatchedRangeNavProps) {
  return (
    <ShelfFilterGroup label="Diary range">
      {RANGES.map((range) => (
        <ShelfFilterChip
          key={range.id}
          href={watchedListHref(sort, range.id)}
          active={range.id === active}
        >
          {range.label}
        </ShelfFilterChip>
      ))}
    </ShelfFilterGroup>
  );
}
