import type { EventItem } from "@/lib/data";
import { PlaceholderBadge, PlayingCard, SUIT_META } from "@/components/ui";
import { buildFacts, RANK_NAME } from "./event-utils";

/**
 * The event's card, large (a flip card: click to see its back). It carries
 * data-event-hero={slug}, which CardMorph waits for before it opens onto the page, and
 * data-gs="card" for the entrance.
 */
export function EventHeroCard({ event }: { event: EventItem }) {
  return (
    <div data-gs="card" data-event-hero={event.slug} className="w-44 sm:w-52 lg:w-full">
      <PlayingCard
        rank={event.rank}
        suit={event.suit}
        name={event.name}
        priority
        artSizes="(min-width: 1024px) 240px, (min-width: 640px) 150px, 127px"
      />
    </div>
  );
}

/**
 * The page's h1 (the event name), one line under it (the tagline, or the card it is),
 * and the short facts as a plain list. Null fields are left out, never "TBA".
 */
export function EventHero({ event }: { event: EventItem }) {
  const meta = SUIT_META[event.suit];
  const review = new Set(event.needsReview);
  const facts = buildFacts(event);
  const lead = event.tagline ?? `The ${RANK_NAME[event.rank]} of ${meta.label}.`;

  return (
    <header>
      <h1
        id="event-title"
        data-gs="title"
        className="headline text-h1 text-balance text-paper-100"
      >
        {event.name}
      </h1>
      <p data-gs="rise" className="mt-4 max-w-[38rem] text-lead text-pretty text-ash-400">
        {lead}
        {(review.has("suit") || review.has("rank")) && (
          <PlaceholderBadge className="ml-2 align-middle" />
        )}
      </p>

      <dl data-gs="rise" className="mt-10 max-w-[32rem] border-t border-ink-700">
        {facts.map((f) => (
          <div
            key={f.label}
            className="flex items-baseline justify-between gap-6 border-b border-ink-700 py-3.5"
          >
            <dt className="text-ash-400">{f.label}</dt>
            <dd className="text-right text-paper-100">
              {f.value}
              {f.review && <PlaceholderBadge className="ml-2" />}
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}
