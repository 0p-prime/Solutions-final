"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/sound";

type Phase = "ready" | "still" | "strike" | "clear" | "early" | "late";

const MIN_WAIT = 1400;
const MAX_WAIT = 4200;
const WINDOW_MS = 650; // reaction window after the symbol appears

const BEST_KEY = "solutions-duel-best";

function readBest(): number | null {
  try {
    const v = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

/**
 * The Hidden Duel (docs/04): a standoff. The screen goes still, a symbol flashes after a
 * random delay, and the player strikes within the reaction window. DOM only, no 3D.
 * Esc or the close button exits at any point; focus returns to where it was.
 */
export default function Duel({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [ms, setMs] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const shownAt = useRef(0);
  const timers = useRef<number[]>([]);
  const dialog = useRef<HTMLDivElement>(null);
  const strikeBtn = useRef<HTMLButtonElement>(null);

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  const begin = useCallback(() => {
    clearTimers();
    setCopied(false);
    setPhase("still");
    sfx.duck(0.15, 6000);
    const wait = MIN_WAIT + Math.random() * (MAX_WAIT - MIN_WAIT);
    timers.current.push(
      window.setTimeout(() => {
        shownAt.current = performance.now();
        setPhase("strike");
        sfx.play("draw");
        timers.current.push(window.setTimeout(() => setPhase("late"), WINDOW_MS));
      }, wait),
    );
  }, []);

  const strike = useCallback(() => {
    if (phase === "ready" || phase === "clear" || phase === "early" || phase === "late") {
      begin();
      return;
    }
    clearTimers();
    if (phase === "still") {
      setPhase("early");
      return;
    }
    const t = Math.round(performance.now() - shownAt.current);
    setMs(t);
    sfx.play("slash");
    const prev = readBest();
    const nextBest = prev === null ? t : Math.min(prev, t);
    setBest(nextBest);
    try {
      localStorage.setItem(BEST_KEY, String(nextBest));
    } catch {
      /* private mode */
    }
    setPhase("clear");
  }, [phase, begin]);

  // keyboard: Esc closes, Space/Enter strikes; focus stays inside the dialog
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    strikeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Tab" && dialog.current) {
        const f = dialog.current.querySelectorAll<HTMLElement>("button");
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimers();
      prevFocus?.focus?.();
    };
  }, [onClose]);

  const share = async () => {
    const text = `GAME CLEAR: ♠ A. I drew in ${ms} ms at the Hidden Duel, Solutions 2K27.`;
    const url = window.location.origin;
    try {
      if (navigator.share) await navigator.share({ title: "The Hidden Duel", text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setCopied(true);
      }
    } catch {
      /* dismissed */
    }
  };

  const heading: Record<Phase, string> = {
    ready: "The Hidden Duel",
    still: "Hold still",
    strike: "Strike",
    clear: "GAME CLEAR: ♠ A",
    early: "GAME OVER",
    late: "GAME OVER",
  };
  const line: Record<Phase, string> = {
    ready:
      "Two blades, one breath. When the symbol appears, strike: click, tap, or press Space.",
    still: "Wait for the symbol. Strike too soon and you lose.",
    strike: "",
    clear: `You drew in ${ms} ms.${best !== null ? ` Best: ${best} ms.` : ""}`,
    early: "You moved first. Patience is a blade too.",
    late: "Too slow. The other blade was faster.",
  };
  const actionLabel =
    phase === "ready"
      ? "Begin"
      : phase === "still" || phase === "strike"
        ? "Strike"
        : "Duel again";

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby="duel-title"
      className="duel fixed inset-0 z-[9995] flex items-center justify-center bg-ink-950/95 p-6"
      data-phase={phase}
      onPointerDown={(e) => {
        // the whole field is the strike target while the standoff runs
        if (
          (phase === "still" || phase === "strike") &&
          !(e.target as Element).closest("button")
        ) {
          e.preventDefault();
          strike();
        }
      }}
      data-cursor="STRIKE"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-5 right-5 min-h-11 min-w-11 border border-ink-700 px-3 font-mono text-xs tracking-[0.12em] text-paper-100/80 hover:border-paper-100/60 hover:text-paper-100"
      >
        ESC · CLOSE
      </button>

      <div className="flex w-full max-w-md flex-col items-center text-center">
        <p className="font-mono text-xs tracking-[0.2em] text-neon-cyan">
          {phase === "clear" ? "REACTION CARD" : "SECRET GAME · ♠"}
        </p>

        <div
          className="duel-symbol relative my-8 flex size-40 items-center justify-center"
          aria-hidden="true"
        >
          <span className="duel-ring absolute inset-0 border border-paper-100/25" />
          <span className="duel-spade font-display text-8xl leading-none text-blood-500">
            ♠
          </span>
          {phase === "clear" && (
            <span className="absolute right-3 bottom-2 font-display text-3xl text-paper-50">
              A
            </span>
          )}
        </div>

        <h2
          id="duel-title"
          className="font-display text-3xl whitespace-nowrap text-paper-50 md:text-5xl"
          aria-live="assertive"
        >
          {heading[phase]}
        </h2>
        <p className="mt-4 min-h-12 text-paper-100/80" aria-live="polite">
          {line[phase]}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            ref={strikeBtn}
            type="button"
            onClick={strike}
            className="min-h-12 border border-blood-500 bg-blood-500 px-6 font-medium text-paper-50 hover:bg-blood-700"
          >
            {actionLabel}
          </button>
          {phase === "clear" && (
            <button
              type="button"
              onClick={share}
              className="min-h-12 border border-paper-100/40 px-6 font-medium text-paper-100 hover:border-paper-100"
            >
              {copied ? "Copied" : "Share card"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
