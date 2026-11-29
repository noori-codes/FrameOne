import type { ReactNode } from "react";
import { ListHeaderMosaic } from "@/components/list-header-mosaic";
import { SecondaryHero } from "@/components/secondary-hero";
import {
  SecondaryBody,
  SecondaryPageShell,
} from "@/components/secondary-page-shell";
import { SHELF_POSTER_GRID } from "@/lib/layout";
import { cn } from "@/lib/utils";

type ListPageLayoutProps = {
  eyebrow: string;
  title: string;
  mosaicSources?: string[];
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
};

/**
 * Shared shell for Favorites / Watchlist / Watched — inset mosaic hero + body.
 */
export function ListPageLayout({
  eyebrow,
  title,
  mosaicSources = [],
  description,
  meta,
  actions,
  children,
  bodyClassName,
}: ListPageLayoutProps) {
  return (
    <SecondaryPageShell>
      <SecondaryHero
        eyebrow={eyebrow}
        title={title}
        description={description}
        meta={meta}
        actions={actions}
        atmosphere={
          mosaicSources.length > 0 ? (
            <ListHeaderMosaic sources={mosaicSources} inset />
          ) : undefined
        }
      />
      <SecondaryBody className={bodyClassName}>{children}</SecondaryBody>
    </SecondaryPageShell>
  );
}

export function ShelfPosterGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <ul className={cn(SHELF_POSTER_GRID, className)}>{children}</ul>;
}
