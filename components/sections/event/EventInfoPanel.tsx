import type { EventItem } from "@/lib/data";
import { HudFrame, PlaceholderBadge, SUIT_META } from "@/components/ui";
import { buildFacts, prizeLabel } from "./event-utils";
import { PrizeAmount } from "./PrizeAmount";
import { RegisterAction } from "./RegisterAction";

export const PANEL_ID = "event-details";
export const PANEL_REGISTER_ID = "event-register";

/**
 * The event's entry panel: prize, facts and Register. Desktop: sticky right column.
 * Mobile: inline under the hero (the fixed bottom bar links here as "Details").
 */
export function EventInfoPanel({ event }: { event: EventItem }) {
  const meta = SUIT_META[event.suit];
  const prize = prizeLabel(event);
  const facts = buildFacts(event);
  const review = new Set(event.needsReview);

  return (
    <aside
      id={PANEL_ID}
      aria-labelledby="entry-heading"
      className="scroll-mt-24 lg:sticky lg:top-28"
    >
      <div data-gs="panel">
        <HudFrame
          label={`Entry · ${meta.glyph} ${event.rank}`}
          className="border border-ink-700 bg-ink-900"
        >
          <h2 id="entry-heading" className="sr-only">
            Entry details
          </h2>

          {prize && (
            <div className="border-b border-ink-700 pb-5">
              <p className="label text-ash-400">
                Prize
                {review.has("prizeINR") && <PlaceholderBadge className="ml-2" />}
              </p>
              <p className="mt-1 font-mono text-h2 font-medium text-gold-400 tabular-nums">
                <PrizeAmount label={prize} />
              </p>
            </div>
          )}

          <dl className={`space-y-4 ${prize ? "pt-5" : ""}`}>
            {facts.map((f) => (
              <div key={f.label} className="flex items-baseline justify-between gap-4">
                <dt className="label text-ash-400">{f.label}</dt>
                <dd className="text-right text-paper-100">
                  {f.value}
                  {f.review && <PlaceholderBadge className="ml-2" />}
                </dd>
              </div>
            ))}
          </dl>

          <div id={PANEL_REGISTER_ID} className="mt-7">
            <RegisterAction url={event.registerUrl} className="w-full" />
            <p className="mt-3 text-small text-ash-400">
              {event.registerUrl
                ? "Registration happens on Unstop and opens in a new tab."
                : "The Unstop link for this game is not live yet."}
              {review.has("registerUrl") && <PlaceholderBadge className="ml-2" />}
            </p>
          </div>
        </HudFrame>
      </div>
    </aside>
  );
}
