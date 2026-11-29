/** Full-bleed horizontal gutters shared by pages and loading skeletons. */
export const PAGE_GUTTER = "px-5 sm:px-8 lg:px-12 xl:px-16";

/** Matches the inset hero / title-detail panel edges on movie & TV pages. */
export const DETAIL_INSET = "px-4 sm:px-5 lg:px-6";

/**
 * Shared poster grid for list / search / shelf pages.
 * Prefer this over one-off column stacks so density stays consistent.
 */
export const SHELF_POSTER_GRID =
  "grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-8 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

/** Genre mosaic (portrait tiles) — slightly denser than poster grids. */
export const GENRE_MOSAIC_GRID =
  "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

/** Inset cinematic stage chrome — matches home hero / title detail. */
export const INSET_STAGE =
  "relative flex flex-col overflow-hidden rounded-[1.5rem] bg-stage shadow-[0_32px_80px_-40px_rgba(0,0,0,0.9)] ring-1 ring-cream/10 sm:rounded-[1.75rem]";
