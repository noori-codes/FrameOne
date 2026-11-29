import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type DetailBoxProps = {
  title?: string;
  titleId?: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
};

/**
 * Glass panel used on title detail pages — one job per box.
 */
export function DetailBox({
  title,
  titleId,
  eyebrow,
  action,
  children,
  className,
  bodyClassName,
}: DetailBoxProps) {
  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "title-detail-card flex min-w-0 flex-col rounded-2xl p-5 sm:rounded-[1.35rem] sm:p-6",
        className,
      )}
    >
      {title || action || eyebrow ? (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="text-[10px] font-semibold tracking-[0.2em] text-amber uppercase">
                {eyebrow}
              </p>
            ) : null}
            {title ? (
              <h2
                id={titleId}
                className={cn(
                  "font-display text-xl tracking-tight text-cream sm:text-2xl",
                  eyebrow && "mt-1.5",
                )}
              >
                {title}
              </h2>
            ) : null}
          </div>
          {action ? <div className="shrink-0 pt-0.5">{action}</div> : null}
        </div>
      ) : null}
      <div
        className={cn(
          title || eyebrow ? "mt-5 flex min-h-0 flex-1 flex-col" : "flex min-h-0 flex-1 flex-col",
          bodyClassName,
        )}
      >
        {children}
      </div>
    </section>
  );
}
