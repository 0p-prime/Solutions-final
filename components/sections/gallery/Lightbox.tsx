"use client";

import Image from "next/image";
import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
} from "react";
import { useLenis } from "@/lib/smooth-scroll";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { InkArt } from "./InkArt";
import type { GalleryTile } from "./types";
import styles from "./gallery.module.css";

interface LightboxProps {
  items: GalleryTile[];
  /** Index of the photo on show, or null when closed. */
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
const SWIPE_MIN = 50;

/**
 * Modal photo viewer on the native <dialog> (top layer, inert background). Keyboard:
 * ←/→ to move, Esc to close, Tab cycles inside. Touch: swipe left/right. Focus goes to
 * the close button on open and back to the opener on close. Page scroll is locked.
 */
export function Lightbox({ items, index, onIndexChange, onClose }: LightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const lenis = useLenis();
  const open = index !== null;
  const n = items.length;
  const current = index !== null ? items[index] : null;

  // Open / close the native dialog and move focus in and back out.
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      returnTo.current = document.activeElement as HTMLElement | null;
      d.showModal();
      closeRef.current?.focus();
    } else if (!open && d.open) {
      d.close();
      returnTo.current?.focus();
      returnTo.current = null;
    }
  }, [open]);

  // Lock page scroll (Lenis and native) while open.
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    lenis?.stop();
    return () => {
      html.style.overflow = prev;
      lenis?.start();
    };
  }, [open, lenis]);

  const go = (delta: number) => {
    if (index === null || n < 2) return;
    onIndexChange((index + delta + n) % n);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    } else if (e.key === "Tab") {
      const nodes = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [],
      ).filter((el) => el.offsetParent !== null);
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  // Esc fires "cancel": keep React state as the single source of truth.
  const onCancel = (e: SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    onClose();
  };

  // Click on the empty stage around the photo closes, like a backdrop.
  const onStageClick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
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

  const navBase =
    "size-12 shrink-0 place-items-center border border-paper-100/30 bg-ink-950/70 text-paper-100 transition-[border-color,background-color] duration-200 hover:border-paper-100 hover:bg-paper-100/10 active:bg-paper-100/15 motion-reduce:transition-none";
  const navBtn = `grid ${navBase}`;

  const arrow = (dir: "prev" | "next") => (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" className="size-5">
      <path
        d={dir === "prev" ? "M12.5 4L6.5 10L12.5 16" : "M7.5 4L13.5 10L7.5 16"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      />
    </svg>
  );

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-label="Photo viewer"
      onKeyDown={onKeyDown}
      onCancel={onCancel}
      data-lenis-prevent=""
      className={`${styles.dialog} m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-ink-950/95 p-0 text-paper-100 open:flex open:flex-col`}
    >
      {current && index !== null && (
        <>
          <div className="flex items-center justify-between gap-4 px-4 pt-[max(env(safe-area-inset-top),1rem)] md:px-8 md:pt-6">
            <p aria-live="polite" className="label text-ash-400 tabular-nums">
              Photo {index + 1} of {n}
            </p>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close photo viewer"
              className={navBtn}
            >
              <svg
                viewBox="0 0 20 20"
                aria-hidden="true"
                focusable="false"
                className="size-5"
              >
                <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" strokeWidth="1.75" />
              </svg>
            </button>
          </div>

          <div
            className={`${styles.stage} relative flex min-h-0 flex-1 items-center justify-center px-4 py-4 md:px-24`}
            onClick={onStageClick}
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
                width: `min(100%, calc((100dvh - 15rem) * ${(current.width / current.height).toFixed(4)}))`,
              }}
            >
              <div
                className="relative w-full overflow-hidden bg-ink-900"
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
                    <InkArt
                      variant={index}
                      width={current.width}
                      height={current.height}
                      className="size-full"
                    />
                  </div>
                )}
              </div>
              <figcaption className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-small text-paper-100/85">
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
                  className={`${navBase} absolute top-1/2 left-6 hidden -translate-y-1/2 md:grid`}
                >
                  {arrow("prev")}
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label="Next photo"
                  className={`${navBase} absolute top-1/2 right-6 hidden -translate-y-1/2 md:grid`}
                >
                  {arrow("next")}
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
                className={navBtn}
              >
                {arrow("prev")}
              </button>
              <p className="text-small text-ash-400">Swipe to browse</p>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next photo"
                className={navBtn}
              >
                {arrow("next")}
              </button>
            </div>
          )}
        </>
      )}
    </dialog>
  );
}
