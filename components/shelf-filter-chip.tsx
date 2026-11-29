import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type ShelfChipTone = "soft" | "accent";

type ShelfFilterGroupProps = {
  label: string;
  children: ReactNode;
  className?: string;
};

/**
 * Glass capsule wrapping a row of shelf filter chips.
 */
export function ShelfFilterGroup({
  label,
  children,
  className,
}: ShelfFilterGroupProps) {
  return (
    <nav
      aria-label={label}
      className={cn(
        "glass-chip inline-flex flex-wrap gap-0.5 rounded-full p-1",
        className,
      )}
    >
      {children}
    </nav>
  );
}

type ShelfFilterChipProps = {
  href: string;
  children: ReactNode;
  active?: boolean;
  /** soft = cream tint (sort/range); accent = crimson fill (primary tabs). */
  tone?: ShelfChipTone;
  className?: string;
};

/**
 * One chip language for list tabs, sort, range, and genre shortcuts.
 */
export function ShelfFilterChip({
  href,
  children,
  active = false,
  tone = "soft",
  className,
}: ShelfFilterChipProps) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "rounded-full px-3.5 py-1.5 text-sm transition-[background-color,color,box-shadow] duration-300 sm:px-4",
        active
          ? tone === "accent"
            ? "bg-amber text-[color:var(--on-amber)]"
            : "bg-cream/10 text-cream"
          : "text-cream/50 hover:text-cream",
        className,
      )}
    >
      {children}
    </Link>
  );
}

type ShelfFilterButtonProps = {
  children: ReactNode;
  active?: boolean;
  tone?: ShelfChipTone;
  className?: string;
  onClick?: () => void;
  type?: "button" | "submit";
};

/** Button variant for client-side chip rows (e.g. search genre shortcuts). */
export function ShelfFilterButton({
  children,
  active = false,
  tone = "soft",
  className,
  onClick,
  type = "button",
}: ShelfFilterButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={cn(
        "rounded-full px-3.5 py-1.5 text-sm transition-[background-color,color] duration-300 sm:px-4",
        active
          ? tone === "accent"
            ? "bg-amber text-[color:var(--on-amber)]"
            : "bg-cream/10 text-cream"
          : "text-cream/50 hover:text-cream",
        className,
      )}
    >
      {children}
    </button>
  );
}
