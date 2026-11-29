import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { PAGE_GUTTER } from "@/lib/layout";
import { cn } from "@/lib/utils";

type SecondaryPageShellProps = {
  children: ReactNode;
  /** Accessible busy label when used as a loading shell. */
  label?: string;
  busy?: boolean;
  /** Show site footer (profile uses this; most shelf pages do not). */
  footer?: boolean;
  className?: string;
};

/**
 * Shared main wrapper for secondary routes — quiet chrome, brand background.
 */
export function SecondaryPageShell({
  children,
  label,
  busy = false,
  footer = false,
  className,
}: SecondaryPageShellProps) {
  return (
    <main
      className={cn(
        "relative flex min-h-dvh w-full flex-1 flex-col bg-background",
        className,
      )}
      aria-busy={busy || undefined}
      aria-label={label}
    >
      {children}
      {footer ? <SiteFooter /> : null}
    </main>
  );
}

type SecondaryBodyProps = {
  children: ReactNode;
  className?: string;
};

/** Content band under the inset hero — uses PAGE_GUTTER. */
export function SecondaryBody({ children, className }: SecondaryBodyProps) {
  return (
    <div
      className={cn(
        "relative w-full flex-1 py-8 sm:py-10",
        PAGE_GUTTER,
        className,
      )}
    >
      {children}
    </div>
  );
}
