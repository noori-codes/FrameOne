import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type EmptyShelfAction = {
  href: string;
  label: string;
  primary?: boolean;
};

type EmptyShelfStateProps = {
  icon: ReactNode;
  title: string;
  description: string;
  actions?: EmptyShelfAction[];
  /** Centered (default) or start-aligned for filter-empty bands. */
  align?: "center" | "start";
  className?: string;
};

/**
 * Quiet empty shelf — no blur halos, one primary CTA.
 */
export function EmptyShelfState({
  icon,
  title,
  description,
  actions = [],
  align = "center",
  className,
}: EmptyShelfStateProps) {
  const centered = align === "center";

  return (
    <section
      className={cn(
        "flex flex-col",
        centered
          ? "min-h-[50vh] items-center justify-center text-center"
          : "min-h-[40vh] items-start text-left",
        className,
      )}
    >
      <div
        className={cn(
          "flex size-14 items-center justify-center rounded-full border border-cream/12 bg-cream/[0.04] text-cream/70",
          !centered && "size-12",
        )}
      >
        {icon}
      </div>
      <h2
        className={cn(
          "mt-7 font-display tracking-tight text-cream",
          centered ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl",
        )}
      >
        {title}
      </h2>
      <p
        className={cn(
          "mt-3 text-sm leading-relaxed text-cream/50",
          centered ? "mx-auto max-w-md" : "max-w-lg",
        )}
      >
        {description}
      </p>
      {actions.length > 0 ? (
        <div
          className={cn(
            "mt-8 flex flex-wrap gap-3",
            centered && "items-center justify-center",
          )}
        >
          {actions.map((action) =>
            action.primary ? (
              <Link
                key={action.href + action.label}
                href={action.href}
                className="cta-shine relative inline-flex overflow-hidden rounded-lg bg-amber px-5 py-2.5 text-sm font-semibold text-[color:var(--on-amber)] transition-[background-color] hover:bg-(--amber-dim) hover:text-cream"
              >
                {action.label}
              </Link>
            ) : (
              <Link
                key={action.href + action.label}
                href={action.href}
                className="rounded-lg border border-cream/15 px-5 py-2.5 text-sm text-cream/70 transition-colors hover:border-cream/30 hover:text-cream"
              >
                {action.label}
              </Link>
            ),
          )}
        </div>
      ) : null}
    </section>
  );
}
