"use client";

import { useMemo, useRef } from "react";
import { useGSAP } from "@gsap/react";
import type { Suit } from "@/lib/data";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { duration, ease, stagger } from "@/lib/motion";
import { Button } from "@/components/ui/Button";
import { SUIT_META } from "@/components/ui/suits";
import { FilterBar } from "./FilterBar";
import { SuitGroup } from "./SuitGroup";
import {
  countEvents,
  filterGroups,
  type Filters,
  type ModeFilter,
  type SuitGroupData,
} from "./filters";

gsap.registerPlugin(useGSAP);

export interface EventsBrowserProps {
  groups: SuitGroupData[];
  suit?: Suit | null;
  mode?: ModeFilter | null;
  /** Search box value, as typed. */
  query?: string;
  /** Query the grid filters by (may lag `query` while typing). Defaults to `query`. */
  filterQuery?: string;
  /**
   * Query as last committed to the URL (debounced); drives the screen-reader count so it
   * does not fire on every keystroke. Defaults to `filterQuery`.
   */
  announceQuery?: string;
  onSuit?: (suit: Suit | null) => void;
  onMode?: (mode: ModeFilter | null) => void;
  onQuery?: (q: string) => void;
  onReset?: () => void;
}

const plural = (n: number) => `${n} ${n === 1 ? "game" : "games"}`;

/** "No online games in Hearts match “robo”." */
function emptyMessage(f: Filters): string {
  const q = f.q.trim();
  return [
    "No",
    f.mode ? `${f.mode} games` : "games",
    f.suit ? `in ${SUIT_META[f.suit].label}` : "",
    q ? `match “${q}”` : "match these filters",
  ]
    .filter(Boolean)
    .join(" ")
    .concat(".");
}

/**
 * The filter bar plus the grouped card grid. Pure view: the URL-synced state lives in
 * EventsExplorer. Rendered without handlers it is the static, unfiltered grid used as the
 * server-rendered Suspense fallback.
 */
export function EventsBrowser({
  groups,
  suit = null,
  mode = null,
  query = "",
  filterQuery = query,
  announceQuery = filterQuery,
  onSuit,
  onMode,
  onQuery,
  onReset,
}: EventsBrowserProps) {
  const scope = useRef<HTMLDivElement>(null);
  const allChipRef = useRef<HTMLButtonElement>(null);

  const total = useMemo(() => countEvents(groups), [groups]);
  const availableSuits = useMemo(() => groups.map((g) => g.suit), [groups]);
  const filters = useMemo<Filters>(
    () => ({ suit, mode, q: filterQuery }),
    [suit, mode, filterQuery],
  );
  const visible = useMemo(() => filterGroups(groups, filters), [groups, filters]);
  const shown = countEvents(visible);
  const announced = useMemo(
    () => countEvents(filterGroups(groups, { suit, mode, q: announceQuery })),
    [groups, suit, mode, announceQuery],
  );
  const visibleKey = visible.map((g) => g.events.map((e) => e.slug).join(",")).join("|");

  // Deal-in: cards not yet dealt fly in with a short stagger as their row enters the
  // viewport. Hidden-until-dealt is CSS (motion-safe only), so reduced motion = instant.
  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const pending = gsap.utils.toArray<HTMLElement>(
        "[data-deal]:not([data-dealt])",
        root,
      );
      if (pending.length === 0) return;
      const mark = (els: Element[]) =>
        els.forEach((el) => ((el as HTMLElement).dataset.dealt = ""));

      const mm = gsap.matchMedia();
      mm.add(
        {
          reduce: "(prefers-reduced-motion: reduce)",
          motion: "(prefers-reduced-motion: no-preference)",
        },
        (ctx) => {
          if (ctx.conditions?.reduce) {
            mark(pending);
            return;
          }
          ScrollTrigger.batch(pending, {
            start: "top 96%",
            once: true,
            onEnter: (batch) => {
              mark(batch);
              gsap.fromTo(
                batch,
                // own layer while dealing: the printed card art is rasterised once,
                // not repainted every frame of the tween
                {
                  opacity: 0,
                  y: 28,
                  rotation: -3,
                  scale: 0.96,
                  willChange: "transform,opacity",
                },
                {
                  opacity: 1,
                  y: 0,
                  rotation: 0,
                  scale: 1,
                  duration: duration.revealFast,
                  ease: ease.settle,
                  stagger: stagger.items,
                  clearProps: "opacity,transform,willChange",
                },
              );
            },
          });
        },
      );
    },
    { scope, dependencies: [visibleKey], revertOnUpdate: true },
  );

  const reset = () => {
    onReset?.();
    allChipRef.current?.focus();
  };

  return (
    <div ref={scope} className="mt-12 md:mt-16">
      <FilterBar
        suit={suit}
        mode={mode}
        query={query}
        suits={availableSuits}
        onSuit={onSuit}
        onMode={onMode}
        onQuery={onQuery}
        allChipRef={allChipRef}
      />

      <p aria-hidden="true" className="mt-6 text-small text-ash-400 tabular-nums md:mt-8">
        {shown === total ? `${plural(total)}` : `${shown} of ${plural(total)}`}
      </p>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announced === total
          ? `Showing all ${plural(total)}.`
          : `Showing ${announced} of ${plural(total)}.`}
      </p>

      {visible.length > 0 ? (
        <div
          id="events-results"
          className="mt-10 space-y-section-sm md:mt-14 md:space-y-section-md"
        >
          {visible.map((g) => (
            <SuitGroup key={g.suit} group={g} />
          ))}
        </div>
      ) : (
        <div className="mt-8 flex flex-col items-start gap-4 rounded-tile bg-ink-900 px-6 py-12 md:items-center md:px-10 md:py-20 md:text-center">
          <p className="headline text-h3 text-paper-100">
            No game matches these filters.
          </p>
          <p className="max-w-lg text-pretty text-ash-400">
            {emptyMessage(filters)} Try a shorter word or another suit, or show every game
            again.
          </p>
          <Button variant="secondary" onClick={reset} className="mt-2">
            Reset filters
          </Button>
        </div>
      )}
    </div>
  );
}
