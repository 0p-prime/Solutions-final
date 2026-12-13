import type { Metadata } from "next";
import Link from "next/link";
import { getEventsBySuitSorted, getSuits } from "@/lib/data";
import { PageMain } from "@/components/layout/PageMain";
import { SectionHeader, SuitIcon, SUIT_META, SUIT_ORDER, Tag } from "@/components/ui";

export const metadata: Metadata = {
  title: "Events",
  description: "Choose your game. Every Solutions 2K27 event, grouped by suit.",
};

export default function EventsPage() {
  const suits = getSuits();
  return (
    <PageMain>
      <SectionHeader as="h1" label="All games" title="Choose your game." kanji="札">
        Placeholder layout. Filters, search and the card grid arrive in Stage 2.
      </SectionHeader>

      <div className="mt-section-sm space-y-section-sm md:mt-section-md">
        {SUIT_ORDER.map((suit) => {
          const events = getEventsBySuitSorted(suit);
          if (events.length === 0) return null;
          const meta = SUIT_META[suit];
          return (
            <section key={suit} aria-labelledby={`suit-${suit}`}>
              <div className={`flex items-center gap-3 border-b border-ink-700 pb-3`}>
                <SuitIcon suit={suit} size="1.75rem" />
                <h2 id={`suit-${suit}`} className="font-display text-h3 font-bold">
                  {meta.label} · {meta.stance}
                </h2>
                <span className="ml-auto hidden label text-ash-400 sm:inline">
                  {suits[suit].meaning}
                </span>
              </div>
              <ul className="mt-2 divide-y divide-ink-700">
                {events.map((e) => (
                  <li key={e.slug}>
                    <Link
                      href={`/events/${e.slug}`}
                      className="group flex min-h-14 items-center gap-4 py-3 transition-colors hover:text-paper-50 motion-reduce:transition-none"
                    >
                      <span className="w-8 font-mono text-gold-400">{e.rank}</span>
                      <span className="font-display text-h3 font-bold group-hover:text-blood-500">
                        {e.name}
                      </span>
                      <span className="ml-auto flex gap-2">
                        <Tag kind={e.mode} className="hidden sm:inline-flex">
                          {e.mode}
                        </Tag>
                      </span>
                      <span
                        aria-hidden="true"
                        className="text-ash-400 group-hover:text-blood-500"
                      >
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </PageMain>
  );
}
