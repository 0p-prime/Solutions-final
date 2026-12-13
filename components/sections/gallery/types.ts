/** A gallery item with layout size and caption already resolved (see app/gallery). */
export interface GalleryTile {
  id: string;
  src: string | null;
  alt: string;
  /** Edition of a real photo; null for interim renders. */
  edition: string | null;
  kind: "photo" | "render";
  /** Intrinsic size, or a varied stand-in aspect ratio while `src` is null. */
  width: number;
  height: number;
  caption: string;
  placeholder: boolean;
}

export interface GalleryGroup {
  /** Group key: an edition, or "renders" for the interim renders. */
  edition: string;
  title: string;
  /** Optional line under the group title. */
  note?: string;
  /** Counted noun ("photo" by default, "render" for interim renders). */
  unit?: string;
  items: GalleryTile[];
}
