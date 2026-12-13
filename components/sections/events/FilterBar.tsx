"use client";

import { useId, type KeyboardEvent, type RefObject } from "react";
import { Search, X } from "lucide-react";
import type { Suit } from "@/lib/data";
import { ToggleGroup, ToggleGroupItem } from "@/components/primitives/toggle-group";
import { SuitIcon } from "@/components/ui/SuitIcon";
import { SUIT_META } from "@/components/ui/suits";
import { MAX_QUERY_LENGTH, MODE_KEYS, SUIT_KEYS, type ModeFilter } from "./filters";

interface FilterBarProps {
  suit: Suit | null;
  mode: ModeFilter | null;
  query: string;
  /** Suits that have at least one event (no option for empty suits). */
  suits: readonly Suit[];
  onSuit?: (suit: Suit | null) => void;
  onMode?: (mode: ModeFilter | null) => void;
  onQuery?: (q: string) => void;
  /** Focus target for "Reset filters" (the "All" suit option). */
  allChipRef?: RefObject<HTMLButtonElement | null>;
}

const MODE_LABEL: Record<ModeFilter, string> = { online: "Online", offline: "Offline" };

/** Toggle-group values for "no filter" (the URL simply leaves the key out). */
const ALL = "all";

/** A quiet segmented control: one dark track, the chosen option lifted a step. */
const TRACK = "shrink-0 gap-0.5 rounded-full bg-ink-900 p-0.5";
const OPTION =
  "h-10 min-w-10 touch-manipulation rounded-full px-3.5 text-[0.9375rem] font-medium text-ash-400 transition-colors duration-150 hover:bg-transparent hover:text-paper-100 focus-visible:ring-2 focus-visible:ring-paper-100 data-[state=on]:bg-paper-100/16 data-[state=on]:text-paper-100 motion-reduce:transition-none";

/**
 * Search plus two single-select toggle groups (suit, mode). Sticky under the nav. On
 * phones the search row sits above the options and slides under the nav once the bar
 * sticks, so only the options stay pinned; focusing the search box brings it back.
 * Choosing the selected option again clears that filter, as does "All" / "Any".
 */
export function FilterBar({
  suit,
  mode,
  query,
  suits,
  onSuit,
  onMode,
  onQuery,
  allChipRef,
}: FilterBarProps) {
  const searchId = useId();

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape" && query) {
      e.preventDefault();
      onQuery?.("");
    }
  };

  return (
    <div
      role="search"
      aria-label="Filter games"
      className="sticky -top-2 z-30 -mx-5 flex flex-col gap-2 bg-ink-950 px-5 py-2 shadow-[0_0_0_100vmax_var(--color-ink-950),0_1px_0_100vmax_var(--color-ink-700)] [clip-path:inset(0_-100vmax_-1px)] has-[input:focus]:top-13 md:top-13 md:-mx-10 md:flex-row md:flex-wrap md:items-center md:gap-3 md:px-10 md:py-3"
    >
      <div className="relative md:w-full lg:w-64">
        <label htmlFor={searchId} className="sr-only">
          Search games
        </label>
        <Search
          aria-hidden="true"
          strokeWidth={2.25}
          className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ash-400"
        />
        <input
          id={searchId}
          type="search"
          name="q"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          maxLength={MAX_QUERY_LENGTH}
          placeholder="Search games"
          value={query}
          onChange={(e) => onQuery?.(e.target.value)}
          onKeyDown={onSearchKey}
          readOnly={!onQuery}
          className="h-11 w-full rounded-full bg-ink-900 pr-11 pl-10 text-[1rem] text-paper-100 transition-colors duration-150 placeholder:text-ash-400 hover:bg-ink-800 focus-visible:bg-ink-800 motion-reduce:transition-none md:text-[0.9375rem] [&::-webkit-search-cancel-button]:appearance-none"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onQuery?.("")}
            className="absolute top-0 right-0 inline-flex size-11 items-center justify-center rounded-full text-ash-400 transition-colors hover:text-paper-100"
          >
            <X aria-hidden="true" className="size-4" strokeWidth={2.25} />
          </button>
        )}
      </div>

      {/* One row of options; scrolls sideways on narrow phones. */}
      <div className="-mx-5 flex [scrollbar-width:none] items-center gap-2 overflow-x-auto overscroll-x-contain [mask-image:linear-gradient(to_right,#000_calc(100%-2rem),transparent)] px-5 md:mx-0 md:gap-3 md:overflow-visible md:[mask-image:none] md:px-0 [&::-webkit-scrollbar]:hidden">
        <ToggleGroup
          type="single"
          spacing={1}
          aria-label="Suit"
          value={suit ?? ALL}
          onValueChange={(v) => onSuit?.(v && v !== ALL ? (v as Suit) : null)}
          className={TRACK}
        >
          <ToggleGroupItem
            ref={allChipRef}
            value={ALL}
            aria-label="All suits"
            className={OPTION}
          >
            All
          </ToggleGroupItem>
          {SUIT_KEYS.filter((s) => suits.includes(s)).map((s) => (
            <ToggleGroupItem
              key={s}
              value={s}
              aria-label={SUIT_META[s].label}
              className={`${OPTION} max-md:px-3`}
            >
              <SuitIcon suit={s} size="1rem" />
              <span className="hidden md:inline">{SUIT_META[s].label}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <ToggleGroup
          type="single"
          spacing={1}
          aria-label="Mode"
          value={mode ?? ALL}
          onValueChange={(v) => onMode?.(v && v !== ALL ? (v as ModeFilter) : null)}
          className={TRACK}
        >
          <ToggleGroupItem value={ALL} aria-label="Any mode" className={OPTION}>
            Any
          </ToggleGroupItem>
          {MODE_KEYS.map((m) => (
            <ToggleGroupItem key={m} value={m} className={OPTION}>
              {MODE_LABEL[m]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  );
}
