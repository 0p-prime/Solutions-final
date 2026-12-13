"use client";

import Image from "next/image";
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/primitives/dialog";
import { useLenis } from "@/lib/smooth-scroll";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { PhotoPending } from "./PhotoPending";
import type { GalleryTile } from "./types";
import styles from "./gallery.module.css";

interface LightboxProps {
  items: GalleryTile[];
  /** Index of the photo on show, or null when closed. */
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  /** Gets focus back on close (there is no Radix Trigger: tiles open it by index). */
  returnFocus?: () => HTMLElement | null;
}

const SWIPE_MIN = 50;

const roundBtn =
  "grid size-11 shrink-0 place-items-center rounded-full bg-paper-100/10 text-paper-100 transition-colors duration-200 hover:bg-paper-100/20 active:bg-paper-100/25 motion-reduce:transition-none [&_svg]:size-5";

/**
 * Full-screen photo viewer on the shadcn Dialog (Radix): focus trap, Esc to close, focus
 * back to the opening tile, background hidden from assistive tech. ←/→ move between
 * photos; on touch, swipe left/right. Lenis is paused while it is open.
 */
export function Lightbox({
  items,
  index,
  onIndexChange,
  onClose,
  returnFocus,
}: LightboxProps) {
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const lenis = useLenis();
  const open = index !== null;
  const n = items.length;
  const current = index !== null ? items[index] : null;

  useEffect(() => {
    if (!open) return;
    lenis?.stop();
    return () => lenis?.start();
  }, [open, lenis]);

  const go = (delta: number) => {
    if (index === null || n < 2) return;
    onIndexChange((index + delta + n) % n);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") return;
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) > Math.abs(dy) * 1.2)
      go(dx < 0 ? 1 : -1);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        onKeyDown={onKeyDown}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnFocus?.()?.focus();
        }}
        data-lenis-prevent=""
        className="top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-ink-950/90 p-0 text-paper-100 shadow-none backdrop-blur-xl motion-reduce:animate-none sm:max-w-none"
      >
        <DialogTitle className="sr-only">Photo viewer</DialogTitle>
        {current && index !== null && (
          <>
            <div className="flex items-center justify-between gap-4 px-4 pt-[max(env(safe-area-inset-top),1rem)] md:px-8 md:pt-6">
              <p aria-live="polite" className="text-small text-ash-400 tabular-nums">
                {index + 1} of {n}
              </p>
              <DialogClose aria-label="Close photo viewer" className={roundBtn}>
                <X aria-hidden="true" />
              </DialogClose>
            </div>

            <div
              className={`${styles.stage} relative flex min-h-0 flex-1 items-center justify-center px-4 py-4 md:px-24`}
              onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
              }}
              onPointerDown={onPointerDown}
              onPointerUp={onPointerUp}
              onPointerCancel={() => {
                swipe.current = null;
              }}
            >
              <figure
                key={current.id}
                className={`${styles.enter} max-w-full`}
                style={{
                  width: `min(100%, calc((100dvh - 12rem) * ${(current.width / current.height).toFixed(4)}))`,
                }}
              >
                <div
                  className="relative w-full overflow-hidden rounded-tile-sm bg-ink-900"
                  style={{ aspectRatio: `${current.width} / ${current.height}` }}
                >
                  {current.src ? (
                    <Image
                      src={current.src}
                      alt={current.alt}
                      width={current.width}
                      height={current.height}
                      sizes="90vw"
                      className="size-full object-contain"
                    />
                  ) : (
                    <div role="img" aria-label={current.alt} className="absolute inset-0">
                      <PhotoPending />
                    </div>
                  )}
                </div>
                <figcaption className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-small text-ash-400">
                  <span>{current.caption}</span>
                  {current.placeholder && <PlaceholderBadge />}
                </figcaption>
              </figure>

              {n > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => go(-1)}
                    aria-label="Previous photo"
                    className={`${roundBtn} absolute top-1/2 left-6 -translate-y-1/2 max-md:hidden`}
                  >
                    <ChevronLeft aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => go(1)}
                    aria-label="Next photo"
                    className={`${roundBtn} absolute top-1/2 right-6 -translate-y-1/2 max-md:hidden`}
                  >
                    <ChevronRight aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {n > 1 && (
              <div className="flex items-center justify-center gap-4 px-4 pb-[max(env(safe-area-inset-bottom),1.25rem)] md:hidden">
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label="Previous photo"
                  className={roundBtn}
                >
                  <ChevronLeft aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label="Next photo"
                  className={roundBtn}
                >
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
