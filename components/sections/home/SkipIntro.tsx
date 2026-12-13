"use client";

/** Always-visible escape hatch while the intro plays. Jumps to the title state. */
export function SkipIntro({ onSkip }: { onSkip: () => void }) {
  return (
    <button
      type="button"
      onClick={onSkip}
      className="group fixed bottom-4 left-4 z-[70] inline-flex min-h-11 items-center gap-2 border border-paper-100/30 bg-ink-950/70 px-4 label text-paper-100 backdrop-blur-sm transition-colors duration-200 hover:border-paper-100 hover:bg-ink-950 md:bottom-6 md:left-8"
    >
      Skip intro
      <span
        aria-hidden="true"
        className="transition-transform duration-200 group-hover:translate-x-1"
      >
        &rarr;
      </span>
    </button>
  );
}
