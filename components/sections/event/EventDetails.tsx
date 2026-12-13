import type { EventItem } from "@/lib/data";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/primitives/accordion";
import { Button } from "@/components/ui";
import { EventSection } from "./EventSection";
import { RoundsTimeline } from "./RoundsTimeline";
import { paragraphs, telHref, whatsappHref } from "./event-utils";

/**
 * About, Rounds, Rules, Coordinators and FAQ. Each block renders only when its data
 * exists: empty sections are omitted entirely, never filled with "TBA".
 */
export function EventDetails({ event }: { event: EventItem }) {
  const about = event.description ? paragraphs(event.description) : [];
  return (
    <>
      {about.length > 0 && (
        <EventSection id="about" title="About">
          <div className="max-w-[38rem] space-y-4 text-pretty text-paper-100/90">
            {about.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </EventSection>
      )}

      {event.rounds.length > 0 && (
        <EventSection id="rounds" title="Rounds">
          <RoundsTimeline rounds={event.rounds} />
        </EventSection>
      )}

      {event.rules.length > 0 && (
        <EventSection id="rules" title="Rules">
          <ol className="max-w-[38rem] list-decimal space-y-3 pl-5 text-pretty text-paper-100/90 marker:text-ash-400 marker:tabular-nums">
            {event.rules.map((rule, i) => (
              <li key={i} className="pl-1.5">
                {rule}
              </li>
            ))}
          </ol>
        </EventSection>
      )}

      {event.coordinators.length > 0 && (
        <EventSection id="coordinators" title="Coordinators">
          <ul className="grid gap-3 sm:grid-cols-2">
            {event.coordinators.map((c) => (
              <li
                key={c.name}
                className="flex flex-col gap-5 rounded-tile-sm bg-ink-900 p-6"
              >
                <div>
                  <h3 className="font-semibold text-paper-100">{c.name}</h3>
                  {c.phone && (
                    <p className="mt-1 text-small text-ash-400 tabular-nums">{c.phone}</p>
                  )}
                  {c.email && (
                    <p className="mt-1 text-small break-all text-ash-400">{c.email}</p>
                  )}
                </div>
                {(c.phone || c.email) && (
                  <div className="mt-auto flex flex-wrap gap-2">
                    {c.phone && (
                      <>
                        <Button
                          href={telHref(c.phone)}
                          variant="secondary"
                          aria-label={`Call ${c.name}`}
                        >
                          Call
                        </Button>
                        <Button
                          href={whatsappHref(c.phone)}
                          variant="secondary"
                          aria-label={`WhatsApp ${c.name} (opens in a new tab)`}
                        >
                          WhatsApp
                        </Button>
                      </>
                    )}
                    {c.email && (
                      <Button
                        href={`mailto:${c.email}`}
                        variant="secondary"
                        aria-label={`Email ${c.name}`}
                      >
                        Email
                      </Button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </EventSection>
      )}

      {event.faq.length > 0 && (
        <EventSection id="faq" title="Questions">
          <Accordion
            type="multiple"
            className="max-w-[38rem] border-t border-ink-700 motion-reduce:[&_[data-slot=accordion-content]]:animate-none"
          >
            {event.faq.map((item, i) => (
              <AccordionItem
                key={i}
                value={`q${i}`}
                className="border-b border-ink-700 last:border-b"
              >
                <AccordionTrigger className="min-h-14 items-center rounded-none py-4 [font-size:var(--text-body)] font-medium text-paper-100 hover:no-underline focus-visible:ring-2 focus-visible:ring-paper-100 [&>svg]:size-5 [&>svg]:translate-y-0">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent className="pb-5 [font-size:var(--text-body)] text-pretty text-ash-400">
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </EventSection>
      )}
    </>
  );
}
