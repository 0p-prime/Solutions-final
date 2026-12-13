import type { EventItem, getSuits } from "@/lib/data";
import { SuitIcon, SUIT_META } from "@/components/ui";
import { EventSection } from "./EventSection";

type SuitInfo = ReturnType<typeof getSuits>[EventItem["suit"]];

/**
 * The game's category, from the suit data (meaning, kanji, stance) and its place in the
 * suit by rank. Real data only, so it holds the page together while the club's
 * descriptions, rounds and rules are still empty.
 */
export function SuitBlock({
  event,
  info,
  position,
  total,
}: {
  event: EventItem;
  info: SuitInfo;
  /** 1-based position of this game in its suit, highest rank first. */
  position: number;
  total: number;
}) {
  const meta = SUIT_META[event.suit];
  return (
    <EventSection id="category" title="Category" meta={`${meta.glyph} ${meta.label}`}>
      <div className="flex items-start gap-5 sm:gap-7">
        <div
          aria-hidden="true"
          className={`grid size-24 shrink-0 place-items-center border bg-ink-900 sm:size-28 ${meta.borderSoft}`}
        >
          <span className="font-kanji text-[3.5rem] leading-none text-paper-100 sm:text-[4.25rem]">
            {info.kanji}
          </span>
        </div>
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-display text-h3 font-bold text-paper-100">
            <SuitIcon suit={event.suit} size="1.1em" />
            {meta.label}, the {info.stance} stance
          </p>
          <p className="mt-2 text-pretty text-paper-100/85">{info.meaning}.</p>
          {position > 0 && (
            <p className="mt-3 text-small text-ash-400">
              Rank <span className="font-mono text-gold-400">{event.rank}</span>: card{" "}
              {position} of {total} in the {meta.label} suit. Higher cards are the
              suit&rsquo;s bigger games.
            </p>
          )}
        </div>
      </div>
    </EventSection>
  );
}
