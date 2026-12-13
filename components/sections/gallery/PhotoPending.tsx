import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Stand-in for a photo the club has not supplied yet: a quiet tile with an image glyph and
 * a plain line, so it can never pass for a real event photo.
 */
export function PhotoPending({
  className,
  withText = true,
}: {
  className?: string;
  /** Small tiles show the glyph only (the tile's accessible name carries the text). */
  withText?: boolean;
}) {
  return (
    <span
      className={cn(
        "absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink-900",
        className,
      )}
    >
      <ImageIcon aria-hidden="true" className="size-6 text-ash-600" strokeWidth={1.5} />
      {withText && <span className="text-small text-ash-400">Photo coming soon</span>}
    </span>
  );
}
