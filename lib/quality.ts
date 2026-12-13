/**
 * Performance tier detection (docs/05). Pure client-side helpers; the React context lives
 * in lib/quality-provider.tsx.
 */
export type Tier = "high" | "medium" | "lite" | "static";

export const TIER_ORDER: readonly Tier[] = ["high", "medium", "lite", "static"] as const;

/** Next tier down, or the same tier if already at the bottom. */
export function stepDown(tier: Tier): Tier {
  const i = TIER_ORDER.indexOf(tier);
  // FPS-based step-down stops at lite: static means "no WebGL / reduced motion" only.
  return i >= TIER_ORDER.indexOf("lite") ? tier : TIER_ORDER[i + 1];
}

export interface TierSignals {
  reducedMotion: boolean;
  coarsePointer: boolean;
  cores: number | null;
  memoryGB: number | null;
  saveData: boolean;
  webgl: boolean;
  renderer: string | null;
  softwareRenderer: boolean;
  integratedGpu: boolean;
  width: number;
}

export interface TierResult {
  tier: Tier;
  signals: TierSignals;
  reason: string;
}

interface NavigatorExtras {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

const PROBE_KEY = "solutions-webgl-probe-v1";

/**
 * Creating a WebGL context can block the main thread for 0.5-1.3 s (GPU process spin-up),
 * so the answer is cached for the tab session: only the first page load pays for it.
 * Every other signal (reduced motion, pointer, width) is still read fresh each time.
 */
function probeWebGL(): { webgl: boolean; renderer: string | null } {
  try {
    const cached = sessionStorage.getItem(PROBE_KEY);
    if (cached) return JSON.parse(cached) as { webgl: boolean; renderer: string | null };
  } catch {
    /* storage blocked: probe below */
  }
  const result = probeWebGLNow();
  try {
    sessionStorage.setItem(PROBE_KEY, JSON.stringify(result));
  } catch {
    /* ignore */
  }
  return result;
}

function probeWebGLNow(): { webgl: boolean; renderer: string | null } {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      (canvas.getContext("webgl2") as WebGLRenderingContext | null) ??
      (canvas.getContext("webgl") as WebGLRenderingContext | null);
    if (!gl) return { webgl: false, renderer: null };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return { webgl: true, renderer };
  } catch {
    return { webgl: false, renderer: null };
  }
}

export function readSignals(): TierSignals {
  const nav = navigator as Navigator & NavigatorExtras;
  const { webgl, renderer } = probeWebGL();
  const r = renderer ?? "";
  return {
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    coarsePointer: window.matchMedia("(pointer: coarse)").matches,
    cores: nav.hardwareConcurrency ?? null,
    memoryGB: nav.deviceMemory ?? null,
    saveData: nav.connection?.saveData === true,
    webgl,
    renderer,
    softwareRenderer: /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(
      r,
    ),
    integratedGpu:
      /intel.*(hd|uhd|iris)|mali-[gt]?[1-4]\d\d|adreno \(?tm\)? ?[1-5]\d\d|powervr/i.test(
        r,
      ),
    width: window.innerWidth,
  };
}

export function chooseTier(s: TierSignals): { tier: Tier; reason: string } {
  if (s.reducedMotion) return { tier: "static", reason: "prefers-reduced-motion" };
  if (!s.webgl) return { tier: "static", reason: "no WebGL" };

  if (s.saveData) return { tier: "lite", reason: "saveData" };
  if (s.softwareRenderer) return { tier: "lite", reason: "software renderer" };
  if (s.coarsePointer && s.width < 768)
    return { tier: "lite", reason: "phone (coarse pointer, narrow)" };
  if (s.memoryGB !== null && s.memoryGB <= 2)
    return { tier: "lite", reason: "low memory" };
  if (s.cores !== null && s.cores <= 2)
    return { tier: "lite", reason: "2 or fewer cores" };

  if (s.coarsePointer) return { tier: "medium", reason: "tablet or large touch device" };
  if (s.integratedGpu) return { tier: "medium", reason: "integrated GPU" };
  if (s.memoryGB !== null && s.memoryGB <= 4)
    return { tier: "medium", reason: "4 GB or less memory" };
  if (s.cores !== null && s.cores <= 4)
    return { tier: "medium", reason: "4 or fewer cores" };
  if (s.width < 1024) return { tier: "medium", reason: "narrow viewport" };

  return { tier: "high", reason: "desktop with capable GPU" };
}

export function detectTier(): TierResult {
  const signals = readSignals();
  const { tier, reason } = chooseTier(signals);
  return { tier, signals, reason };
}

/** Median-ish FPS over `ms` milliseconds; resolves null if the tab was hidden meanwhile. */
export function sampleFps(ms: number): {
  promise: Promise<number | null>;
  cancel: () => void;
} {
  let raf = 0;
  let cancelled = false;
  const promise = new Promise<number | null>((resolve) => {
    let frames = 0;
    let start = 0;
    const loop = (t: number) => {
      if (cancelled) return resolve(null);
      if (document.hidden) return resolve(null);
      if (!start) start = t;
      frames++;
      const elapsed = t - start;
      if (elapsed >= ms) return resolve((frames - 1) / (elapsed / 1000));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  });
  return {
    promise,
    cancel: () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    },
  };
}

/** FPS below which a tier steps down. */
export const FPS_STEP_DOWN: Record<Tier, number> = {
  high: 45,
  medium: 30,
  lite: 0,
  static: 0,
};
