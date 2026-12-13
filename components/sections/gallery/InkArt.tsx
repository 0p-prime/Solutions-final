import { useId } from "react";

interface InkArtProps {
  /** Picks the brush motif (cycles through four). */
  variant: number;
  width: number;
  height: number;
  className?: string;
}

/**
 * Decorative ink-wash stand-in for a photo that has not been supplied yet: paper grain
 * plus one rough brush motif (ensō, slash, ridges, horizon). Original artwork, clearly
 * not a photograph, so it can never pass for a real event image.
 */
export function InkArt({ variant, width, height, className = "" }: InkArtProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const rough = `rough-${uid}`;
  const grain = `grain-${uid}`;
  const wash = `wash-${uid}`;
  // Normalised canvas: 600 wide, height follows the aspect ratio.
  const w = 600;
  const h = Math.round((600 * height) / width);
  const m = Math.min(w, h);
  const cx = w / 2;
  const cy = h / 2;
  const motif = ((variant % 4) + 4) % 4;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <defs>
        <filter id={rough} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.035"
            numOctaves="2"
            seed={motif + 3}
          />
          <feDisplacementMap in="SourceGraphic" scale="14" />
        </filter>
        <filter id={grain} x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.6 0" />
        </filter>
        <radialGradient id={wash} cx="40%" cy="35%" r="80%">
          <stop offset="0" stopColor="#22252E" />
          <stop offset="1" stopColor="#07080B" />
        </radialGradient>
      </defs>

      <rect width={w} height={h} fill={`url(#${wash})`} />
      <rect width={w} height={h} filter={`url(#${grain})`} opacity="0.07" />

      <g
        filter={`url(#${rough})`}
        fill="none"
        strokeLinecap="round"
        className="stroke-paper-100"
      >
        {motif === 0 && (
          // Ensō: an almost-closed brush circle
          <path
            d={`M${cx + m * 0.26} ${cy - m * 0.12}A${m * 0.29} ${m * 0.29} 0 1 1 ${cx + m * 0.18} ${cy - m * 0.22}`}
            strokeWidth={m * 0.055}
            opacity="0.2"
          />
        )}
        {motif === 1 && (
          // A single blade stroke, thick in the middle, tapering to both ends
          <path
            d={`M${w * 0.08} ${h * 0.86}Q${w * 0.46} ${h * 0.44} ${w * 0.92} ${h * 0.12}Q${w * 0.5} ${h * 0.56} ${w * 0.08} ${h * 0.86}Z`}
            className="fill-paper-100"
            stroke="none"
            opacity="0.17"
          />
        )}
        {motif === 2 && (
          // Two mountain ridges
          <>
            <path
              d={`M0 ${h * 0.7}L${w * 0.22} ${h * 0.48}L${w * 0.38} ${h * 0.6}L${w * 0.62} ${h * 0.34}L${w} ${h * 0.66}V${h}H0Z`}
              className="fill-paper-100"
              stroke="none"
              opacity="0.07"
            />
            <path
              d={`M0 ${h * 0.84}L${w * 0.3} ${h * 0.64}L${w * 0.52} ${h * 0.76}L${w * 0.78} ${h * 0.58}L${w} ${h * 0.74}`}
              strokeWidth={m * 0.03}
              opacity="0.2"
            />
          </>
        )}
        {motif === 3 && (
          // Horizon line under a small red sun
          <>
            <path
              d={`M${w * 0.06} ${h * 0.64}C${w * 0.3} ${h * 0.61} ${w * 0.6} ${h * 0.66} ${w * 0.94} ${h * 0.62}`}
              strokeWidth={m * 0.035}
              opacity="0.2"
            />
            <circle
              cx={w * 0.66}
              cy={h * 0.42}
              r={m * 0.075}
              className="fill-blood-500"
              stroke="none"
              opacity="0.85"
            />
          </>
        )}
      </g>
    </svg>
  );
}
