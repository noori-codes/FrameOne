import {
  type WatchedRange,
  watchedListHref,
} from "@/components/watched-range-nav";
import {
  ShelfFilterChip,
  ShelfFilterGroup,
} from "@/components/shelf-filter-chip";

export type WatchedSort = "recent" | "title";

const SORTS: { id: WatchedSort; label: string }[] = [
  { id: "recent", label: "Recent" },
  { id: "title", label: "A–Z" },
];

export function parseWatchedSort(
  raw: string | undefined | null,
): WatchedSort {
  if (raw === "title" || raw === "recent") return raw;
  return "recent";
}

type WatchedSortNavProps = {
  active: WatchedSort;
  range?: WatchedRange;
};

export function WatchedSortNav({
  active,
  range = "all",
}: WatchedSortNavProps) {
  return (
    <ShelfFilterGroup label="Sort watched">
      {SORTS.map((sort) => (
        <ShelfFilterChip
          key={sort.id}
          href={watchedListHref(sort.id, range)}
          active={sort.id === active}
        >
          {sort.label}
        </ShelfFilterChip>
      ))}
    </ShelfFilterGroup>
  );
}
