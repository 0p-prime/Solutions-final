"use client";

import { useCallback, useDeferredValue, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Suit } from "@/lib/data";
import { useLenis } from "@/lib/smooth-scroll";
import { EventsBrowser } from "./EventsBrowser";
import {
  parseMode,
  parseQuery,
  parseSuit,
  type ModeFilter,
  type SuitGroupData,
} from "./filters";

/** Typing pause before the search text is written to the URL and announced. */
const QUERY_COMMIT_MS = 250;
/** Nav height + sticky filter bar, used to keep the first results below the bar. */
const RESULTS_OFFSET_PX = 144;

type ParamPatch = Partial<Record<"suit" | "mode" | "q", string | null>>;

/**
 * Patches the query string with history.replaceState (no navigation, no scroll, no RSC
 * fetch). Next.js syncs replaceState into useSearchParams, so the URL stays the single
 * source of truth for suit and mode and links stay shareable.
 */
function writeParams(patch: ParamPatch) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(patch)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const qs = params.toString();
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${qs ? `?${qs}` : ""}`,
  );
}

/**
 * /events state: suit and mode come straight from the URL; the search text is local while
 * typing and committed to `?q=` after a short pause. Must sit inside <Suspense>.
 */
export function EventsExplorer({ groups }: { groups: SuitGroupData[] }) {
  const params = useSearchParams();
  const lenis = useLenis();
  const suit = parseSuit(params.get("suit"));
  const mode = parseMode(params.get("mode"));
  const urlQ = parseQuery(params.get("q"));

  const [q, setQ] = useState(urlQ);
  /** Last q this component wrote to the URL (or adopted from it). */
  const [committedQ, setCommittedQ] = useState(urlQ);
  const [seenUrlQ, setSeenUrlQ] = useState(urlQ);

  // The URL changed from outside (e.g. the nav's Events link while already here): adopt it.
  if (urlQ !== seenUrlQ) {
    setSeenUrlQ(urlQ);
    if (urlQ !== committedQ) {
      setQ(urlQ);
      setCommittedQ(urlQ);
    }
  }

  // Commit the typed query to the URL after a pause.
  useEffect(() => {
    const next = parseQuery(q);
    if (next === committedQ) return;
    const t = window.setTimeout(() => {
      writeParams({ q: next || null });
      setCommittedQ(next);
    }, QUERY_COMMIT_MS);
    return () => window.clearTimeout(t);
  }, [q, committedQ]);

  /** If the reader has scrolled into the results, bring the top of the results back. */
  const keepResultsInView = useCallback(() => {
    const anchor = document.getElementById("events-results");
    if (!anchor) return;
    const top = anchor.getBoundingClientRect().top + window.scrollY - RESULTS_OFFSET_PX;
    if (window.scrollY <= top) return;
    if (lenis) lenis.scrollTo(top, { immediate: true });
    else window.scrollTo({ top });
  }, [lenis]);

  const commitWith = (patch: ParamPatch) => {
    const next = parseQuery(q);
    writeParams({ ...patch, q: next || null });
    setCommittedQ(next);
    keepResultsInView();
  };

  const deferredQ = useDeferredValue(q);

  return (
    <EventsBrowser
      groups={groups}
      suit={suit}
      mode={mode}
      query={q}
      filterQuery={deferredQ}
      announceQuery={committedQ}
      onSuit={(s: Suit | null) => commitWith({ suit: s })}
      onMode={(m: ModeFilter | null) => commitWith({ mode: m })}
      onQuery={setQ}
      onReset={() => {
        writeParams({ suit: null, mode: null, q: null });
        setQ("");
        setCommittedQ("");
      }}
    />
  );
}
