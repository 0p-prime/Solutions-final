import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { Suit } from "@/lib/data";

/**
 * Share cards (1200×630), rendered at build time (docs/03, Stage 6). Original layout:
 * ink field, one red blade cut, a paper playing card, serif title, mono HUD line.
 * Fonts are Latin subsets of OFL fonts in assets/fonts (build time only, never shipped).
 */
export const OG_SIZE = { width: 1200, height: 630 };

const INK = "#07080B";
const PAPER = "#F6F4EF";
const BLOOD = "#C8102E";
const CYAN = "#3EE6F0";
const SUIT_COLOR: Record<Suit, string> = {
  spades: "#1A1C22",
  hearts: "#C8102E",
  diamonds: "#1E6FB8",
  clubs: "#2C7A55",
};

function SuitShape({ suit, size, color }: { suit: Suit; size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      {suit === "spades" && (
        <path d="M12 2C12 2 4 8.5 4 13.5a4 4 0 0 0 7 2.6C10.8 18.5 10 20 8.5 22h7c-1.5-2-2.3-3.5-2.5-5.9a4 4 0 0 0 7-2.6C20 8.5 12 2 12 2z" />
      )}
      {suit === "hearts" && (
        <path d="M12 21C12 21 3 14.5 3 8.5a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1C21 14.5 12 21 12 21z" />
      )}
      {suit === "diamonds" && (
        <path d="M12 2C13 6 17 9.5 20 12c-3 2.5-7 6-8 10-1-4-5-7.5-8-10 3-2.5 7-6 8-10z" />
      )}
      {suit === "clubs" && (
        <>
          <circle cx="12" cy="7.2" r="4.4" />
          <circle cx="7" cy="14" r="4.4" />
          <circle cx="17" cy="14" r="4.4" />
          <path d="M12 12c0 5-1 7.5-3.5 10h7C13 19.5 12 17 12 12z" />
        </>
      )}
    </svg>
  );
}

async function fonts() {
  const dir = join(process.cwd(), "assets/fonts");
  const [serif, mono] = await Promise.all([
    readFile(join(dir, "ShipporiMinchoB1-Bold-latin.ttf")),
    readFile(join(dir, "JetBrainsMono-Medium-latin.ttf")),
  ]);
  return [
    { name: "Shippori", data: serif, weight: 700 as const, style: "normal" as const },
    { name: "JBMono", data: mono, weight: 500 as const, style: "normal" as const },
  ];
}

export interface OgCardProps {
  kicker: string; // mono line above the title
  title: string;
  meta?: string[] | null; // mono HUD lines below the title (Latin only: no ₹ glyph)
  footnote?: string | null;
  card?: { suit: Suit; rank: string } | null;
}

export async function renderOg({ kicker, title, meta, footnote, card }: OgCardProps) {
  const titleSize = title.length > 26 ? 76 : title.length > 16 ? 96 : 116;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: INK,
        color: PAPER,
        fontFamily: "Shippori",
        overflow: "hidden",
      }}
    >
      {/* blade cut */}
      <div
        style={{
          position: "absolute",
          left: -100,
          top: 470,
          width: 1500,
          height: 4,
          background: BLOOD,
          transform: "rotate(-14deg)",
          boxShadow: `0 0 24px ${BLOOD}`,
        }}
      />
      {/* HUD corners */}
      {[
        {
          left: 36,
          top: 36,
          borderLeft: `2px solid ${PAPER}55`,
          borderTop: `2px solid ${PAPER}55`,
        },
        {
          right: 36,
          top: 36,
          borderRight: `2px solid ${PAPER}55`,
          borderTop: `2px solid ${PAPER}55`,
        },
        {
          left: 36,
          bottom: 36,
          borderLeft: `2px solid ${PAPER}55`,
          borderBottom: `2px solid ${PAPER}55`,
        },
        {
          right: 36,
          bottom: 36,
          borderRight: `2px solid ${PAPER}55`,
          borderBottom: `2px solid ${PAPER}55`,
        },
      ].map((s, i) => (
        <div key={i} style={{ position: "absolute", width: 40, height: 40, ...s }} />
      ))}

      {card && (
        <div
          style={{
            position: "absolute",
            right: 110,
            top: 95,
            width: 300,
            height: 420,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: 24,
            background: PAPER,
            color: SUIT_COLOR[card.suit],
            borderRadius: 18,
            transform: "rotate(6deg)",
            boxShadow: "0 30px 60px rgba(0,0,0,0.6)",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              width: 56,
            }}
          >
            <div style={{ fontSize: 56, lineHeight: 1 }}>{card.rank}</div>
            <SuitShape suit={card.suit} size={40} color={SUIT_COLOR[card.suit]} />
          </div>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <SuitShape suit={card.suit} size={150} color={SUIT_COLOR[card.suit]} />
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              width: 56,
              alignSelf: "flex-end",
              transform: "rotate(180deg)",
            }}
          >
            <div style={{ fontSize: 56, lineHeight: 1 }}>{card.rank}</div>
            <SuitShape suit={card.suit} size={40} color={SUIT_COLOR[card.suit]} />
          </div>
        </div>
      )}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 96px",
          width: card ? 760 : 1200,
          height: "100%",
        }}
      >
        <div
          style={{ fontFamily: "JBMono", fontSize: 24, letterSpacing: 4, color: CYAN }}
        >
          {kicker}
        </div>
        <div style={{ fontSize: titleSize, lineHeight: 1.02, marginTop: 22 }}>
          {title}
        </div>
        <div style={{ width: 120, height: 4, background: BLOOD, marginTop: 30 }} />
        {meta?.map((line, i) => (
          <div
            key={line}
            style={{
              fontFamily: "JBMono",
              fontSize: 26,
              letterSpacing: 2,
              marginTop: i === 0 ? 28 : 8,
              color: `${PAPER}CC`,
            }}
          >
            {line}
          </div>
        ))}
        {footnote && (
          <div style={{ fontSize: 28, marginTop: 18, color: `${PAPER}99` }}>
            {footnote}
          </div>
        )}
      </div>
    </div>,
    { ...OG_SIZE, fonts: await fonts() },
  );
}
