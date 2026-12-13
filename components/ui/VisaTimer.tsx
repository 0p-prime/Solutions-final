"use client";

import { useSyncExternalStore } from "react";

interface VisaTimerProps {
  /** Target date (ISO string or Date). `null` shows the "dates to be announced" state. */
  target: string | Date | null;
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
    <div className="flex min-w-[2.4ch] flex-col items-center">
      <span
        aria-hidden="true"
        className="headline text-[clamp(2.5rem,1.6rem+3.6vw,4.5rem)] leading-none text-paper-100 tabular-nums"
      >
        {/* key change remounts the span, replaying the flip */}
        <span key={text} className="digit-flip inline-block">
          {text}
        </span>
      </span>
      <span aria-hidden="true" className="mt-2 text-small text-ash-400">
        {name}
      </span>
    </div>
  );
}

/** Days / hours / minutes / seconds to `target`, in the headline face with tabular figures. */
export function VisaTimer({
  target,
  label = "Visa expires in",
  className = "",
}: VisaTimerProps) {
  const now = useSyncExternalStore(subscribe, getNow, getServerNow);

  if (target === null) {
    return (
      <p className={`text-lead text-ash-400 ${className}`}>
        Dates are still to be announced.
      </p>
    );
  }

  const end = Math.floor(new Date(target).getTime() / 1000);
  const ready = now !== 0;
  const left = ready ? Math.max(0, end - now) : 0;
  const days = Math.floor(left / 86400);
  const hours = Math.floor((left % 86400) / 3600);
  const mins = Math.floor((left % 3600) / 60);
  const secs = left % 60;

  const finished = ready && left === 0;
  const srText = finished
    ? "The countdown has finished."
    : `${days} days, ${hours} hours and ${mins} minutes left.`;

  return (
    <div
      role="timer"
      aria-label={`${label}: ${ready ? srText : "loading"}`}
      className={`inline-flex flex-col items-center gap-4 ${className}`}
    >
      <span aria-hidden="true" className="text-body text-ash-400">
        {finished ? "The game has begun." : label}
      </span>
      <div className="flex items-start gap-5 sm:gap-8">
        <Unit value={ready ? days : null} name="Days" />
        <Unit value={ready ? hours : null} name="Hours" />
        <Unit value={ready ? mins : null} name="Minutes" />
        <Unit value={ready ? secs : null} name="Seconds" />
      </div>
    </div>
  );
}
