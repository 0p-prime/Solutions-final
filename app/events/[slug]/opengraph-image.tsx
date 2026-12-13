import { getEventBySlug, getEvents, getSite, formatPrizeINR } from "@/lib/data";
import { OG_SIZE, renderOg } from "@/lib/og";

export const dynamic = "force-static";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Event card";

export function generateStaticParams() {
  return getEvents().map((e) => ({ slug: e.slug }));
}

const SUIT_GLYPH = { spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" } as const;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const site = getSite();
  const event = getEventBySlug(slug);
  if (!event) {
    return renderOg({
      kicker: `${site.name.toUpperCase()} ${site.edition}`,
      title: site.theme,
    });
  }
  const meta = [
    `DIFFICULTY: ${SUIT_GLYPH[event.suit]} ${event.rank} · ${event.mode.toUpperCase()}`,
  ];
  // the mono font has no rupee sign: "INR 15,000"
  if (event.prizeINR !== null)
    meta.push(`PRIZE ${formatPrizeINR(event.prizeINR).replace("₹", "INR ")}`);
  return renderOg({
    kicker: `${site.name.toUpperCase()} ${site.edition} · GAME START`,
    title: event.name,
    meta,
    footnote: event.tagline,
    card: { suit: event.suit, rank: event.rank },
  });
}
