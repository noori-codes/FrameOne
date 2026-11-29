import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { WatchRegionSelect } from "@/components/watch-region-select";
import {
  providerLogoUrl,
  type TmdbWatchProvider,
  type WatchProviderOffer,
} from "@/lib/tmdb";
import { cn } from "@/lib/utils";

type WhereToWatchProps = {
  /** Null when TMDB has no offers for this title/region. */
  offer: WatchProviderOffer | null;
  /** Preferred region — used when offer is null so the selector still works. */
  region: string;
  title: string;
  className?: string;
  /** Skip the built-in heading when wrapped in DetailBox. */
  hideHeading?: boolean;
};

function ProviderRow({
  label,
  providers,
  href,
}: {
  label: string;
  providers: TmdbWatchProvider[];
  href: string | null;
}) {
  if (providers.length === 0) return null;

  return (
    <div>
      <p className="text-[10px] font-semibold tracking-[0.18em] text-cream/40 uppercase">
        {label}
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {providers.map((provider) => {
          const logo = providerLogoUrl(provider.logo_path);
          const content = (
            <>
              {logo ? (
                <Image
                  src={logo}
                  alt=""
                  width={36}
                  height={36}
                  className="size-9 rounded-lg object-cover"
                />
              ) : (
                <span className="flex size-9 items-center justify-center rounded-lg bg-stage text-[10px] font-semibold text-cream/50">
                  {provider.provider_name.slice(0, 2)}
                </span>
              )}
              <span className="min-w-0 flex-1 truncate text-sm text-cream/85">
                {provider.provider_name}
              </span>
            </>
          );

          return (
            <li key={`${label}-${provider.provider_id}`}>
              {href ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex min-w-[8.5rem] items-center gap-2 rounded-xl border border-cream/10 bg-black/25 px-2 py-1.5 transition-[border-color,background-color] hover:border-amber/40 hover:bg-amber/5"
                >
                  {content}
                </a>
              ) : (
                <div className="flex min-w-[8.5rem] items-center gap-2 rounded-xl border border-cream/10 bg-black/25 px-2 py-1.5">
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * JustWatch-powered availability (free / stream / rent / buy) for the configured region.
 * Always renders — empty region gets a clear hint + region switcher.
 */
export function WhereToWatch({
  offer,
  region,
  title,
  className,
  hideHeading = false,
}: WhereToWatchProps) {
  const activeRegion = offer?.region ?? region;
  const hasAny = Boolean(
    offer &&
      (offer.free.length > 0 ||
        offer.flatrate.length > 0 ||
        offer.rent.length > 0 ||
        offer.buy.length > 0),
  );

  const body = (
    <>
      {!hideHeading ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="where-to-watch-heading"
            className="font-display text-xl tracking-tight text-cream sm:text-2xl"
          >
            Where to watch
          </h2>
          {offer?.link ? (
            <a
              href={offer.link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sm text-cream/50 transition-colors hover:text-amber"
            >
              All options
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
          ) : null}
        </div>
      ) : null}

      <div className={cn(!hideHeading && "mt-3")}>
        <WatchRegionSelect region={activeRegion} />
      </div>

      {hasAny && offer ? (
        <div className="mt-4 space-y-3.5">
          <ProviderRow label="Free" providers={offer.free} href={offer.link} />
          <ProviderRow
            label="Stream"
            providers={offer.flatrate}
            href={offer.link}
          />
          <ProviderRow label="Rent" providers={offer.rent} href={offer.link} />
          <ProviderRow label="Buy" providers={offer.buy} href={offer.link} />
        </div>
      ) : (
        <p className="mt-4 text-sm leading-relaxed text-cream/50">
          No options for {title} in {activeRegion}. Try another region.
        </p>
      )}
    </>
  );

  if (hideHeading) {
    return <div className={cn("min-w-0", className)}>{body}</div>;
  }

  return (
    <section
      aria-labelledby="where-to-watch-heading"
      className={cn("min-w-0", className)}
    >
      {body}
    </section>
  );
}
