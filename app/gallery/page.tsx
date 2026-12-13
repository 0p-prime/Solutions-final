import type { Metadata } from "next";
import { getGallery, getGalleryStage, getSite, type GalleryItem } from "@/lib/data";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { GalleryGrid } from "@/components/sections/gallery/GalleryGrid";
import { GalleryStage } from "@/components/sections/gallery/GalleryStage";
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

const RENDERS = "renders";

export default function GalleryPage() {
  const site = getSite();
  const stage = getGalleryStage();
  const items = getGallery();

  const toTile = (it: GalleryItem, i: number): GalleryTile => {
    const [rw, rh] = STAND_IN_RATIOS[i % STAND_IN_RATIOS.length];
    const edition = it.edition ? `${site.name} ${it.edition}` : null;
    return {
      id: it.id,
      src: it.src,
      alt: it.alt,
      edition: it.edition,
      kind: it.kind,
      width: it.width ?? (it.src ? 1600 : rw * 100),
      height: it.height ?? (it.src ? 1067 : rh * 100),
      caption:
        it.caption ??
        (it.kind === "render"
          ? `Render from the ${site.name} ${site.edition} 3D world, shown until photos arrive`
          : it.src
            ? (edition ?? site.name)
            : `Photo from ${edition ?? site.name} coming soon`),
      placeholder: it.placeholder,
    };
  };
  const tiles = items.map(toTile);

  // The ring: real photos first, interim renders only to fill it up.
  const photos = tiles.filter((t) => t.kind === "photo" && t.src);
  const renders = tiles.filter((t) => t.kind === "render" && t.src);
  const ring = [...photos, ...renders].slice(0, stage.ringSize);

  // The grid: one block per edition, then the renders in their own block.
  const groups = new Map<string, GalleryGroup>();
  for (const t of tiles) {
    const key = t.kind === "render" ? RENDERS : (t.edition ?? "");
    const g = groups.get(key) ?? {
      edition: key,
      title:
        t.kind === "render"
          ? `From the ${site.name} ${site.edition} 3D world`
          : `${site.name} ${t.edition}`,
      note:
        t.kind === "render"
          ? "Renders of the site's own 3D scenes. They fill the gallery until photos from past editions arrive."
          : undefined,
      unit: t.kind === "render" ? "render" : "photo",
      items: [],
    };
    g.items.push(t);
    groups.set(key, g);
  }
  // editions with real photos first, then the interim renders, then editions still waiting
  const rank = (g: GalleryGroup) =>
    g.edition === RENDERS ? 1 : g.items.some((t) => t.src) ? 0 : 2;
  const ordered = [...groups.values()].sort((a, b) => rank(a) - rank(b));
  const pendingPhotos = photos.length === 0;

  return (
    <main>
      {ring.length >= 3 ? (
        <GalleryStage label={stage.label} chapters={stage.chapters} ring={ring} />
      ) : (
        <div className="mx-auto max-w-content px-5 pt-28 md:px-10 md:pt-40">
          <SectionHeader as="h1" title="Gallery" />
        </div>
      )}

      <section
        aria-label="Every frame"
        className="mx-auto w-full max-w-content px-5 pt-section-sm pb-section-sm md:px-10 md:pt-section-md md:pb-section-md"
      >
        <SectionHeader title="Every frame">
          <p>
            {pendingPhotos
              ? `Photos from past editions of ${site.name} are being collected and will appear here soon. Select any frame to see it full size.`
              : `Moments from past editions of ${site.name}. Select a photo to see it full size.`}
          </p>
        </SectionHeader>

        <div className="mt-14 md:mt-20">
          {ordered.length > 0 ? (
            <GalleryGrid groups={ordered} />
          ) : (
            <p className="text-ash-400">Photos coming soon.</p>
          )}
        </div>
      </section>
    </main>
  );
}
