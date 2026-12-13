"use client";

import { useMemo } from "react";
import { LITE_PLATES } from "@/lib/intro/assets";
import { BEAT } from "@/lib/intro/timeline";
import { makeSkyline, makeStars } from "./skyline";
import styles from "./Lite25D.module.css";

/**
 * 2.5D night scene for the Lite tier (phones) and the Static tier's key art: gradient sky,
 * a CSS red moon with glow, three parallax skyline layers, the airship, the card in two
 * halves, the samurai, the katana and an SVG slash. Everything is a stand-in made in code
 * until the Blender plates exist (public/images/intro/, see lib/intro/assets.ts LITE_PLATES).
 * TODO: when LITE_PLATES is true, swap the skyline SVGs for the WebP plates and cut-outs.
 */

interface NightSceneProps {
  /** Mono line drawn on the airship panel. */
  visaLabel: string;
  /** Static tier: no scrub targets needed, just the composed key art. */
  still?: boolean;
}

const CUT = { ax: 0, ay: 75.7, bx: 100, by: 24.3 };

function CardFace() {
  return (
    <svg viewBox="0 0 250 350" className="h-full w-full" aria-hidden="true">
      <rect width="250" height="350" rx="12" fill="#e9e5dc" />
      <rect
        x="14"
        y="14"
        width="222"
        height="322"
        rx="6"
        fill="none"
        stroke="#07080b"
        strokeWidth="1.6"
      />
      <rect
        x="19"
        y="19"
        width="212"
        height="312"
        rx="4"
        fill="none"
        stroke="#c9a45c"
        strokeWidth="0.8"
      />
      <path
        d="M125 78C130 100 190 120 188 168C187 205 150 214 136 190C137 214 143 232 158 252H92C107 232 113 214 114 190C100 214 63 205 62 168C60 120 120 100 125 78Z"
        fill="#07080b"
        transform="translate(0 6) scale(1 1)"
      />
      <path d="M40 270L214 96" stroke="#c8102e" strokeWidth="1.4" />
      <text
        x="38"
        y="60"
        fontFamily="Georgia, serif"
        fontWeight="700"
        fontSize="34"
        fill="#07080b"
      >
        A
      </text>
      <path
        d="M45 70c3 8 14 11 14 19s-7 8-9 4c0 5 1 7 3 10h-16c2-3 3-5 3-10c-2 4-9 4-9-4s11-11 14-19z"
        fill="#07080b"
      />
      <g transform="rotate(180 125 175)">
        <text
          x="38"
          y="60"
          fontFamily="Georgia, serif"
          fontWeight="700"
          fontSize="34"
          fill="#07080b"
        >
          A
        </text>
        <path
          d="M45 70c3 8 14 11 14 19s-7 8-9 4c0 5 1 7 3 10h-16c2-3 3-5 3-10c-2 4-9 4-9-4s11-11 14-19z"
          fill="#07080b"
        />
      </g>
    </svg>
  );
}

export function KatanaSvg({ withSheath = false }: { withSheath?: boolean }) {
  return (
    <svg
      viewBox="0 0 640 60"
      className="h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="k-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6c737d" />
          <stop offset="0.55" stopColor="#c7ced6" />
          <stop offset="1" stopColor="#8f98a3" />
        </linearGradient>
        <linearGradient id="k-gleam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff1c8" stopOpacity="1" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g data-lite="sword">
        {/* handle + wrap */}
        <rect x="6" y="24" width="150" height="14" rx="6" fill="#a30d27" />
        <path
          d="M30 24l10 14M54 24l10 14M78 24l10 14M102 24l10 14M126 24l10 14"
          stroke="#4a0510"
          strokeWidth="2"
        />
        <circle cx="10" cy="31" r="8" fill="#c9a45c" />
        {/* tsuba */}
        <rect x="156" y="8" width="10" height="46" rx="4" fill="#c9a45c" />
        <rect x="166" y="22" width="14" height="18" fill="#c9a45c" />
        {/* blade */}
        <path d="M180 24H590Q618 26 630 31L592 38H180Z" fill="url(#k-steel)" />
        <path d="M186 35H585" stroke="#f5f8fb" strokeWidth="1.6" strokeLinecap="round" />
        <rect
          data-lite="gleam"
          x="180"
          y="22"
          width="90"
          height="18"
          fill="url(#k-gleam)"
          opacity="0"
          style={{ mixBlendMode: "screen" }}
        />
      </g>
      {withSheath && (
        <g data-lite="sheath">
          <path
            d="M184 20H594Q640 24 640 31Q640 38 594 42H184Z"
            fill="#08090c"
            stroke="#c9a45c"
            strokeWidth="1"
            opacity="0.98"
          />
          <path d="M200 27H590" stroke="#2c2f38" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}

function Airship({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 420 160" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="a-env" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b6778" />
          <stop offset="1" stopColor="#262d38" />
        </linearGradient>
      </defs>
      <path d="M30 62L2 28L40 50Z M30 74L2 108L40 86Z" fill="#303845" />
      <ellipse cx="210" cy="68" rx="190" ry="52" fill="url(#a-env)" />
      <path
        d="M92 20Q90 68 92 116M330 20Q332 68 330 116"
        stroke="#c9a45c"
        strokeWidth="2"
        fill="none"
      />
      <rect
        x="118"
        y="50"
        width="190"
        height="34"
        rx="3"
        fill="#05080b"
        stroke="#3ee6f0"
        strokeWidth="1.5"
      />
      <text
        x="213"
        y="72"
        textAnchor="middle"
        fontFamily="ui-monospace, Consolas, monospace"
        fontWeight="700"
        fontSize="15"
        fill="#edeae3"
      >
        {label}
      </text>
      <rect x="160" y="118" width="100" height="22" rx="4" fill="#262d38" />
      <circle cx="26" cy="68" r="3" fill="#ff1a1a" />
      <circle cx="398" cy="68" r="3" fill="#ff1a1a" />
    </svg>
  );
}

function Samurai() {
  return (
    <svg viewBox="0 0 100 200" className="h-full w-full" aria-hidden="true">
      <g fill="#050507">
        <path d="M50 4L14 32Q50 22 86 32Z" />
        <circle cx="50" cy="39" r="7.5" />
        <path d="M37 46L63 46L68 104L32 104Z" />
        <path d="M32 100L68 100L86 196L58 196L50 126L42 196L14 196Z" />
        <path d="M34 50L20 92L26 96L40 60Z M66 50L80 80L72 86L60 62Z" />
        <rect x="6" y="104" width="4" height="62" rx="2" transform="rotate(-18 8 104)" />
      </g>
    </svg>
  );
}

function Plate({ name, lite }: { name: "far" | "mid" | "near"; lite: string }) {
  return (
    <picture data-lite={lite}>
      <source
        media="(orientation: portrait)"
        srcSet={`/images/intro/plate-${name}-9x16.webp`}
      />
      <img
        src={`/images/intro/plate-${name}-16x9.webp`}
        alt=""
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom"
      />
    </picture>
  );
}

const SKY_BG =
  "linear-gradient(to bottom, #04050a 0%, #0b0709 38%, #2a0d0e 66%, #5a1f16 100%)";

/** The composed scene. `data-lite` attributes are the GSAP scrub targets. */
export function NightScene({ visaLabel, still = false }: NightSceneProps) {
  const stars = useMemo(() => makeStars(7, 70), []);
  const far = useMemo(() => makeSkyline(11, 38, 30, 130, 300, 0.7, 0), []);
  const mid = useMemo(() => makeSkyline(23, 26, 50, 190, 300, 0.55, 0.16, 8), []);
  const near = useMemo(() => makeSkyline(37, 15, 70, 250, 300, 0.45, 0.1, 6), []);
  const leaves = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        left: `${(i * 83) % 100}%`,
        dur: 9 + ((i * 7) % 8),
        delay: -((i * 3.7) % 12),
        scale: 0.7 + ((i * 13) % 10) / 12,
      })),
    [],
  );

  return (
    <div className="absolute inset-0 overflow-hidden bg-ink-950" aria-hidden="true">
      <div data-lite="sky" className="absolute inset-0" style={{ background: SKY_BG }} />
      <svg
        data-lite="stars"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
      >
        {stars.map((s, i) => (
          <circle
            key={i}
            cx={s.x}
            cy={s.y}
            r={s.s * 0.12}
            fill="#cfd8ff"
            opacity={s.o * 0.7}
          />
        ))}
      </svg>

      {/* moon: CSS disc with crater shading and a red halo */}
      <div
        data-lite="moon"
        className="absolute top-[30%] left-1/2 aspect-square w-[min(92vw,74vh)] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle at 34% 30%, rgba(255,120,60,0.55) 0 8%, transparent 9%), radial-gradient(circle at 66% 62%, rgba(90,10,20,0.6) 0 10%, transparent 11%), radial-gradient(circle at 44% 72%, rgba(90,10,20,0.5) 0 6%, transparent 7%), radial-gradient(circle at 70% 28%, rgba(90,10,20,0.45) 0 7%, transparent 8%), radial-gradient(circle at 42% 40%, #ff5a2a 0%, #e0301e 34%, #c8102e 62%, #6a0a1c 92%, #3a0510 100%)",
          boxShadow:
            "0 0 60px 20px rgba(255,70,30,0.45), 0 0 220px 90px rgba(200,16,46,0.35), inset -30px -20px 80px rgba(40,0,10,0.55)",
        }}
      />

      <div
        data-lite="airship"
        className="absolute top-[22%] left-0 w-[64vw] max-w-[38rem] md:w-[34vw]"
        style={{ aspectRatio: "420 / 160" }}
      >
        <Airship label={visaLabel || "VISA · DATES TBA"} />
      </div>

      {LITE_PLATES ? (
        <>
          <div data-lite="far" className="absolute inset-0">
            <Plate name="far" lite="far-i" />
          </div>
          <div data-lite="mid" className="absolute inset-0">
            <Plate name="mid" lite="mid-i" />
          </div>
          <div data-lite="near" className="absolute inset-0">
            <Plate name="near" lite="near-i" />
          </div>
        </>
      ) : (
        <>
          <svg
            data-lite="far"
            className="absolute bottom-0 left-0 h-[48%] w-full"
            viewBox="0 0 1000 300"
            preserveAspectRatio="none"
          >
            <path d={far.body} fill="#2c0f12" />
          </svg>
          <svg
            data-lite="mid"
            className="absolute bottom-0 left-0 h-[44%] w-full"
            viewBox="0 0 1000 300"
            preserveAspectRatio="none"
          >
            <path d={mid.body} fill="#190a0d" />
            <path d={mid.windows} fill="#ffb868" opacity="0.7" />
            <g className={styles.neonOn} data-lite="neon">
              {mid.neon.map((n, i) => (
                <rect
                  key={i}
                  x={n.x}
                  y={n.y}
                  width={n.w}
                  height={n.h}
                  fill={n.c}
                  opacity="0.9"
                />
              ))}
            </g>
          </svg>
          <svg
            data-lite="near"
            className="absolute bottom-0 left-0 h-[38%] w-full"
            viewBox="0 0 1000 300"
            preserveAspectRatio="none"
          >
            <path d={near.body} fill="#08080b" />
            <path d={near.windows} fill="#ffb868" opacity="0.55" />
            <g className={styles.neonOn}>
              {near.neon.map((n, i) => (
                <rect
                  key={i}
                  x={n.x}
                  y={n.y}
                  width={n.w}
                  height={n.h}
                  fill={n.c}
                  opacity="0.95"
                />
              ))}
            </g>
          </svg>
        </>
      )}
      <div className="absolute inset-x-0 bottom-0 h-[10%] bg-gradient-to-t from-ink-950 to-transparent" />

      {/* the card, pre-split along the cut */}
      <div
        data-lite="card"
        className={`${still ? "hidden" : ""}absolute top-[34%] left-1/2 aspect-[5/7] w-[min(54vw,36vh)] -translate-x-1/2 -translate-y-1/2`}
        style={{ perspective: 800 }}
      >
        <div
          data-lite="card-left"
          className="absolute inset-0 drop-shadow-[0_0_30px_rgba(255,60,30,0.35)]"
          style={{
            clipPath: `polygon(0 0, 100% 0, ${CUT.bx}% ${CUT.by}%, ${CUT.ax}% ${CUT.ay}%)`,
          }}
        >
          <CardFace />
        </div>
        <div
          data-lite="card-right"
          className="absolute inset-0 drop-shadow-[0_0_30px_rgba(255,60,30,0.35)]"
          style={{
            clipPath: `polygon(${CUT.ax}% ${CUT.ay}%, ${CUT.bx}% ${CUT.by}%, 100% 100%, 0 100%)`,
          }}
        >
          <CardFace />
        </div>
        <div
          data-lite="gap"
          className="absolute top-1/2 left-1/2 h-[6px] w-[190%] -translate-x-1/2 -translate-y-1/2 -rotate-[35.8deg] bg-blood-500 opacity-0 shadow-[0_0_30px_10px_rgba(255,50,30,0.85)]"
        />
      </div>

      <div
        data-lite="samurai"
        className="absolute bottom-[9%] left-1/2 h-[24%] w-auto -translate-x-1/2 opacity-0"
        style={{ aspectRatio: "1 / 2" }}
      >
        <Samurai />
      </div>

      {/* leaves on the wind */}
      {!still &&
        leaves.map((l, i) => (
          <span
            key={i}
            className={styles.leaf}
            style={{
              left: l.left,
              animationDuration: `${l.dur}s`,
              animationDelay: `${l.delay}s`,
              scale: String(l.scale),
            }}
          />
        ))}

      {/* katana + slash for the intro */}
      {!still && (
        <>
          <svg
            data-lite="slash"
            className="absolute inset-0 h-full w-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <path
              data-lite="slash-path"
              d="M-12 118 Q 38 60 112 -14"
              fill="none"
              stroke="#e0233f"
              strokeWidth="2.4"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset="1"
              style={{ filter: "drop-shadow(0 0 3px rgba(255,40,40,0.95))" }}
            />
          </svg>
          <div
            data-lite="katana"
            className="absolute top-[34%] left-1/2 h-[7vw] min-h-9 w-[92vw] max-w-[44rem] opacity-0"
          >
            <KatanaSvg withSheath />
          </div>
        </>
      )}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(4,4,8,0.75)_100%)]" />
    </div>
  );
}

export { BEAT };
