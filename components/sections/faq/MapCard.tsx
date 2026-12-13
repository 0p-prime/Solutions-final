import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/primitives/button";
import { cn } from "@/lib/cn";

interface MapCardProps {
  /** Google Maps URL; the whole card links there in a new tab. */
  href: string;
  /** Venue name, used in the link's accessible name and the caption. */
  venueName: string;
  /** Optional static map image from data; when null an original stylised SVG is drawn. */
  image: string | null;
}

/* ---- Stylised map art: generated once at module load, rounded to whole units ---- */

const W = 800;
const H = 500;
const PIN = { x: 520, y: 228 };

/** Wobbly closed contour ring (abstract hill lines around the venue). */
function contour(cx: number, cy: number, r: number, k: number): string {
  const pts: string[] = [];
  for (let a = 0; a < 360; a += 12) {
    const t = (a * Math.PI) / 180;
    const rr = r * (1 + 0.13 * Math.sin(3 * t + k) + 0.06 * Math.sin(5 * t + 2 * k));
    pts.push(
      `${Math.round(cx + rr * Math.cos(t) * 1.35)} ${Math.round(cy + rr * Math.sin(t))}`,
    );
  }
  return `M${pts.join("L")}Z`;
}

const CONTOURS = [46, 78, 112, 148, 188, 232].map((r, i) =>
  contour(PIN.x + 30, PIN.y - 20, r, i * 0.7),
);

const MINOR_ROADS = [
  "M0 120L250 170L420 140",
  "M90 500L170 330L250 170L300 0",
  "M420 140L470 320L430 500",
  "M560 500L600 360L800 300",
  "M600 360L470 320",
  "M640 0L660 140L800 170",
  "M0 260L170 330",
  "M250 170L380 230",
];

const MAJOR_ROAD = "M-20 410C160 380 330 330 450 270S690 120 820 90";
const RING_ROAD = "M330 -20C350 120 300 260 350 380S330 470 340 520";

/** Static "map card": a decorative, original stylised map (not a copy of any map
 * service) or a provided static image, as one large tile linking out to Google Maps.
 * No embedded map. */
export function MapCard({ href, venueName, image }: MapCardProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${venueName} in Google Maps (opens in a new tab)`}
      className="group relative block aspect-[4/3] overflow-hidden rounded-tile bg-ink-900 sm:aspect-[16/9] lg:aspect-[21/9]"
    >
      {image ? (
        <Image
          src={image}
          alt=""
          fill
          sizes="(min-width: 1280px) 80rem, 100vw"
          loading="lazy"
          className="object-cover"
        />
      ) : (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          focusable="false"
          className="absolute inset-0 size-full"
        >
          <rect width={W} height={H} className="fill-ink-900" />
          <g fill="none" className="stroke-paper-100" strokeWidth="1.2">
            {CONTOURS.map((d, i) => (
              <path key={i} d={d} opacity={0.08 - i * 0.01} />
            ))}
          </g>
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {MINOR_ROADS.map((d) => (
              <path key={d} d={d} className="stroke-ink-800" strokeWidth="5" />
            ))}
            <path d={RING_ROAD} className="stroke-ink-800" strokeWidth="11" />
            <path d={MAJOR_ROAD} className="stroke-ink-700" strokeWidth="16" />
          </g>
          {/* Venue pin */}
          <g transform={`translate(${PIN.x} ${PIN.y})`}>
            <ellipse cx="0" cy="2" rx="14" ry="4" className="fill-black" opacity="0.6" />
            <path
              d="M0 0C-5 -13 -18 -22 -18 -38A18 18 0 1 1 18 -38C18 -22 5 -13 0 0Z"
              className="fill-paper-100"
            />
            <circle cy="-38" r="6.5" className="fill-ink-950" />
          </g>
        </svg>
      )}

      <span
        className={cn(
          buttonVariants({ variant: "secondary" }),
          "absolute bottom-5 left-5 group-hover:bg-white md:bottom-8 md:left-8",
        )}
      >
        Open in Google Maps
        <ChevronRight aria-hidden="true" className="-mr-1" strokeWidth={2.25} />
      </span>
    </a>
  );
}
