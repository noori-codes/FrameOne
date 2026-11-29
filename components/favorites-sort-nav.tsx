import {
  ShelfFilterChip,
  ShelfFilterGroup,
} from "@/components/shelf-filter-chip";

export type FavoritesSort = "recent" | "rating" | "title";

const SORTS: { id: FavoritesSort; label: string }[] = [
  { id: "recent", label: "Recent" },
  { id: "rating", label: "Highest rated" },
  { id: "title", label: "A–Z" },
];

export function parseFavoritesSort(
  raw: string | undefined | null,
): FavoritesSort {
  if (raw === "rating" || raw === "title" || raw === "recent") return raw;
  return "recent";
}

type FavoritesSortNavProps = {
  active: FavoritesSort;
};

export function FavoritesSortNav({ active }: FavoritesSortNavProps) {
  return (
    <ShelfFilterGroup label="Sort favorites">
      {SORTS.map((sort) => {
        const href =
          sort.id === "recent" ? "/favorites" : `/favorites?sort=${sort.id}`;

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
