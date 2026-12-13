import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEventBySlug, getEvents, getSite, getSuits, type EventItem } from "@/lib/data";
import { PageMain } from "@/components/layout/PageMain";
import { SUIT_META } from "@/components/ui";
import { DeckNav } from "@/components/sections/event/DeckNav";
import { EventDetails } from "@/components/sections/event/EventDetails";
import { EventHero } from "@/components/sections/event/EventHero";
import {
  EventInfoPanel,
  PANEL_ID,
  PANEL_REGISTER_ID,
} from "@/components/sections/event/EventInfoPanel";
import { GameStartIntro } from "@/components/sections/event/GameStartIntro";
import { PrizeAmount } from "@/components/sections/event/PrizeAmount";
import { MobileRegisterBar } from "@/components/sections/event/MobileRegisterBar";
import { RegisterAction } from "@/components/sections/event/RegisterAction";
import { SuitBlock } from "@/components/sections/event/SuitBlock";
import {
  getSuitDeck,
  MODE_LABEL,
  prizeLabel,
} from "@/components/sections/event/event-utils";

export const dynamicParams = false;

const END_ID = "event-end";

export function generateStaticParams() {
  return getEvents().map((e) => ({ slug: e.slug }));
}

/** Meta description from real data only: tagline, else description, else the facts. */
function describe(event: EventItem): string {
  if (event.tagline) return event.tagline;
  if (event.description) return event.description.split(/\n\s*\n/)[0].trim();
  const site = getSite();
  const meta = SUIT_META[event.suit];
  const info = getSuits()[event.suit];
  const parts = [
    `${event.name}: the ${event.rank} of ${meta.label} (${info.meaning}) at ${site.name} ${site.edition}.`,
  ];
  const prize = prizeLabel(event);
  if (prize) parts.push(`Prize ${prize}.`);
  parts.push(`${MODE_LABEL[event.mode]}${event.location ? `, ${event.location}` : ""}.`);
  if (event.registerUrl) parts.push("Register on Unstop.");
  return parts.join(" ");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = getEventBySlug(slug);
  if (!event) return {};
  const description = describe(event);
  return {
    title: event.name,
    description,
    openGraph: { title: event.name, description, type: "website" },
  };
}

export default async function EventPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = getEventBySlug(slug);
  if (!event) notFound();

  const info = getSuits()[event.suit];
  const deck = getSuitDeck(event);
  const prize = prizeLabel(event);

  return (
    <>
      <PageMain>
        <GameStartIntro className="grid gap-y-section-sm lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-x-14 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-x-20">
          <div className="lg:col-start-1 lg:row-start-1">
            <EventHero event={event} kanji={info.kanji} />
          </div>

          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <EventInfoPanel event={event} />
          </div>

          <div className="space-y-section-sm lg:col-start-1 lg:row-start-2">
            <EventDetails event={event} />
            <SuitBlock
              event={event}
              info={info}
              position={deck.index + 1}
              total={deck.deck.length}
            />
            <DeckNav event={event} deck={deck} />
          </div>
        </GameStartIntro>
        {/* End-of-content marker; also clears the mobile bottom bar. */}
        <div id={END_ID} aria-hidden="true" className="h-20 lg:hidden" />
      </PageMain>

      <MobileRegisterBar registerId={PANEL_REGISTER_ID} endId={END_ID}>
        <div className="mx-auto flex max-w-content items-center gap-3">
          <a
            href={`#${PANEL_ID}`}
            className="flex min-h-11 min-w-0 flex-1 flex-col justify-center"
          >
            {prize ? (
              <span className="font-mono text-body font-medium text-gold-400 tabular-nums">
                <PrizeAmount label={prize} />
              </span>
            ) : (
              <span className="truncate text-small font-semibold text-paper-100">
                {event.name}
              </span>
            )}
            <span className="label text-ash-400 underline decoration-ink-700 underline-offset-4">
              Details
            </span>
          </a>
          <RegisterAction url={event.registerUrl} size="md" className="shrink-0" />
        </div>
      </MobileRegisterBar>
    </>
  );
}
