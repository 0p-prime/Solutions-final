"use client";

import { Button, CountUp, ScrollRise, VisaTimer } from "@/components/ui";
import type { HomeData, StatData } from "./types";

function Stat({ stat }: { stat: StatData }) {
  return (
    <div data-rise>
      <p className="headline text-[clamp(2rem,1.4rem+2.2vw,3.5rem)] leading-none text-paper-100 tabular-nums md:whitespace-nowrap">
        <CountUp value={stat.value} scrub />
      </p>
      <p className="mt-3 text-body text-ash-400">{stat.label}</p>
    </div>
  );
}

/** Key numbers from the last edition (data/site.json); they rise and count with the scroll. */
export function VisaStrip({ data }: { data: HomeData }) {
  return (
    <section aria-labelledby="numbers-heading" className="relative z-10 py-section-lg">
      <ScrollRise className="mx-auto max-w-content px-5 md:px-10" end="top 25%">
        <h2
          id="numbers-heading"
          data-rise
          className="max-w-[18ch] headline text-h2 text-paper-100"
        >
          The game has been played before.
        </h2>
        <p data-rise className="mt-4 text-lead text-ash-400">
          Figures from {data.statsSource}.
        </p>
        <div className="mt-14 grid grid-cols-2 gap-x-8 gap-y-12 md:mt-20 md:grid-cols-4">
          {data.stats.map((s) => (
            <Stat key={s.id} stat={s} />
          ))}
        </div>
      </ScrollRise>
    </section>
  );
}

/** Closing call to action with the visa countdown. */
export function FinalCta({ data }: { data: HomeData }) {
  return (
    <section aria-labelledby="final-heading" className="relative z-10 py-section-lg">
      <div className="mx-auto flex max-w-content flex-col items-center px-5 text-center md:px-10">
        <ScrollRise from="zoom" start="top 95%" end="top 45%">
          <h2
            id="final-heading"
            data-rise
            className="max-w-[14ch] headline text-[clamp(2.75rem,1.5rem+5.5vw,6rem)] leading-[1.02] text-balance text-paper-100"
          >
            Your visa is running out.
          </h2>
        </ScrollRise>
        <ScrollRise className="flex flex-col items-center" start="top 92%" end="top 55%">
          <div data-rise className="mt-10">
            <VisaTimer target={data.visaTarget} label="Visa expires in" />
          </div>
          <div
            data-rise
            className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3"
          >
            <Button href={data.registerUrl} size="lg">
              Register on Unstop
            </Button>
            <Button href="/events" variant="ghost">
              See all games
            </Button>
          </div>
          {data.visaTarget && (
            <p className="mt-6 text-small text-ash-400">{data.datesLabel}</p>
          )}
        </ScrollRise>
      </div>
    </section>
  );
}
