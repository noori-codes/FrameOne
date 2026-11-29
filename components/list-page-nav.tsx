import {
  ShelfFilterChip,
  ShelfFilterGroup,
} from "@/components/shelf-filter-chip";

type ListPageNavProps = {
  active: "favorites" | "watchlist" | "watched";
};

/** Segmented control between Favorites, Watchlist, and Watched. */
export function ListPageNav({ active }: ListPageNavProps) {
  const items = [
    { id: "favorites" as const, href: "/favorites", label: "Favorites" },
    { id: "watchlist" as const, href: "/watchlist", label: "Watchlist" },
    { id: "watched" as const, href: "/watched", label: "Watched" },
  ];

  return (
    <ShelfFilterGroup label="Your lists">
      {items.map((item) => (
        <ShelfFilterChip
          key={item.id}
          href={item.href}
          active={active === item.id}
          tone="accent"
        >
          {item.label}
        </ShelfFilterChip>
      ))}
    </ShelfFilterGroup>
  );
}
