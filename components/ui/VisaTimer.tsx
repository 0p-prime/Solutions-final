"use client";

import { useSyncExternalStore } from "react";

interface VisaTimerProps {
  /** Target date (ISO string or Date). `null` shows the "dates to be announced" state. */
  target: string | Date | null;
  /** Optional start of the countdown window; the cyan line fills from `since` to `target`.
   *  Without it the line sweeps once per minute like a HUD scan line. */
  since?: string | Date;
  label?: string;
  className?: string;
}

/* One shared once-a-second clock. Snapshot is whole seconds so it is stable between ticks. */
function subscribe(cb: () => void) {
  const id = window.setInterval(cb, 1000);
  return () => window.clearInterval(id);
}
const getNow = () => Math.floor(Date.now() / 1000);
const getServerNow = () => 0;

const pad = (n: number) => String(n).padStart(2, "0");

function Unit({ value, name }: { value: number | null; name: string }) {
  const text = value === null ? "--" : pad(value);
  return (
    <div className="flex flex-col items-center">
      <span
        aria-hidden="true"
        className="inline-flex min-w-[2ch] justify-center font-mono text-[clamp(1.75rem,1rem+3.5vw,3.5rem)] leading-none font-medium tabular-nums text-paper-100"
      >
        {/* key change remounts the span, replaying the flip */}
        <span key={text} className="digit-flip">
          {text}
        </span>
      </span>
      <span aria-hidden="true" className="label mt-2 text-ash-400">
        {name}
      </span>
    </div>
  );
}

function Sep() {
  return (
    <span
      aria-hidden="true"
      className="pb-5 font-mono text-[clamp(1.5rem,0.8rem+3vw,3rem)] leading-none text-neon-cyan/60"
    >
      :
    </span>
  );
}

/** Mono DD : HH : MM : SS countdown with departure-board flip and a thin cyan line. */
export function VisaTimer({
  target,
  since,
  label = "Visa expires in",
  className = "",
}: VisaTimerProps) {
  const now = useSyncExternalStore(subscribe, getNow, getServerNow);

  if (target === null) {
    return (
      <div
        className={`inline-flex min-h-24 flex-col justify-center gap-2 border border-dashed border-ink-700 px-6 py-4 ${className}`}
      >
        <span className="label text-neon-cyan">{label}</span>
        <span className="font-mono text-h3 tracking-[0.12em] text-paper-100 uppercase">
          Dates to be announced
        </span>
      </div>
    );
  }

  const end = Math.floor(new Date(target).getTime() / 1000);
  const ready = now !== 0;
  const left = ready ? Math.max(0, end - now) : 0;
  const days = Math.floor(left / 86400);
  const hours = Math.floor((left % 86400) / 3600);
  const mins = Math.floor((left % 3600) / 60);
  const secs = left % 60;

  let progress = 0;
  if (ready) {
    if (since) {
      const start = Math.floor(new Date(since).getTime() / 1000);
      progress = Math.min(1, Math.max(0, (now - start) / Math.max(1, end - start)));
    } else {
      progress = ((now % 60) + 1) / 60;
    }
  }

  const finished = ready && left === 0;
  const srText = finished
    ? "The countdown has finished."
    : `${days} days, ${hours} hours and ${mins} minutes left.`;

  return (
    <div
      role="timer"
      aria-label={`${label}: ${ready ? srText : "loading"}`}
      className={`inline-flex min-h-24 flex-col gap-3 ${className}`}
    >
      <span aria-hidden="true" className="label text-neon-cyan">
        {finished ? "The game has begun" : label}
      </span>
      <div className="flex items-start gap-2 sm:gap-4">
        <Unit value={ready ? days : null} name="Days" />
        <Sep />
        <Unit value={ready ? hours : null} name="Hrs" />
        <Sep />
        <Unit value={ready ? mins : null} name="Min" />
        <Sep />
        <Unit value={ready ? secs : null} name="Sec" />
      </div>
      <div aria-hidden="true" className="h-px w-full bg-ink-700">
        <div
          className="h-px origin-left bg-neon-cyan transition-transform duration-1000 ease-linear motion-reduce:transition-none"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>
    </div>
  );
}
