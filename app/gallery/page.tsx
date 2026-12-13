import type { Metadata } from "next";
import { getGallery, getSite } from "@/lib/data";
import { PageMain } from "@/components/layout/PageMain";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { GalleryGrid } from "@/components/sections/gallery/GalleryGrid";
import type { GalleryGroup, GalleryTile } from "@/components/sections/gallery/types";

export const metadata: Metadata = {
  title: "Gallery",
  description:
    "Photos from past editions of Solutions, the annual tech fest of AIT Pune.",
};

/** Stand-in aspect ratios (w, h) for items without a photo yet, so the masonry varies. */
const STAND_IN_RATIOS: readonly [number, number][] = [
  [4, 5],
  [3, 2],
  [1, 1],
  [3, 4],
  [16, 10],
  [5, 4],
];

export default function GalleryPage() {
  const site = getSite();
  const items = getGallery();
  const pending = items.every((it) => !it.src);

  const groups = new Map<string, GalleryGroup>();
  items.forEach((it, i) => {
    const [rw, rh] = STAND_IN_RATIOS[i % STAND_IN_RATIOS.length];
    const edition = `${site.name} ${it.edition}`;
    const tile: GalleryTile = {
      id: it.id,
      src: it.src,
      alt: it.alt,
      edition: it.edition,
      width: it.width ?? (it.src ? 1600 : rw * 100),
      height: it.height ?? (it.src ? 1067 : rh * 100),
      caption: it.caption ?? (it.src ? edition : `Photo from ${edition} coming soon`),
      placeholder: it.placeholder,
    };
    const g = groups.get(it.edition) ?? {
      edition: it.edition,
      title: edition,
      items: [],
    };
    g.items.push(tile);
    groups.set(it.edition, g);
  });

  return (
    <PageMain>
      <SectionHeader as="h1" label="Past editions" title="Gallery" kanji="影">
        <p>
          {pending
            ? `Photos from past editions of ${site.name} are being collected and will appear here soon.`
            : `Moments from past editions of ${site.name}. Select a photo to view it full size.`}
        </p>
      </SectionHeader>

      <div className="mt-14 md:mt-20">
        {groups.size > 0 ? (
          <GalleryGrid groups={[...groups.values()]} />
        ) : (
          <p className="text-ash-400">Photos coming soon.</p>
        )}
      </div>
    </PageMain>
  );
}
