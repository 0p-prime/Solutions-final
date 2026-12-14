import {
  formatPrizeINR,
  getEvents,
  getFest,
  getSite,
  getSponsors,
  getSuits,
  type Suit,
} from "@/lib/data";
import { SUIT_ORDER } from "@/components/ui";
import { HomeExperience } from "@/components/sections/home/HomeExperience";
import type { HomeData } from "@/components/sections/home/types";

const RANK_ORDER = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"];

function buildHomeData(): HomeData {
  const site = getSite();
  const fest = getFest();
  const suits = getSuits();
  const events = getEvents();

  const chapters = SUIT_ORDER.map((suit: Suit) => {
    const info = suits[suit];
    const [meaning, ...rest] = info.meaning.split(":");
    return {
      suit,
      rule: info.rule,
      kanji: info.kanji,
      meaning: meaning.trim(),
      detail: rest.join(":").trim(),
      total: events.filter((e) => e.suit === suit).length,
      events: events
        .filter((e) => e.suit === suit)
        .sort((a, b) => RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank))
        .slice(0, 4)
        .map((e) => ({ slug: e.slug, name: e.name, rank: e.rank })),
    };
  });

  return {
    name: site.name,
    edition: site.edition,
    theme: site.theme,
    tagline: site.tagline,
    registerUrl: site.unstopFestUrl || fest.unstopFestUrl,
    visaTarget: site.dates.start,
    visaLabel: site.dates.start ? "" : "VISA · DATES TBA",
    datesLabel: site.dates.label,
    chapters,
    stats: site.stats.items.map((s) => ({ id: s.id, label: s.label, value: s.value })),
    statsSource: site.stats.source,
    featured: SUIT_ORDER.flatMap((suit: Suit) => {
      const king = events.find((e) => e.suit === suit && e.rank === "K");
      if (!king) return [];
      return [
        {
          slug: king.slug,
          name: king.name,
          suit,
          rank: king.rank,
          prize: king.prizeINR === null ? null : formatPrizeINR(king.prizeINR),
          mode: king.mode,
          kind: suits[suit].meaning.split(":")[0].trim(),
        },
      ];
    }),
    about: site.about,
    showcase: site.showcase && {
      ...site.showcase,
      beats: site.showcase.beats.map((b) => ({
        ...b,
        body: b.body.replace("{games}", String(events.length)),
      })),
    },
    organiser: site.organiser,
    sponsors: getSponsors().sponsors.filter(
      (s) => s.tier === "title" || s.tier === "gold",
    ),
  };
}

export default function HomePage() {
  return (
    <main id="main">
      <HomeExperience data={buildHomeData()} />
    </main>
  );
}
