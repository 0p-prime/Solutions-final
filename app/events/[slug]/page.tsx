import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatPrizeINR, getEventBySlug, getEvents } from "@/lib/data";
import { PageMain } from "@/components/layout/PageMain";
import { Button, SectionHeader, SuitIcon, SUIT_META, Tag } from "@/components/ui";

export const dynamicParams = false;

export function generateStaticParams() {
  return getEvents().map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = getEventBySlug(slug);
  if (!event) return {};
  return {
    title: event.name,
    description: event.tagline ?? event.description ?? `${event.name} at Solutions 2K27.`,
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
  const meta = SUIT_META[event.suit];

  const facts: { label: string; value: string }[] = [];
  if (event.prizeINR !== null)
    facts.push({ label: "Prize", value: formatPrizeINR(event.prizeINR) });
  if (event.location) facts.push({ label: "Location", value: event.location });
  if (event.teamSize) facts.push({ label: "Team size", value: event.teamSize });
  if (event.dates) facts.push({ label: "Dates", value: event.dates });

  return (
    <PageMain>
      <SectionHeader
        as="h1"
        label={`Game · ${meta.label} ${event.rank}`}
        title={event.name}
        kanji={meta.glyph}
      >
        {event.tagline}
      </SectionHeader>

      <div className="mt-section-sm flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-2 border border-ink-700 bg-ink-900 px-3 py-2">
          <span className="font-display text-h3 font-bold text-gold-400">
            {event.rank}
          </span>
          <SuitIcon suit={event.suit} size="1.5rem" title={meta.label} />
        </span>
        <Tag kind={event.mode}>{event.mode}</Tag>
        {event.teamSize && <Tag kind="team">Team: {event.teamSize}</Tag>}
        {event.prizeINR !== null && (
          <Tag kind="prize">{formatPrizeINR(event.prizeINR)}</Tag>
        )}
      </div>

      <div className="mt-10 grid gap-10 md:grid-cols-[1fr_20rem]">
        <div>
          {event.description && (
            <>
              <h2 className="label text-neon-cyan">About</h2>
              <p className="mt-3 max-w-2xl">{event.description}</p>
            </>
          )}
          <p className="mt-6 text-small text-ash-400">
            Placeholder layout. Rounds, rules and coordinators arrive in Stage 2.
          </p>
        </div>

        <aside
          aria-label="Event details"
          className="h-fit border border-ink-700 bg-ink-900 p-5 md:sticky md:top-28"
        >
          {facts.length > 0 && (
            <dl className="mb-5 space-y-3">
              {facts.map((f) => (
                <div key={f.label}>
                  <dt className="label text-ash-400">{f.label}</dt>
                  <dd className="mt-0.5 text-paper-100">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {event.registerUrl && (
            <Button href={event.registerUrl} size="lg" arrow className="w-full">
              Register on Unstop
            </Button>
          )}
        </aside>
      </div>
    </PageMain>
  );
}
