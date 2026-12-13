import Link from "next/link";
import type { EventItem } from "@/lib/data";
import { SuitIcon, SUIT_META } from "@/components/ui";
import type { SuitDeck } from "./event-utils";
import { plural } from "./EventSection";

function NeighbourLink({
  event,
  direction,
}: {
  event: EventItem;
  direction: "prev" | "next";
}) {
  const next = direction === "next";
  return (
    <Link
      href={`/events/${event.slug}`}
      className={`group flex min-h-24 flex-col justify-center gap-1 border border-ink-700 bg-ink-900 px-5 py-4 transition-colors duration-200 hover:border-paper-100/40 motion-reduce:transition-none ${
        next ? "items-end text-right" : ""
      }`}
    >
      <span
        className={`flex items-center gap-2 label text-ash-400 ${next ? "" : "flex-row-reverse justify-end"}`}
      >
        {next ? "Next game" : "Previous game"}
        <span
          aria-hidden="true"
          className={`inline-block transition-transform duration-200 motion-reduce:transform-none ${
            next ? "group-hover:translate-x-1" : "group-hover:-translate-x-1"
          }`}
        >
          {next ? "→" : "←"}
        </span>
      </span>
      <span className="flex items-baseline gap-2 font-display text-h3 font-bold text-paper-100">
        <span className="font-mono text-body text-gold-400">
          {event.rank}
          <SuitIcon suit={event.suit} size="0.85em" className="ml-0.5 align-[-0.1em]" />
        </span>
        <span className="min-w-0 text-balance">{event.name}</span>
      </span>
    </Link>
  );
}

function SuitLink({ suit, align }: { suit: EventItem["suit"]; align: "start" | "end" }) {
  const meta = SUIT_META[suit];
  return (
    <Link
      href={`/events?suit=${suit}`}
      className={`flex min-h-24 flex-col justify-center gap-1 border border-dashed border-ink-700 px-5 py-4 text-ash-400 transition-colors duration-200 hover:border-paper-100/40 hover:text-paper-100 motion-reduce:transition-none ${
        align === "end" ? "items-end text-right" : ""
      }`}
    >
      <span className="label">
        {align === "end" ? "Last card in the suit" : "Top card of the suit"}
      </span>
      <span className="font-display text-h3 font-bold">All {meta.label} games</span>
    </Link>
  );
}

/**
 * Previous / next game within the suit by rank order (K, Q, J, …). No wrap-around: at the
 * ends the empty slot links to the whole suit on /events. Below, the full suit as a row
 * of small cards with the current game marked.
 */
export function DeckNav({ event, deck }: { event: EventItem; deck: SuitDeck }) {
  const meta = SUIT_META[event.suit];
  if (deck.deck.length < 2) return null;
  return (
    <nav aria-labelledby="deck-title" className="scroll-mt-28">
      <header className="flex items-baseline justify-between gap-4 border-b border-ink-700 pb-3">
        <h2 id="deck-title" className="font-display text-h2 font-bold text-paper-100">
          The {meta.label} deck
        </h2>
        <span className="label whitespace-nowrap text-ash-400">
          {plural(deck.deck.length, "game")}
        </span>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {deck.prev ? (
          <NeighbourLink event={deck.prev} direction="prev" />
        ) : (
          <SuitLink suit={event.suit} align="start" />
        )}
        {deck.next ? (
          <NeighbourLink event={deck.next} direction="next" />
        ) : (
          <SuitLink suit={event.suit} align="end" />
        )}
      </div>

      <ol className="mt-6 flex flex-wrap gap-2" aria-label={`All ${meta.label} games`}>
        {deck.deck.map((e) => {
          const current = e.slug === event.slug;
          return (
            <li key={e.slug}>
              <Link
                href={`/events/${e.slug}`}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2 border px-3 py-2 text-small transition-colors duration-200 motion-reduce:transition-none ${
                  current
                    ? `${meta.border} bg-ink-900 text-paper-100`
                    : "border-ink-700 text-ash-400 hover:border-paper-100/40 hover:text-paper-100"
                }`}
              >
                <span className="font-mono text-gold-400">{e.rank}</span>
                {e.name}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
