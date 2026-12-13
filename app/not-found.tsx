import type { Metadata } from "next";
import { Button } from "@/components/ui";
import { GameOverLaser } from "@/components/layout/GameOverLaser";

export const metadata: Metadata = { title: "Game over" };

/** 404: black screen, a thin red laser drops from the top, then GAME OVER. */
export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-black px-5 py-32 text-center">
      <GameOverLaser>
        <p className="label text-ash-400" data-go="item">
          Error 404
        </p>
        <h1
          data-go="item"
          className="mt-4 font-display text-[clamp(3.25rem,1rem+12vw,10rem)] leading-[0.95] font-bold tracking-tight text-paper-100 uppercase"
        >
          Game <span className="text-blood-500">over</span>
        </h1>
        <p data-go="item" className="mt-6 font-display text-h3 text-paper-100/90">
          This game does not exist.
        </p>
        <div
          data-go="item"
          className="mt-10 flex flex-wrap items-center justify-center gap-3"
        >
          <Button href="/" size="lg" arrow>
            Back to home
          </Button>
          <Button href="/events" variant="secondary" size="lg">
            See the games
          </Button>
        </div>
      </GameOverLaser>
    </main>
  );
}
