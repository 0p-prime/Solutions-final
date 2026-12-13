"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { cn } from "@/lib/cn";
import { Lightbox } from "./Lightbox";
import { PhotoPending } from "./PhotoPending";
import type { GalleryGroup, GalleryTile } from "./types";

function Tile({
  item,
  label,
  feature,
  onOpen,
}: {
  item: GalleryTile;
  label: string;
  feature: boolean;
  onOpen: (opener: HTMLElement) => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => onOpen(e.currentTarget)}
      aria-haspopup="dialog"
      aria-label={label}
      className={cn(
        "group relative block w-full cursor-zoom-in overflow-hidden bg-ink-900",
        feature ? "rounded-tile" : "rounded-tile-sm",
      )}
      style={{ aspectRatio: feature ? "16 / 9" : `${item.width} / ${item.height}` }}
    >
      {item.src ? (
        <Image
          src={item.src}
          alt=""
          fill
          loading={feature ? undefined : "lazy"}
          sizes={
            feature
              ? "(min-width: 1280px) 80rem, 100vw"
              : "(min-width: 1024px) 30vw, 50vw"
          }
          className="object-cover transition-opacity duration-200 group-hover:opacity-85 motion-reduce:transition-none"
        />
      ) : (
        <PhotoPending
          withText={feature}
          className="transition-colors duration-200 group-hover:bg-ink-800 motion-reduce:transition-none"
        />
      )}
      {item.placeholder && <PlaceholderBadge className="absolute top-3 right-3" />}
    </button>
  );
}

/**
 * Past-edition photos, one block per edition: the first photo as a wide feature tile, the
 * rest in a masonry of smaller tiles (CSS columns). Every tile opens the lightbox, which
 * walks all editions.
 */
export function GalleryGrid({ groups }: { groups: GalleryGroup[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const open = (i: number) => (el: HTMLElement) => {
    opener.current = el;
    setIndex(i);
  };
  const all = groups.flatMap((g) => g.items);
  const total = all.length;
  const starts = groups.map((_, gi) =>
    groups.slice(0, gi).reduce((sum, g) => sum + g.items.length, 0),
  );
  const label = (item: GalleryTile, i: number) =>
    `View ${item.kind === "render" ? "render" : "photo"} ${i + 1} of ${total}: ${item.alt}`;

  return (
    <>
      {groups.map((group, gi) => {
        const [first, ...rest] = group.items;
        const photos = group.items.filter((it) => it.src).length;
        return (
          <section
            key={group.edition}
            aria-labelledby={`edition-${group.edition}`}
            className="mt-section-sm first:mt-0 md:mt-section-md"
          >
            <div className="flex items-baseline justify-between gap-4">
              <h3
                id={`edition-${group.edition}`}
                className="headline text-h3 text-paper-100"
              >
                {group.title}
              </h3>
              {photos > 0 && (
                <p className="shrink-0 text-ash-400 tabular-nums">
                  {photos} {group.unit ?? "photo"}
                  {photos === 1 ? "" : "s"}
                </p>
              )}
            </div>
            {group.note && (
              <p className="mt-3 max-w-[38rem] text-ash-400">{group.note}</p>
            )}

            <div className="mt-8 md:mt-10">
              <Tile
                item={first}
                label={label(first, starts[gi])}
                feature
                onOpen={open(starts[gi])}
              />
            </div>

            {rest.length > 0 && (
              <ul className="mt-3 columns-2 gap-3 md:mt-4 md:gap-4 lg:columns-3">
                {rest.map((item, j) => {
                  const i = starts[gi] + j + 1;
                  return (
                    <li key={item.id} className="mb-3 break-inside-avoid md:mb-4">
                      <Tile
                        item={item}
                        label={label(item, i)}
                        feature={false}
                        onOpen={open(i)}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}

      <Lightbox
        items={all}
        index={index}
        onIndexChange={setIndex}
        onClose={() => setIndex(null)}
        returnFocus={() => opener.current}
      />
    </>
  );
}
