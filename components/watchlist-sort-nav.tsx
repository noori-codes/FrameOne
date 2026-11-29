import {
  ShelfFilterChip,
  ShelfFilterGroup,
} from "@/components/shelf-filter-chip";

export type WatchlistSort = "recent" | "title";

const SORTS: { id: WatchlistSort; label: string }[] = [
  { id: "recent", label: "Recent" },
  { id: "title", label: "A–Z" },
];

export function parseWatchlistSort(
  raw: string | undefined | null,
): WatchlistSort {
  if (raw === "title" || raw === "recent") return raw;
  return "recent";
}

type WatchlistSortNavProps = {
  active: WatchlistSort;
};

export function WatchlistSortNav({ active }: WatchlistSortNavProps) {
  return (
    <ShelfFilterGroup label="Sort watchlist">
      {SORTS.map((sort) => {
        const href =
          sort.id === "recent" ? "/watchlist" : `/watchlist?sort=${sort.id}`;

        return (
          <ShelfFilterChip
            key={sort.id}
            href={href}
            active={sort.id === active}
          >
            {sort.label}
          </ShelfFilterChip>
        );
      })}
    </ShelfFilterGroup>
  );
}
