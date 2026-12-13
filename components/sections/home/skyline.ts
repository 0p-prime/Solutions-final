/** Deterministic SVG skyline generator for the lite and static tiers (no image plates yet). */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Skyline {
  body: string;
  windows: string;
  neon: { x: number; y: number; w: number; h: number; c: string }[];
}

/** Buildings across a 1000-wide viewBox, baseline at `base`. Lower middle = the moon valley. */
export function makeSkyline(
  seed: number,
  count: number,
  minH: number,
  maxH: number,
  base: number,
  valley = 0,
  windowRate = 0,
  neonCount = 0,
): Skyline {
  const r = rng(seed);
  let body = "";
  let windows = "";
  const neon: Skyline["neon"] = [];
  let x = -10;
  const colors = ["#3ee6f0", "#ff3d7f", "#ff2a2a"];
  while (x < 1010) {
    const w = (1000 / count) * (0.7 + r() * 0.9);
    let h = minH + Math.pow(r(), 1.6) * (maxH - minH);
    // lower the buildings in the middle so the moon shows between the towers
    const mid = 1 - Math.min(1, Math.abs(x + w / 2 - 500) / 260);
    h *= 1 - valley * mid;
    const y = base - h;
    body += `M${x.toFixed(1)} ${base}V${y.toFixed(1)}H${(x + w).toFixed(1)}V${base}Z`;
    if (h > maxH * 0.6 && r() < 0.5) {
      const w2 = w * 0.55;
      const h2 = h * (0.12 + r() * 0.18);
      body += `M${(x + w * 0.22).toFixed(1)} ${y.toFixed(1)}V${(y - h2).toFixed(1)}H${(x + w * 0.22 + w2).toFixed(1)}V${y.toFixed(1)}Z`;
    }
    if (windowRate > 0) {
      for (let wy = y + 6; wy < base - 4; wy += 7) {
        for (let wx = x + 3; wx < x + w - 4; wx += 6) {
          if (r() < windowRate)
            windows += `M${wx.toFixed(1)} ${wy.toFixed(1)}h2.4v3h-2.4z`;
        }
      }
    }
    if (neonCount > 0 && neon.length < neonCount && r() < 0.25) {
      neon.push({
        x: x + w * 0.5 - 2,
        y: y + 8 + r() * Math.max(6, h * 0.4),
        w: 4,
        h: 14 + r() * 24,
        c: colors[Math.floor(r() * 3)],
      });
    }
    x += w + (r() < 0.3 ? 4 : 0);
  }
  return { body, windows, neon };
}

export function makeStars(seed: number, n: number) {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({
    x: r() * 100,
    y: r() * 55,
    s: 0.6 + r() * 1.4,
    o: 0.3 + r() * 0.7,
  }));
}
