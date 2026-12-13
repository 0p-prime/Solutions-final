/**
 * Pure helpers for the event detail page (server-safe, no client code).
 * Everything here derives from data/events.json; nothing is invented.
 */
import {
  formatPrizeINR,
  getEventsBySuitSorted,
  type EventItem,
  type Rank,
} from "@/lib/data";

/** "The King of Spades": face cards and the Ace by name, number cards as digits. */
export const RANK_NAME: Record<Rank, string> = {
  A: "Ace",
  K: "King",
  Q: "Queen",
  J: "Jack",
  "10": "10",
  "9": "9",
  "8": "8",
  "7": "7",
  "6": "6",
  "5": "5",
  "4": "4",
  "3": "3",
  "2": "2",
};

export const MODE_LABEL: Record<EventItem["mode"], string> = {
  online: "Online",
  offline: "Offline",
  hybrid: "Hybrid",
};

export interface EventFact {
  label: string;
  value: string;
  /** Club still has to confirm this field (events.json needsReview): dev-only badge. */
  review: boolean;
}

/** Facts for the list under the name, in reading order. Null fields are dropped, never "TBA". */
export function buildFacts(event: EventItem): EventFact[] {
  const r = new Set(event.needsReview);
  const facts: EventFact[] = [
    { label: "Mode", value: MODE_LABEL[event.mode], review: false },
  ];
  if (event.location)
    facts.push({ label: "Location", value: event.location, review: r.has("location") });
  if (event.teamSize)
    facts.push({ label: "Team size", value: event.teamSize, review: r.has("teamSize") });
  if (event.dates)
    facts.push({ label: "Dates", value: event.dates, review: r.has("dates") });
  return facts;
}

export const prizeLabel = (event: EventItem): string | null =>
  event.prizeINR === null ? null : formatPrizeINR(event.prizeINR);

/** Digits only, for tel: and wa.me links. */
const digitsOf = (phone: string) => phone.replace(/\D/g, "");

export const telHref = (phone: string): string => {
  const trimmed = phone.trim();
  return `tel:${trimmed.startsWith("+") ? "+" : ""}${digitsOf(trimmed)}`;
};

/**
 * wa.me needs the full international number without "+". A bare 10-digit number is an
 * Indian mobile (the fest is in Pune), so it gets the 91 country code.
 */
export const whatsappHref = (phone: string): string => {
  const d = digitsOf(phone);
  return `https://wa.me/${d.length === 10 ? `91${d}` : d}`;
};

export interface SuitDeck {
  /** All games of the suit, highest rank first. */
  deck: EventItem[];
  index: number;
  prev: EventItem | null;
  next: EventItem | null;
}

/** Neighbours within the suit by rank order. Stops at the ends (no wrap). */
export function getSuitDeck(event: EventItem): SuitDeck {
  const deck = getEventsBySuitSorted(event.suit);
  const index = deck.findIndex((e) => e.slug === event.slug);
  return {
    deck,
    index,
    prev: index > 0 ? deck[index - 1] : null,
    next: index >= 0 && index < deck.length - 1 ? deck[index + 1] : null,
  };
}

/** Splits a description on blank lines into paragraphs. */
export const paragraphs = (text: string): string[] =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
