import type { ReactNode } from "react";

/**
 * One content block of the event page: display h2 on a hairline, with an optional count
 * on the right (e.g. "3 rounds"), like a ledger entry. Quiet on purpose: the hero is loud.
 */
export function EventSection({
  id,
  title,
  meta,
  children,
}: {
  id: string;
  title: string;
  meta?: string;
  children: ReactNode;
}) {
  const headingId = `${id}-title`;
  return (
    <section id={id} aria-labelledby={headingId} className="scroll-mt-28">
      <header className="flex items-baseline justify-between gap-4 border-b border-ink-700 pb-3">
        <h2 id={headingId} className="font-display text-h2 font-bold text-paper-100">
          {title}
        </h2>
        {meta && <span className="label whitespace-nowrap text-ash-400">{meta}</span>}
      </header>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;
