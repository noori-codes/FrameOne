import type { ReactNode } from "react";
import { DETAIL_INSET, INSET_STAGE } from "@/lib/layout";
import { cn } from "@/lib/utils";

type SecondaryHeroProps = {
  eyebrow?: string;
  title: string;
  /** Prefer display (editorial) or marquee (poster voice). Default display. */
  titleTone?: "display" | "marquee";
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  /** Mosaic / backdrop / custom art behind the scrim. */
  atmosphere?: ReactNode;
  /** Extra classes on the inset stage. */
  stageClassName?: string;
  /** Extra classes on the outer inset gutter wrapper. */
  className?: string;
  /** Min height of the stage. */
  compact?: boolean;
};

/**
 * Inset cinematic stage hero for secondary pages — same signature as home/detail.
 */
export function SecondaryHero({
  eyebrow,
  title,
  titleTone = "display",
  description,
  meta,
  actions,
  atmosphere,
  stageClassName,
  className,
  compact = false,
}: SecondaryHeroProps) {
  return (
    <div
      className={cn(
        "w-full pt-3 pb-3 sm:pt-3.5 sm:pb-4 lg:pb-5",
        DETAIL_INSET,
        className,
      )}
    >
      <header
        className={cn(
          INSET_STAGE,
          compact
            ? "min-h-[min(32vh,280px)]"
            : "min-h-[min(40vh,360px)] sm:min-h-[min(42vh,400px)]",
          stageClassName,
        )}
      >
        {atmosphere}

        {!atmosphere ? (
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_18%_0%,color-mix(in_srgb,var(--amber)_14%,transparent),transparent_52%)]"
          />
        ) : null}

        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-linear-to-t from-background via-background/55 to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-linear-to-r from-background/85 via-background/35 to-transparent"
        />
        <div className="film-grain pointer-events-none absolute inset-0" />

        <div className="relative z-10 mt-auto flex w-full flex-col gap-6 px-5 pb-7 pt-16 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:px-8 sm:pb-9 lg:px-10 lg:pb-10">
          <div className="min-w-0 max-w-3xl">
            {eyebrow ? (
              <p className="text-[10px] font-semibold tracking-[0.2em] text-amber uppercase">
                {eyebrow}
              </p>
            ) : null}
            <h1
              className={cn(
                "mt-2 leading-[0.9] tracking-tight text-cream",
                titleTone === "marquee"
                  ? "font-marquee text-4xl font-semibold uppercase sm:text-5xl lg:text-6xl"
                  : "font-display text-4xl sm:text-5xl lg:text-6xl",
              )}
            >
              {title}
            </h1>
            {description ? (
              <div className="mt-4 max-w-xl text-sm leading-relaxed text-cream/55 sm:text-[15px]">
                {description}
              </div>
            ) : null}
            {meta ? <div className="mt-5">{meta}</div> : null}
          </div>

          {actions ? (
            <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
              {actions}
            </div>
          ) : null}
        </div>
      </header>
    </div>
  );
}
