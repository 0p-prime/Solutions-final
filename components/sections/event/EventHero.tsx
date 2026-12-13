import type { EventItem } from "@/lib/data";
import { PlaceholderBadge, PlayingCard, SUIT_META, Tag } from "@/components/ui";
import { MODE_LABEL } from "./event-utils";

/** Names past this length drop one step on the type scale so they stay at 2-3 lines. */
const LONG_NAME = 22;

function Sep() {
  return (
    <span aria-hidden="true" className="hidden px-2 text-ash-400 sm:inline">
      ·
    </span>
  );
}

/**
 * GAME START hero: the event's card, the HUD lines and the event name (the page's h1).
 * All content is server-rendered; GameStartIntro only reveals it (data-gs markers).
 * The card wrapper carries data-event-hero={slug} so Stage 3 can morph /events cards into it.
 */
export function EventHero({ event, kanji }: { event: EventItem; kanji: string }) {
  const meta = SUIT_META[event.suit];
  const review = new Set(event.needsReview);
  const long = event.name.length > LONG_NAME;

  return (
    <section
      aria-labelledby="event-title"
      className="relative isolate flex flex-col gap-8 sm:flex-row sm:items-end sm:gap-10 xl:gap-14"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 right-0 -z-10 font-kanji text-[11rem] leading-none text-paper-100 opacity-[0.05] select-none md:-top-24 md:text-[20rem]"
      >
        {kanji}
      </span>

      <div
        data-gs="card"
        data-event-hero={event.slug}
        className="w-40 shrink-0 sm:w-52 lg:w-56 xl:w-64"
      >
        <PlayingCard rank={event.rank} suit={event.suit} name={event.name} label="Game" />
      </div>

      <div className="min-w-0 flex-1 pb-1">
        <p data-gs="start" className="label text-neon-cyan">
          Game start
        </p>
        <p data-gs="meta" className="mt-3 label leading-relaxed text-gold-400">
          <span className="block sm:inline">Game: {event.name}</span>
          <Sep />
          <span className="block whitespace-nowrap sm:inline">
            Difficulty:{" "}
            <span aria-hidden="true" className={meta.text}>
              {meta.glyph}
            </span>
            <span className="sr-only">{meta.label}</span> {event.rank}
          </span>
          {event.tagline && (
            <>
              <Sep />
              <span className="block sm:inline">Clear condition: {event.tagline}</span>
            </>
          )}
          {(review.has("suit") || review.has("rank")) && (
            <PlaceholderBadge className="ml-2 align-middle" />
          )}
        </p>

        <h1
          id="event-title"
          data-gs="title"
          className={`mt-4 font-display font-bold text-balance text-paper-100 ${
            long ? "text-h2" : "text-h1"
          }`}
        >
          {event.name}
        </h1>

        <span
          data-gs="strike"
          aria-hidden="true"
          className="mt-5 block h-px w-full max-w-sm bg-blood-500"
        />

        <ul className="mt-5 flex flex-wrap gap-2" aria-label="At a glance">
          <li data-gs="rise">
            <Tag kind={event.mode}>{MODE_LABEL[event.mode]}</Tag>
          </li>
          <li data-gs="rise">
            <Tag>
              {meta.label} · {meta.stance}
            </Tag>
          </li>
          {event.teamSize && (
            <li data-gs="rise">
              <Tag kind="team">Team {event.teamSize}</Tag>
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}
