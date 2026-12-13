import type { ReactNode } from "react";
import type { EventItem, getSuits } from "@/lib/data";
import { SuitIcon, SUIT_META } from "@/components/ui";
import { EventSection } from "./EventSection";
import { RANK_NAME } from "./event-utils";

type SuitInfo = ReturnType<typeof getSuits>[EventItem["suit"]];

/**
 * The game's suit, from the suit data, and its place in the suit by rank. Real data only,
 * so it holds the page together while the club's descriptions and rules are still empty.
 * `children` is the deck navigation.
 */
export function SuitBlock({
  event,
  info,
  position,
  total,
  children,
}: {
  event: EventItem;
  info: SuitInfo;
  /** 1-based position of this game in its suit, highest rank first. */
  position: number;
  total: number;
  children?: ReactNode;
}) {
  const meta = SUIT_META[event.suit];
  return (
    <EventSection
      id="suit"
      title={meta.label}
      icon={<SuitIcon suit={event.suit} size="0.8em" />}
    >
      <p className="max-w-[38rem] text-pretty text-paper-100/90">
        {info.meaning}.
        {position > 0 && total > 1 && (
          <span className="text-ash-400">
            {" "}
            The {RANK_NAME[event.rank]} is card {position} of {total}; higher cards are
            the suit&rsquo;s bigger games.
          </span>
        )}
      </p>
      {children}
    </EventSection>
  );
}
