import type { Metadata } from "next";
import { Button } from "@/components/ui";
import { GameOverLaser } from "@/components/layout/GameOverLaser";

export const metadata: Metadata = { title: "Game over" };

/** 404: black screen, one thin red cut drops from the top, then the message. */
export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-32 text-center">
      <GameOverLaser>
        <h1 data-go="item" className="headline text-display text-paper-100">
          Game over
        </h1>
        <p
          data-go="item"
          className="mt-6 max-w-[30rem] text-lead text-pretty text-ash-400"
        >
          This page does not exist. The link may be wrong, or the page may have moved.
        </p>
        <div
          data-go="item"
          className="mt-10 flex flex-wrap items-center justify-center gap-3"
        >
          <Button href="/" variant="light" size="lg">
            Back to home
          </Button>
          <Button href="/events" variant="secondary" size="lg">
            See all events
          </Button>
        </div>
      </GameOverLaser>
    </main>
  );
}
