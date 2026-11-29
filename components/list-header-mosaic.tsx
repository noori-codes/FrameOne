import Image from "next/image";
import { cn } from "@/lib/utils";

type ListHeaderMosaicProps = {
  sources: string[];
  /** Sit inside SecondaryHero inset stage (lighter scrim; stage owns the rest). */
  inset?: boolean;
};

/**
 * Poster collage for list / shelf heroes — sharp art, quiet scrim.
 */
export function ListHeaderMosaic({
  sources,
  inset = false,
}: ListHeaderMosaicProps) {
  if (sources.length === 0) return null;

  return (
    <div
      aria-hidden
      className={cn(
        "absolute inset-0 overflow-hidden",
        inset ? "z-0" : "-z-20",
      )}
    >
      <div className="absolute inset-0 flex items-center justify-center gap-2 sm:gap-3">
        {sources.map((src, i) => (
          <div
            key={`${src}-${i}`}
            className="relative aspect-2/3 w-[20%] max-w-52 min-w-28 overflow-hidden rounded-md shadow-[0_24px_48px_-20px_rgba(0,0,0,0.9)] ring-1 ring-cream/10"
            style={{
              transform: `translateY(${(i % 2 === 0 ? -1 : 1) * 6}%) rotate(${(i - 2) * 2.5}deg)`,
            }}
          >
            <Image
              src={src}
              alt=""
              fill
              priority={i < 3}
              sizes="200px"
              className="object-cover"
            />
          </div>
        ))}
      </div>
      {inset ? (
        <div className="absolute inset-0 bg-background/35" />
      ) : (
        <>
          <div className="absolute inset-0 bg-linear-to-b from-background/55 via-background/82 to-background" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,color-mix(in_srgb,var(--amber)_12%,transparent),transparent_55%)]" />
        </>
      )}
    </div>
  );
}
