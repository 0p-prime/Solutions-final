"use client";

import { useId, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import type { Suit } from "@/lib/data";
import { SuitIcon } from "@/components/ui/SuitIcon";
import { SUIT_META } from "@/components/ui/suits";
import { MAX_QUERY_LENGTH, MODE_KEYS, SUIT_KEYS, type ModeFilter } from "./filters";

interface FilterBarProps {
  suit: Suit | null;
  mode: ModeFilter | null;
  query: string;
  /** Suits that have at least one event (chips for empty suits are not shown). */
  suits: readonly Suit[];
  onSuit?: (suit: Suit | null) => void;
  onMode?: (mode: ModeFilter | null) => void;
  onQuery?: (q: string) => void;
  /** Focus target for "Reset filters" (the "All" suit chip). */
  allChipRef?: RefObject<HTMLButtonElement | null>;
}

const MODE_LABEL: Record<ModeFilter, string> = { online: "Online", offline: "Offline" };
const MODE_DOT: Record<ModeFilter, string> = {
  online: "bg-neon-cyan",
  offline: "bg-paper-100",
};

function Chip({
  pressed,
  onClick,
  className = "",
  children,
  label,
  chipRef,
}: {
  pressed: boolean;
  onClick?: () => void;
  className?: string;
  children: ReactNode;
  /** Accessible name when the visible content is shortened (mobile icon-only chips). */
  label?: string;
  chipRef?: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <button
      ref={chipRef}
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      data-cursor="FILTER"
      onClick={onClick}
      className={`inline-flex min-h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center gap-2 rounded-xs border px-3 label whitespace-nowrap transition-[background-color,border-color,color] duration-150 motion-reduce:transition-none ${
        pressed
          ? "border-paper-100 bg-paper-100/12 text-paper-50"
          : "border-ink-700 bg-ink-900 text-paper-100/75 hover:border-paper-100/45 hover:text-paper-100"
      } ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * Suit chips, mode chips and search. Sticky under the nav. On phones the search row sits
 * above the chips and slides under the nav once the bar sticks, so only the chips stay
 * pinned; focusing the search box brings the whole bar back into view.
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
      className="sticky top-1 z-30 -mx-5 flex flex-col gap-2 bg-ink-950 px-5 py-2 shadow-[0_0_0_100vmax_var(--color-ink-950),0_1px_0_100vmax_var(--color-ink-700)] [clip-path:inset(0_-100vmax_-1px)] has-[input:focus]:top-16 md:top-16 md:-mx-10 md:flex-row md:flex-wrap md:items-center md:gap-x-6 md:gap-y-3 md:px-10 md:py-3 lg:top-20"
    >
      {/* Search first (phones: the row that tucks under the nav once the bar sticks). */}
      <div className="relative md:w-full xl:w-72">
        <label htmlFor={searchId} className="sr-only">
          Search games
        </label>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ash-400"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </svg>
        <input
          id={searchId}
          type="search"
          name="q"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          maxLength={MAX_QUERY_LENGTH}
          placeholder="Search games, e.g. robo…"
          value={query}
          onChange={(e) => onQuery?.(e.target.value)}
          onKeyDown={onSearchKey}
          readOnly={!onQuery}
          className="h-11 w-full rounded-xs border border-ink-700 bg-ink-900 pr-11 pl-10 text-[1rem] text-paper-100 transition-colors duration-150 placeholder:text-ash-400 hover:border-paper-100/40 focus-visible:border-paper-100 motion-reduce:transition-none md:text-small [&::-webkit-search-cancel-button]:appearance-none"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            data-cursor="CLEAR"
            onClick={() => onQuery?.("")}
            className="absolute top-0 right-0 inline-flex size-11 items-center justify-center text-ash-400 transition-colors hover:text-paper-100"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </div>

      {/* Chips: one row; scrolls sideways on narrow phones. */}
      <div className="-mx-5 flex [scrollbar-width:none] items-center gap-1.5 overflow-x-auto overscroll-x-contain [mask-image:linear-gradient(to_right,#000_calc(100%-2rem),transparent)] px-5 md:mx-0 md:gap-6 md:overflow-visible md:[mask-image:none] md:px-0 [&::-webkit-scrollbar]:hidden">
        <div role="group" aria-label="Suit" className="flex items-center gap-1.5">
          <span aria-hidden="true" className="mr-1.5 hidden label text-ash-400 xl:inline">
            Suit
          </span>
          <Chip
            pressed={suit === null}
            onClick={() => onSuit?.(null)}
            chipRef={allChipRef}
            label="All suits"
          >
            All
          </Chip>
          {SUIT_KEYS.filter((s) => suits.includes(s)).map((s) => (
            <Chip
              key={s}
              pressed={suit === s}
              onClick={() => onSuit?.(suit === s ? null : s)}
              label={SUIT_META[s].label}
            >
              <SuitIcon suit={s} size="1rem" />
              <span className="hidden md:inline">{SUIT_META[s].label}</span>
            </Chip>
          ))}
        </div>
        <span
          aria-hidden="true"
          className="mx-1.5 h-6 w-px shrink-0 bg-ink-700 md:hidden"
        />
        <div role="group" aria-label="Mode" className="flex items-center gap-1.5">
          <span aria-hidden="true" className="mr-1.5 hidden label text-ash-400 xl:inline">
            Mode
          </span>
          {MODE_KEYS.map((m) => (
            <Chip
              key={m}
              pressed={mode === m}
              onClick={() => onMode?.(mode === m ? null : m)}
            >
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-full ${MODE_DOT[m]}`}
              />
              {MODE_LABEL[m]}
            </Chip>
          ))}
        </div>
      </div>
    </div>
  );
}
