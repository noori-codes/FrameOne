import {
  ShelfFilterChip,
  ShelfFilterGroup,
} from "@/components/shelf-filter-chip";
import { cn } from "@/lib/utils";
import { GENRE_SORTS, type GenreSort } from "@/lib/tmdb";

type GenreSortNavProps = {
  genreId: number;
  active: GenreSort;
  className?: string;
};

/**
 * Popular / Top rated / Newest — shared shelf chip language.
 */
export function GenreSortNav({
  genreId,
  active,
  className,
}: GenreSortNavProps) {
  return (
    <ShelfFilterGroup label="Sort genre results" className={className}>
      {GENRE_SORTS.map((sort) => {
        const href =
          sort.id === "popular"
            ? `/genres/${genreId}`
            : `/genres/${genreId}?sort=${sort.id}`;

        return (
          <ShelfFilterChip
            key={sort.id}
            href={href}
            active={sort.id === active}
            className={cn("text-[13px] font-medium tracking-wide")}
          >
            {sort.label}
          </ShelfFilterChip>
        );
      })}
    </ShelfFilterGroup>
  );
}
