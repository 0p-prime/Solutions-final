import type { EventItem } from "@/lib/data";
import { PlaceholderBadge } from "@/components/ui";
import { prizeLabel } from "./event-utils";
import { RegisterAction } from "./RegisterAction";

export const PANEL_ID = "event-details";
export const PANEL_REGISTER_ID = "event-register";

/**
 * Prize and the one Register pill, like a buy box. Desktop: under the sticky card.
 * Phones: after the facts (the fixed bottom bar steps aside while it is on screen).
 */
export function EventInfoPanel({ event }: { event: EventItem }) {
  const prize = prizeLabel(event);
  const review = new Set(event.needsReview);

  return (
    <section
      id={PANEL_ID}
      data-gs="panel"
      aria-labelledby="entry-heading"
      className="scroll-mt-24"
    >
      <h2 id="entry-heading" className="sr-only">
        Prize and registration
      </h2>
      {prize && (
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="headline text-h3 text-gold-400 tabular-nums">{prize}</span>
          <span className="text-ash-400">in prizes</span>
          {review.has("prizeINR") && <PlaceholderBadge className="self-center" />}
        </p>
      )}
      <div id={PANEL_REGISTER_ID} className={prize ? "mt-5" : ""}>
        <RegisterAction url={event.registerUrl} className="w-full sm:w-auto lg:w-full" />
        <p className="mt-3 text-small text-pretty text-ash-400">
          {event.registerUrl
            ? "Registration is on Unstop and opens in a new tab."
            : "The Unstop link for this game is not live yet."}
          {review.has("registerUrl") && <PlaceholderBadge className="ml-2" />}
        </p>
      </div>
    </section>
  );
}
