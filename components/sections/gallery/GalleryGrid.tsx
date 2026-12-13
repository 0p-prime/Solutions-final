"use client";

import Image from "next/image";
import { useState } from "react";
import { InkReveal } from "@/components/ui/InkReveal";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { InkArt } from "./InkArt";
import { Lightbox } from "./Lightbox";
import type { GalleryGroup } from "./types";

/**
 * Masonry of past-edition photos (CSS columns), one block per edition. Each tile reveals
 * with the shared ink wipe and opens the lightbox; the lightbox walks all editions.
 */
export function GalleryGrid({ groups }: { groups: GalleryGroup[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const all = groups.flatMap((g) => g.items);
  const total = all.length;
  const starts = groups.map((_, gi) =>
    groups.slice(0, gi).reduce((sum, g) => sum + g.items.length, 0),
  );

  return (
    <>
      {groups.map((group, gi) => (
        <section
          key={group.edition}
          aria-labelledby={`edition-${group.edition}`}
          className="mt-14 first:mt-0 md:mt-20"
        >
          <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-ink-700 pb-4 md:mb-8">
            <h2
              id={`edition-${group.edition}`}
              className="font-display text-h2 font-bold text-paper-100"
            >
              {group.title}
            </h2>
            {group.items.some((it) => it.src) && (
              <p className="shrink-0 text-small text-ash-400 tabular-nums">
                {group.items.filter((it) => it.src).length}{" "}
                {group.items.filter((it) => it.src).length === 1 ? "photo" : "photos"}
              </p>
            )}
          </div>

          <ul className="columns-2 gap-3 md:gap-6 lg:columns-3">
            {group.items.map((item, j) => {
              const i = starts[gi] + j;
              return (
                <li key={item.id} className="mb-3 break-inside-avoid md:mb-6">
                  <button
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-haspopup="dialog"
                    aria-label={`View photo ${i + 1} of ${total}: ${item.alt}`}
                    className="group relative block w-full cursor-zoom-in overflow-hidden bg-ink-900 text-left"
                    style={{ aspectRatio: `${item.width} / ${item.height}` }}
                  >
                    <InkReveal
                      as="span"
                      className="absolute inset-0 block"
                      delay={(j % 3) * 0.08}
                    >
                      <span className="absolute inset-0 block transition-transform duration-700 ease-(--ease-settle) group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
                        {item.src ? (
                          <Image
                            src={item.src}
                            alt=""
                            fill
                            loading="lazy"
                            sizes="(min-width: 1024px) 30vw, 50vw"
                            className="object-cover"
                          />
                        ) : (
                          <InkArt
                            variant={i}
                            width={item.width}
                            height={item.height}
                            className="absolute inset-0 size-full"
                          />
                        )}
                      </span>
                      <span className="absolute inset-x-0 bottom-0 block bg-gradient-to-t from-ink-950/90 to-transparent p-3 pt-10 md:p-5 md:pt-14">
                        <span className="block text-small leading-snug text-paper-100/90">
                          {item.caption}
                        </span>
                      </span>
                    </InkReveal>
                    {item.placeholder && (
                      <PlaceholderBadge className="absolute top-2 right-2 bg-ink-950/70" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <Lightbox
        items={all}
        index={index}
        onIndexChange={setIndex}
        onClose={() => setIndex(null)}
      />
    </>
  );
}
