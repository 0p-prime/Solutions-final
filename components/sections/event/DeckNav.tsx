import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { EventItem } from "@/lib/data";
import { Button, SUIT_META } from "@/components/ui";
import type { SuitDeck } from "./event-utils";

const TILE =
  "flex min-h-20 flex-col justify-center gap-1 rounded-tile-sm bg-ink-900 px-5 py-4 transition-colors duration-200 hover:bg-ink-800 motion-reduce:transition-none";

function Tile({
  href,
  label,
  title,
  align,
}: {
  href: string;
  label: string;
  title: string;
  align: "start" | "end";
}) {
  const end = align === "end";
  const Chevron = end ? ChevronRight : ChevronLeft;
  return (
    <Link href={href} className={`${TILE} ${end ? "sm:items-end sm:text-right" : ""}`}>
      <span className="inline-flex items-center gap-1 text-small text-ash-400">
        {!end && <Chevron aria-hidden="true" className="size-4" strokeWidth={2.25} />}
        {label}
        {end && <Chevron aria-hidden="true" className="size-4" strokeWidth={2.25} />}
      </span>
      <span className="font-semibold text-balance text-paper-100">{title}</span>
    </Link>
  );
}

/**
 * Previous / next game within the suit by rank order (K, Q, J, …), no wrap-around. At
 * either end of the suit the empty slot links to the whole suit on /events instead.
 */
export function DeckNav({ event, deck }: { event: EventItem; deck: SuitDeck }) {
  const meta = SUIT_META[event.suit];
  if (deck.deck.length < 2) return null;
  const all = `/events?suit=${event.suit}`;
  const allTitle = `All ${deck.deck.length} ${meta.label} games`;
  return (
    <nav aria-label={`More ${meta.label} games`} className="mt-8">
      <div className="grid gap-3 sm:grid-cols-2">
        {deck.prev ? (
          <Tile
            href={`/events/${deck.prev.slug}`}
            label="Previous"
            title={deck.prev.name}
            align="start"
          />
        ) : (
          <Tile href={all} label="Top of the suit" title={allTitle} align="start" />
        )}
        {deck.next ? (
          <Tile
            href={`/events/${deck.next.slug}`}
            label="Next"
            title={deck.next.name}
            align="end"
          />
        ) : (
          <Tile href={all} label="End of the suit" title={allTitle} align="end" />
        )}
      </div>
      {deck.prev && deck.next && (
        <Button href={all} variant="ghost" className="mt-4">
          {allTitle}
        </Button>
      )}
    </nav>
  );
}
