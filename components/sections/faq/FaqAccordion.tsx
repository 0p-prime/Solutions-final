"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { FaqItem } from "@/lib/data";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";

/**
 * Disclosure accordion (WAI-ARIA pattern): each question is a button with aria-expanded
 * and aria-controls inside a heading. Several can be open at once. Up/Down/Home/End move
 * between questions. Panels open with a grid-rows transition (no JS measuring); with
 * reduced motion they open instantly. Closed panels are `inert`, so hidden links are
 * never focusable.
 */
export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const baseId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = items.length;
    const target =
      e.key === "ArrowDown"
        ? (i + 1) % n
        : e.key === "ArrowUp"
          ? (i - 1 + n) % n
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? n - 1
              : -1;
    if (target < 0) return;
    e.preventDefault();
    buttons.current[target]?.focus();
  };

  return (
    <div className="border-t border-ink-700">
      {items.map((item, i) => {
        const isOpen = open.has(item.id);
        const btnId = `${baseId}-q-${i}`;
        const panelId = `${baseId}-a-${i}`;
        return (
          <div key={item.id} className="border-b border-ink-700">
            <h3>
              <button
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                id={btnId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                onKeyDown={(e) => onKeyDown(e, i)}
                className="group flex min-h-16 w-full items-center justify-between gap-6 py-5 text-left font-display text-h3 font-bold text-pretty text-paper-100 transition-colors duration-200 hover:text-paper-50 motion-reduce:transition-none md:py-6"
              >
                <span className="min-w-0">{item.question}</span>
                <span
                  aria-hidden="true"
                  className={`relative grid size-10 shrink-0 place-items-center border transition-[background-color,border-color] duration-200 motion-reduce:transition-none ${
                    isOpen
                      ? "border-blood-500 bg-blood-500"
                      : "border-ink-700 group-hover:border-paper-100/50"
                  }`}
                >
                  <span
                    className={`absolute h-0.5 w-3.5 ${isOpen ? "bg-paper-50" : "bg-blood-500"}`}
                  />
                  <span
                    className={`absolute h-3.5 w-0.5 transition-transform duration-300 ease-(--ease-settle) motion-reduce:transition-none ${
                      isOpen ? "scale-y-0 bg-paper-50" : "bg-blood-500"
                    }`}
                  />
                </span>
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={btnId}
              inert={!isOpen}
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-(--ease-settle) motion-reduce:transition-none ${
                isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="max-w-[65ch] pr-14 pb-7 text-ash-400">
                  <p>{item.answer}</p>
                  {item.placeholder && <PlaceholderBadge className="mt-3" />}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
