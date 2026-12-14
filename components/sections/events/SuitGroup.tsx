"use client";

import type { FocusEvent } from "react";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { SuitIcon } from "@/components/ui/SuitIcon";
import { SUIT_META } from "@/components/ui/suits";
import type { SuitGroupData } from "./filters";

const plural = (n: number) => `${n} ${n === 1 ? "game" : "games"}`;

/**
 * Phones: keyboard focus inside a mandatory-snap row can leave the card half off-screen
 * (the row re-snaps to an earlier card), so align the focused card to the snap start.
 */
function revealFocusedCard(e: FocusEvent<HTMLUListElement>) {
  const row = e.currentTarget;
  if (row.scrollWidth <= row.clientWidth) return;
  const target = e.target as HTMLElement;
  if (!target.matches(":focus-visible")) return;
  target.closest("li")?.scrollIntoView({ block: "nearest", inline: "start" });
}

/**
 * One suit: a plain headline with the suit's pip, what kind of games it holds, and its
 * cards sorted by rank. Phones: a horizontal swipe row with scroll-snap. md+: a grid.
 * Each card's <li> carries data-deal; EventsBrowser deals them in.
 */
export function SuitGroup({ group }: { group: SuitGroupData }) {
  const { suit, meaning, events } = group;
  const meta = SUIT_META[suit];
  const headingId = `suit-${suit}`;
  return (
    <section aria-labelledby={headingId} className="scroll-mt-40">
      <header className="flex items-end justify-between gap-6">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="flex items-center gap-3 headline text-h2 text-paper-100"
          >
            <SuitIcon suit={suit} size="0.72em" />
            {meta.label}
          </h2>
          <p className="mt-2 text-pretty text-ash-400">{meaning}.</p>
        </div>
        <p className="mb-0.5 shrink-0 text-ash-400 tabular-nums">
          {plural(events.length)}
        </p>
      </header>

      <ul
        onFocus={revealFocusedCard}
        aria-label={`${meta.label}: ${plural(events.length)}`}
        className="-mx-5 mt-6 flex snap-x snap-mandatory scroll-px-5 [scrollbar-width:none] gap-4 overflow-x-auto overscroll-x-contain px-5 pb-2 md:mx-0 md:mt-8 md:grid md:snap-none md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4 xl:grid-cols-5"
      >
        {events.map((e) => (
          <li
            key={e.slug}
            data-deal=""
            className="w-[min(60vw,15rem)] shrink-0 snap-start motion-safe:not-data-dealt:opacity-0 md:w-auto [&_a]:scroll-mt-36 lg:[&_a]:scroll-mt-40"
          >
            <PlayingCard
              href={`/events/${e.slug}`}
              slug={e.slug}
              rank={e.rank}
              suit={e.suit}
              name={e.name}
              prize={e.prize}
              mode={e.mode}
              artSizes="(min-width: 1280px) 160px, (min-width: 1024px) 18vw, (min-width: 768px) 22vw, min(43vw, 173px)"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
