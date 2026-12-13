"use client";

import { useSound } from "@/lib/sound";

/**
 * Speaker icon button. Muted by default; the choice is remembered in localStorage by the
 * sound provider (lib/sound.tsx). Real audio arrives in Stage 3.
 */
export function SoundToggle({ className = "" }: { className?: string }) {
  const { enabled, toggle } = useSound();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={enabled}
      aria-label={enabled ? "Sound on. Click to mute" : "Sound off. Click to turn on"}
      className={`group inline-flex size-11 items-center justify-center rounded-xs border border-transparent text-paper-100 transition-[background-color,border-color,transform] duration-200 hover:border-paper-100/30 hover:bg-paper-100/10 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" fill="currentColor" stroke="none" />
        {enabled ? (
          <>
            <path d="M15.5 9a4 4 0 0 1 0 6" />
            <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
          </>
        ) : (
          <>
            <path d="M16 9.5l5 5" />
            <path d="M21 9.5l-5 5" />
          </>
        )}
      </svg>
    </button>
  );
}
