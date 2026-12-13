import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEventBySlug, getEvents, getSite, getSuits, type EventItem } from "@/lib/data";
import { PageMain } from "@/components/layout/PageMain";
import { SUIT_META } from "@/components/ui";
import { DeckNav } from "@/components/sections/event/DeckNav";
import { EventDetails } from "@/components/sections/event/EventDetails";
import { EventHero, EventHeroCard } from "@/components/sections/event/EventHero";
import {
  EventInfoPanel,
  PANEL_REGISTER_ID,
} from "@/components/sections/event/EventInfoPanel";
import { GameStartIntro } from "@/components/sections/event/GameStartIntro";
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
        {/* Phones: card, name and facts, prize and Register, then the rest, in one column.
            lg+: the card and the Register box stay in a sticky left column while the
            name, facts and sections scroll on the right. */}
        <GameStartIntro className="grid grid-cols-1 gap-y-10 lg:grid-cols-[17rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-section-sm xl:grid-cols-[19rem_minmax(0,1fr)] xl:gap-x-28">
          <div className="lg:col-start-2 lg:row-start-1">
            <EventHero event={event} />
          </div>

          <div className="contents lg:sticky lg:top-24 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:block lg:self-start">
            <div className="order-first lg:order-none">
              <EventHeroCard event={event} />
            </div>
            <div className="lg:mt-8">
              <EventInfoPanel event={event} />
            </div>
          </div>

          <div className="mt-6 space-y-section-sm lg:col-start-2 lg:row-start-2 lg:mt-0">
            <EventDetails event={event} />
            <SuitBlock
              event={event}
              info={info}
              position={deck.index + 1}
              total={deck.deck.length}
            >
              <DeckNav event={event} deck={deck} />
            </SuitBlock>
          </div>
        </GameStartIntro>
        {/* End-of-content marker; also clears the mobile bottom bar. */}
        <div id={END_ID} aria-hidden="true" className="h-20 lg:hidden" />
      </PageMain>

      <MobileRegisterBar registerId={PANEL_REGISTER_ID} endId={END_ID}>
        <div className="mx-auto flex max-w-content items-center gap-4">
          <p className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate font-semibold text-paper-100">{event.name}</span>
            {prize && (
              <span className="mt-0.5 text-small text-gold-400 tabular-nums">
                {prize} in prizes
              </span>
            )}
          </p>
          <RegisterAction url={event.registerUrl} size="md" className="shrink-0" />
        </div>
      </MobileRegisterBar>
    </>
  );
}
