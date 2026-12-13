import type { Metadata } from "next";
import { Suspense } from "react";
import { formatPrizeINR, getEventsBySuitSorted, getSuits } from "@/lib/data";
import { PageMain } from "@/components/layout/PageMain";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { EventsBrowser } from "@/components/sections/events/EventsBrowser";
import { EventsExplorer } from "@/components/sections/events/EventsExplorer";
import {
  SUIT_KEYS,
  countEvents,
  normalize,
  type SuitGroupData,
} from "@/components/sections/events/filters";

export const metadata: Metadata = {
  title: "Events",
  description: "Choose your game. Every Solutions 2K27 event, grouped by suit.",
};

/** Only what the cards and the search need goes to the client. */
function loadGroups(): SuitGroupData[] {
  const suits = getSuits();
  return SUIT_KEYS.map((suit) => ({
    suit,
    kanji: suits[suit].kanji,
    stance: suits[suit].stance,
    meaning: suits[suit].meaning,
    events: getEventsBySuitSorted(suit).map((e) => ({
      slug: e.slug,
      name: e.name,
      suit: e.suit,
      rank: e.rank,
      prize: e.prizeINR === null ? null : formatPrizeINR(e.prizeINR),
      mode: e.mode,
      search: normalize(
        [e.name, e.slug.replace(/-/g, " "), e.tagline, e.description, e.location]
          .filter(Boolean)
          .join(" "),
      ),
    })),
  })).filter((g) => g.events.length > 0);
}

export default function EventsPage() {
  const groups = loadGroups();
  const total = countEvents(groups);
  return (
    <PageMain>
      <SectionHeader as="h1" label="All games" title="Choose your game." kanji="札">
        {total} games in {groups.length} suits. Filter by suit or mode, or search by name.
      </SectionHeader>

      {/* useSearchParams needs a Suspense boundary for static export; the server-rendered
          fallback is the full, unfiltered grid. */}
      <Suspense fallback={<EventsBrowser groups={groups} />}>
        <EventsExplorer groups={groups} />
      </Suspense>

      {/* No JS: cards are never left hidden waiting for the deal-in. */}
      <noscript>
        <style>{`[data-deal]{opacity:1!important}`}</style>
      </noscript>
    </PageMain>
  );
}
