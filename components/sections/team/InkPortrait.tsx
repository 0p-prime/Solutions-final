import { initials, r2, seeded } from "./team-data";
import styles from "./team.module.css";

/**
 * Original ink portrait used while a member has no photo: a red moon behind a brush-cut
 * silhouette (placeholders) or the member's initials in display type (real member, no photo).
 * Variation (moon position/size, silhouette, tilt) is seeded by the member id, so it is
 * identical on the server and the client.
 */
export function InkPortrait({
  id,
  name,
  placeholder,
}: {
  id: string;
  name: string;
  placeholder: boolean;
}) {
  const rand = seeded(`portrait:${id}`);
  const cx = r2(50 + (rand() - 0.5) * 26);
  const cy = r2(52 + (rand() - 0.5) * 14);
  const r = r2(22 + rand() * 8);
  const variant = Math.floor(rand() * 3);
  const tilt = r2((rand() - 0.5) * 7);
  const mistY = r2(30 + rand() * 30);
  const letters = initials(name);

  return (
    <div className={styles.inkPortrait} aria-hidden="true">
      <svg
        viewBox="0 0 100 140"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
        focusable="false"
      >
        {/* the moon, with a brush-dry edge: dull ink-red (duotone), lit on hover/focus */}
        <g>
          <circle cx={cx} cy={cy} r={r} fill="#5a2730" />
          <circle
            cx={cx}
            cy={cy}
            r={r + 2.2}
            fill="none"
            strokeWidth="1.2"
            strokeDasharray="22 6 40 4 14 9"
            stroke="#5a2730"
          />
        </g>
        <g className={styles.moonLit}>
          <circle cx={cx} cy={cy} r={r} className="fill-blood-500" />
          <circle
            cx={cx}
            cy={cy}
            r={r + 2.2}
            fill="none"
            strokeWidth="1.2"
            strokeDasharray="22 6 40 4 14 9"
            className="stroke-blood-500"
            opacity="0.55"
          />
        </g>
        {/* mist strokes */}
        <path
          d={`M-4 ${mistY}c18-3 34 2 52-1s36-4 56 0`}
          fill="none"
          strokeWidth="2.4"
          strokeLinecap="round"
          className="stroke-paper-100"
          opacity="0.1"
        />
        <path
          d={`M8 ${mistY + 9}c14-2 28 1 44-1`}
          fill="none"
          strokeWidth="1.2"
          strokeLinecap="round"
          className="stroke-paper-100"
          opacity="0.08"
        />

        {placeholder || !letters ? (
          <g
            transform={`rotate(${tilt} 50 140)`}
            className="fill-ink-950 stroke-paper-100/25"
            strokeWidth="0.6"
          >
            {/* shoulders and neck: one brush-like sweep */}
            <path d="M6 141c3-22 14-34 30-39 5-2 8-5 8-10h12c0 5 3 8 8 10 16 5 27 17 30 39z" />
            {/* head */}
            <ellipse cx="50" cy="70" rx="13.5" ry="17" />
            {variant === 0 && (
              // short cropped hair
              <path d="M36 68c-1-12 6-20 14-20 9 0 15 7 14 20-3-7-8-10-14-10-6 0-11 3-14 10z" />
            )}
            {variant === 1 && (
              // long hair falling to the shoulders
              <path d="M35 70c-2-14 5-23 15-23s17 9 15 23c1 10 3 18 8 24-9 1-14-4-16-12l-1-14c-2-5-4-7-6-8-2 1-4 3-6 8l-1 14c-2 8-7 13-16 12 5-6 7-14 8-24z" />
            )}
            {variant === 2 && (
              // topknot
              <>
                <path d="M36.5 66c0-11 6-18 13.5-18S63.5 55 63.5 66c-3-6-8-9-13.5-9s-10.5 3-13.5 9z" />
                <path d="M46 49c-1-4 1-7 4-8 3 1 5 4 4 8z" />
              </>
            )}
          </g>
        ) : (
          <text
            x="50"
            y="94"
            textAnchor="middle"
            className="fill-paper-100 font-display"
            fontSize="40"
            fontWeight="700"
          >
            {letters}
          </text>
        )}
      </svg>
    </div>
  );
}
