"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  FPS_STEP_DOWN,
  TIER_ORDER,
  detectTier,
  sampleFps,
  stepDown,
  type Tier,
  type TierResult,
} from "@/lib/quality";

export interface QualityState {
  /** Current tier. Starts as "lite" on the server and first paint; check `ready`. */
  tier: Tier;
  /** False until detection has run on the client. Gate WebGL on this. */
  ready: boolean;
  /** Why this tier was chosen (for the dev overlay). */
  reason: string;
  /** Detection result, null before `ready`. */
  detection: TierResult | null;
  /** True if the FPS sampler stepped the tier down from the detected one. */
  steppedDown: boolean;
}

const INITIAL: QualityState = {
  tier: "lite",
  ready: false,
  reason: "detecting",
  detection: null,
  steppedDown: false,
};

const QualityContext = createContext<QualityState>(INITIAL);

export function useQuality(): QualityState {
  return useContext(QualityContext);
}

const SAMPLE_START_DELAY = 1200; // let the first frames and hydration settle
const SAMPLE_MS = 1500;
const MAX_SAMPLES = 3;

export function QualityProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<QualityState>(INITIAL);
  const tierRef = useRef<Tier>("lite");

  useEffect(() => {
    let disposed = false;
    let cancelSample: (() => void) | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let samples = 0;

    const init = () => {
      performance.mark("tier:start");
      const detection = detectTier();
      performance.mark("tier:done");
      let tier = detection.tier;
      let reason = detection.reason;

      // Dev-only manual override for testing: ?tier=high|medium|lite|static
      if (process.env.NODE_ENV === "development") {
        const forced = new URLSearchParams(window.location.search).get(
          "tier",
        ) as Tier | null;
        if (forced && TIER_ORDER.includes(forced)) {
          tier = forced;
          reason = `forced via ?tier=${forced}`;
        }
      }

      tierRef.current = tier;
      setState({ tier, ready: true, reason, detection, steppedDown: false });

      // Short FPS sample that can step the tier down (docs/05). Only on the home page:
      // it is the only page with real-time 3D, and sampling elsewhere would measure that
      // page's own intro (e.g. /team) and step the whole site down for nothing.
      const runSample = () => {
        if (disposed || FPS_STEP_DOWN[tierRef.current] === 0 || samples >= MAX_SAMPLES)
          return;
        if (window.location.pathname !== "/") {
          timer = setTimeout(runSample, 1000);
          return;
        }
        const { promise, cancel } = sampleFps(SAMPLE_MS);
        cancelSample = cancel;
        promise.then((fps) => {
          if (disposed) return;
          samples++;
          if (fps !== null && fps < FPS_STEP_DOWN[tierRef.current]) {
            const next = stepDown(tierRef.current);
            if (next !== tierRef.current) {
              tierRef.current = next;
              setState((s) => ({
                ...s,
                tier: next,
                reason: `${Math.round(fps)} fps sample, stepped down`,
                steppedDown: true,
              }));
            }
          }
          timer = setTimeout(runSample, 500);
        });
      };
      timer = setTimeout(runSample, SAMPLE_START_DELAY);
    };

    // Detect after mount, when the browser is idle (the first WebGL probe is costly; later
    // page loads in the tab reuse the cached probe).
    let idle: number | null = null;
    if ("requestIdleCallback" in window)
      idle = window.requestIdleCallback(init, { timeout: 150 });
    else timer = setTimeout(init, 0);

    return () => {
      disposed = true;
      if (idle !== null) window.cancelIdleCallback(idle);
      if (timer) clearTimeout(timer);
      cancelSample?.();
    };
  }, []);

  const value = useMemo(() => state, [state]);
  return <QualityContext.Provider value={value}>{children}</QualityContext.Provider>;
}
