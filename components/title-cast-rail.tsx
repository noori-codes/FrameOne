"use client";

import Image from "next/image";
import Link from "next/link";
import { HScrollRail } from "@/components/h-scroll-rail";
import { profileUrl } from "@/lib/tmdb";

export type TitleCastPerson = {
  id: number;
  name: string;
  character?: string | null;
  profile_path: string | null;
};

type TitleCastRailProps = {
  people: TitleCastPerson[];
};

/**
 * Horizontal cast strip with scroll arrows + edge fades.
 */
export function TitleCastRail({ people }: TitleCastRailProps) {
  if (people.length === 0) return null;

  return (
    <HScrollRail label="Cast" itemCount={people.length}>
      <ul className="flex gap-3 pb-1 sm:gap-3.5">
        {people.map((person) => {
          const profile = profileUrl(person.profile_path);
          return (
            <li
              key={`${person.id}-${person.character ?? "cast"}`}
              className="w-[6.75rem] shrink-0 sm:w-[7.75rem]"
            >
              <Link
                href={`/person/${person.id}`}
                className="group block min-w-0"
              >
                <div className="relative aspect-2/3 overflow-hidden rounded-xl bg-stage ring-1 ring-cream/10 transition-[ring-color,transform] duration-300 group-hover:-translate-y-0.5 group-hover:ring-amber/30">
                  {profile ? (
                    <Image
                      src={profile}
                      alt={person.name}
                      fill
                      sizes="124px"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center font-display text-3xl text-cream/30">
                      {person.name.slice(0, 1)}
                    </div>
                  )}
                </div>
                <p className="mt-2 truncate text-sm font-medium text-cream/90 transition-colors group-hover:text-amber">
                  {person.name}
                </p>
                <p className="mt-0.5 line-clamp-1 text-xs text-cream/45">
                  {person.character || "Cast"}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </HScrollRail>
  );
}
