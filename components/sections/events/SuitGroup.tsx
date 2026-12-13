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
 * One suit: header (rail on desktop, sticky beside its cards) and its cards sorted by rank.
 * Phones: a horizontal swipe row with scroll-snap. md+: a grid.
 * Each card's <li> carries data-deal; EventsBrowser deals them in.
 */
export function SuitGroup({ group }: { group: SuitGroupData }) {
  const { suit, kanji, stance, meaning, events } = group;
  const meta = SUIT_META[suit];
  const headingId = `suit-${suit}`;
  return (
    <section
      aria-labelledby={headingId}
      className="scroll-mt-40 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-x-10 xl:grid-cols-[15rem_minmax(0,1fr)]"
    >
      <header className="relative isolate flex items-end gap-x-4 border-b border-ink-700 pb-4 lg:sticky lg:top-44 lg:block lg:self-start lg:border-b-0 lg:pb-0">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-3 -left-3 -z-10 font-kanji text-[5.5rem] leading-none text-paper-100 opacity-[0.07] select-none lg:-top-6 lg:left-10 lg:text-[9rem]"
        >
          {kanji}
        </span>
        <SuitIcon suit={suit} size="2.25rem" className="mb-1 lg:mb-4 lg:size-12" />
        <div className="min-w-0 flex-1">
          <p className={`label ${meta.text}`}>{stance}</p>
          <h2
            id={headingId}
            className="mt-1 font-display text-h3 font-bold text-paper-100"
          >
            {meta.label}
          </h2>
          <p className="mt-1 hidden text-small text-ash-400 sm:block">{meaning}</p>
        </div>
        <p className="mb-1 shrink-0 label text-ash-400 lg:mt-4 lg:mb-0">
          {plural(events.length)}
        </p>
      </header>

      <ul
        onFocus={revealFocusedCard}
        aria-label={`${meta.label}: ${plural(events.length)}`}
        className="-mx-5 mt-5 flex snap-x snap-mandatory scroll-px-5 [scrollbar-width:none] gap-4 overflow-x-auto overscroll-x-contain px-5 pb-2 md:mx-0 md:mt-6 md:grid md:snap-none md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:mt-0 xl:grid-cols-4 [&::-webkit-scrollbar]:hidden"
      >
        {events.map((e) => (
          <li
            key={e.slug}
            data-deal=""
            className="w-[min(64vw,17rem)] shrink-0 snap-start motion-safe:not-data-dealt:opacity-0 md:w-auto [&_a]:scroll-mt-36 lg:[&_a]:scroll-mt-40"
          >
            <PlayingCard
              href={`/events/${e.slug}`}
              slug={e.slug}
              rank={e.rank}
              suit={e.suit}
              name={e.name}
              prize={e.prize}
              mode={e.mode}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
