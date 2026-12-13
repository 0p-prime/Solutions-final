import type { EventItem } from "@/lib/data";

/**
 * Rounds in order. A real sequence, so each carries its number in a small disc; the
 * screen-reader text says "Round 1".
 */
export function RoundsTimeline({ rounds }: { rounds: EventItem["rounds"] }) {
  return (
    <ol className="space-y-6">
      {rounds.map((round, i) => (
        <li key={`${i}-${round.name}`} className="grid grid-cols-[2rem_1fr] gap-x-4">
          <span className="grid size-8 place-items-center rounded-full bg-ink-900 text-small font-semibold text-paper-100 tabular-nums">
            <span className="sr-only">Round </span>
            {i + 1}
          </span>
          <div className="pt-1">
            <h3 className="font-semibold text-paper-100">{round.name}</h3>
            {round.description && (
              <p className="mt-1.5 max-w-[38rem] text-pretty text-ash-400">
                {round.description}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
