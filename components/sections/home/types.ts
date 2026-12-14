import type { Rank, SiteData, Sponsor, Suit } from "@/lib/data";

export interface ChapterData {
  suit: Suit;
  /** What this kind of game tests (data/events.json suits[].rule). */
  rule: string;
  kanji: string;
  /** "Physical", "Psychological", ... (first part of the suit meaning). */
  meaning: string;
  /** "robotics, hardware, circuits" (rest of the suit meaning). */
  detail: string;
  /** How many games the suit holds. */
  total: number;
  /** Example events for this suit, best rank first. */
  events: { slug: string; name: string; rank: string }[];
}

export interface StatData {
  id: string;
  label: string;
  value: string | number;
}

export interface FeaturedGame {
  slug: string;
  name: string;
  suit: Suit;
  rank: Rank;
  /** Formatted prize ("₹15,000") or null. */
  prize: string | null;
  mode: "online" | "offline" | "hybrid";
  /** The suit's kind of game: "Physical", "Psychological", ... */
  kind: string;
}

export interface HomeData {
  name: string;
  edition: string;
  theme: string;
  tagline: string;
  registerUrl: string;
  /** ISO start date for the visa countdown, or null while dates are a placeholder. */
  visaTarget: string | null;
  /** Mono line shown on the airship panel while dates are unknown. */
  visaLabel: string;
  datesLabel: string;
  chapters: ChapterData[];
  stats: StatData[];
  statsSource: string;
  featured: FeaturedGame[];
  about: SiteData["about"];
  /** Samurai showcase copy with the game count filled in. */
  showcase: SiteData["showcase"];
  organiser: string;
  /** Title + gold sponsors for the teaser strip. */
  sponsors: Sponsor[];
}
