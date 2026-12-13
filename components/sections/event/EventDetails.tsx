import type { EventItem } from "@/lib/data";
import { Button } from "@/components/ui";
import { EventSection, plural } from "./EventSection";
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
          <div className="max-w-prose space-y-4 text-pretty text-paper-100/90">
            {about.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </EventSection>
      )}

      {event.rounds.length > 0 && (
        <EventSection
          id="rounds"
          title="Rounds"
          meta={plural(event.rounds.length, "round")}
        >
          <RoundsTimeline rounds={event.rounds} />
        </EventSection>
      )}

      {event.rules.length > 0 && (
        <EventSection id="rules" title="Rules" meta={plural(event.rules.length, "rule")}>
          <ol className="divide-y divide-ink-700/70">
            {event.rules.map((rule, i) => (
              <li key={i} className="grid grid-cols-[2.5rem_1fr] gap-x-3 py-3.5">
                <span className="pt-0.5 font-mono text-small text-gold-400 tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="max-w-prose text-pretty text-paper-100/90">{rule}</span>
              </li>
            ))}
          </ol>
        </EventSection>
      )}

      {event.coordinators.length > 0 && (
        <EventSection
          id="coordinators"
          title="Coordinators"
          meta={plural(event.coordinators.length, "contact")}
        >
          <ul className="grid gap-4 sm:grid-cols-2">
            {event.coordinators.map((c) => (
              <li
                key={c.name}
                className="flex flex-col gap-4 border border-ink-700 bg-ink-900 p-5"
              >
                <div>
                  <h3 className="font-display text-h3 font-bold text-paper-100">
                    {c.name}
                  </h3>
                  {c.phone && (
                    <p className="mt-1 font-mono text-small text-ash-400 tabular-nums">
                      {c.phone}
                    </p>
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
        <EventSection id="faq" title="FAQ" meta={plural(event.faq.length, "question")}>
          <div>
            {event.faq.map((item, i) => (
              <details key={i} className="group border-b border-ink-700">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium text-paper-100 transition-colors duration-200 hover:text-paper-50 motion-reduce:transition-none [&::-webkit-details-marker]:hidden">
                  <span className="text-pretty">{item.question}</span>
                  <span
                    aria-hidden="true"
                    className="relative size-4 shrink-0 text-blood-500 before:absolute before:inset-x-0 before:top-1/2 before:h-0.5 before:-translate-y-1/2 before:bg-current after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:bg-current after:transition-transform after:duration-200 group-open:after:scale-y-0 motion-reduce:after:transition-none"
                  />
                </summary>
                <p className="max-w-prose pb-5 text-pretty text-paper-100/80">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </EventSection>
      )}
    </>
  );
}
