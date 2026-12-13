"use client";

/** Always-visible escape hatch while the intro plays. Jumps to the title state. */
export function SkipIntro({ onSkip }: { onSkip: () => void }) {
  return (
    <button
      type="button"
      onClick={onSkip}
      className="fixed bottom-4 left-4 z-[70] inline-flex min-h-10 items-center rounded-full bg-ink-800/80 px-4 text-small font-medium text-paper-100 backdrop-blur-md transition-colors duration-200 hover:bg-ink-700 md:bottom-6 md:left-8"
    >
      Skip intro
    </button>
  );
}
