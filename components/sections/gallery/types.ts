/** A gallery item with layout size and caption already resolved (see app/gallery). */
export interface GalleryTile {
  id: string;
  src: string | null;
  alt: string;
  edition: string;
  /** Intrinsic size, or a varied stand-in aspect ratio while `src` is null. */
  width: number;
  height: number;
  caption: string;
  placeholder: boolean;
}

export interface GalleryGroup {
  edition: string;
  title: string;
  items: GalleryTile[];
}
