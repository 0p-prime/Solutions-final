/**
 * Pure filter logic for /events, shared by the server page (types, search text) and the
 * client explorer. URL shape: `?suit=diamonds&mode=online&q=robo` (docs/03).
 * Type-only imports from lib/data, so the data files never reach the client bundle.
 */
import type { Rank, Suit } from "@/lib/data";

export type EventMode = "online" | "offline" | "hybrid";
export type ModeFilter = "online" | "offline";

/** What one card needs: the server pre-formats the prize and the search text. */
export interface EventCardData {
  slug: string;
  name: string;
  suit: Suit;
  rank: Rank;
  /** Formatted prize (formatPrizeINR) or null when unknown. */
  prize: string | null;
  mode: EventMode;
  /** Normalised text the search box matches against. */
  search: string;
}

export interface SuitGroupData {
  suit: Suit;
  /** What kind of games the suit holds (data/events.json suits.meaning). */
  meaning: string;
  /** Sorted by rank, A high. */
  events: EventCardData[];
}

export interface Filters {
  suit: Suit | null;
  mode: ModeFilter | null;
  q: string;
}

export const SUIT_KEYS: readonly Suit[] = ["spades", "hearts", "diamonds", "clubs"];
export const MODE_KEYS: readonly ModeFilter[] = ["online", "offline"];
export const MAX_QUERY_LENGTH = 60;

export const parseSuit = (v: string | null): Suit | null =>
  v && (SUIT_KEYS as readonly string[]).includes(v) ? (v as Suit) : null;

export const parseMode = (v: string | null): ModeFilter | null =>
  v && (MODE_KEYS as readonly string[]).includes(v) ? (v as ModeFilter) : null;

export const parseQuery = (v: string | null): string =>
  (v ?? "").trim().slice(0, MAX_QUERY_LENGTH);

/** Lower-case, accents stripped, punctuation collapsed to single spaces. */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim();
}

/** Hybrid events count as both online and offline. */
const modeMatches = (mode: EventMode, filter: ModeFilter | null) =>
  filter === null || mode === filter || mode === "hybrid";

/** Applies the filters; groups left with no events are dropped. Every query word must match. */
export function filterGroups(groups: SuitGroupData[], f: Filters): SuitGroupData[] {
  const words = normalize(f.q).split(" ").filter(Boolean);
  const out: SuitGroupData[] = [];
  for (const g of groups) {
    if (f.suit && g.suit !== f.suit) continue;
    const events = g.events.filter(
      (e) => modeMatches(e.mode, f.mode) && words.every((w) => e.search.includes(w)),
    );
    if (events.length > 0) out.push(events === g.events ? g : { ...g, events });
  }
  return out;
}

export const countEvents = (groups: SuitGroupData[]) =>
  groups.reduce((n, g) => n + g.events.length, 0);

export const hasActiveFilters = (f: Filters) =>
  f.suit !== null || f.mode !== null || f.q.trim() !== "";
