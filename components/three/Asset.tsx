"use client";

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { useThree } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import type { AnimationClip, Object3D } from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  ASSETS,
  assetUrl,
  OUTER_ATLAS,
  SAMURAI_MOTION_URL,
  type AssetKey,
} from "@/lib/intro/assets";
import { collectTextures, compileHidden, warmGate } from "@/lib/intro/warm";
import { PLACEHOLDERS } from "./placeholders";

interface AssetProps {
  asset: AssetKey;
  /** Called once with the root (real GLB clone or placeholder) so the parent can look up
   *  nodes and materials by their contract names, plus the GLB's clips (none for placeholders). */
  onReady?: (root: Object3D, clips: AnimationClip[]) => void;
}

/**
 * Which asset variant to load. Set once from the tier the canvas started on, so a
 * mid-session step-down never swaps (and re-fetches) a model that is already showing.
 */
export const AssetTierContext = createContext<"high" | "medium">("high");

/** True inside the intro scene, whose shader warm-up gate (lib/intro/warm.ts) late models
 *  join. Other canvases (showcase, katana stage) warm up in their own way. */
export const IntroWarmContext = createContext(false);

function Real({ asset, onReady }: AssetProps) {
  const tier = useContext(AssetTierContext);
  const gltf = useGLTF(assetUrl(asset, tier), false, true);
  // SkeletonUtils keeps skinned meshes bound to their own cloned bones
  const root = useMemo(() => cloneSkinned(gltf.scene), [gltf.scene]);
  useLayoutEffect(
    () => onReady?.(root, gltf.animations),
    [root, onReady, gltf.animations],
  );
  // a model that arrives after the scene's warm-up (streamed skyline, a late load) stays
  // hidden until its shaders are compiled, so it never blocks a frame (lib/intro/warm.ts)
  const { gl, camera, scene } = useThree();
  const gated = useContext(IntroWarmContext);
  const wrap = useRef<import("three").Group>(null);
  useEffect(() => {
    const g = wrap.current;
    if (!g || !gated || !warmGate.open) return;
    let live = true;
    let raf = 0;
    g.visible = false;
    compileHidden(gl, g, camera, scene).finally(() => {
      // then its textures, one per frame
      const queue = collectTextures(g);
      const step = () => {
        if (!live) return;
        const t = queue.shift();
        if (t) {
          gl.initTexture(t);
          raf = requestAnimationFrame(step);
        } else g.visible = true;
      };
      step();
    });
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      g.visible = true;
    };
  }, [root, gl, camera, scene, gated]);
  return (
    <group ref={wrap}>
      <primitive object={root} />
    </group>
  );
}

function Placeholder({ asset, onReady }: AssetProps) {
  const root = useMemo(() => PLACEHOLDERS[asset](), [asset]);
  useLayoutEffect(() => onReady?.(root, []), [root, onReady]);
  useEffect(
    () => () => {
      root.traverse((o) => {
        const m = o as import("three").Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose?.();
      });
    },
    [root],
  );
  return <primitive object={root} />;
}

/** Renders the real GLB when the manifest flag is on, the contract-matched placeholder otherwise. */
export function Asset(props: AssetProps) {
  return ASSETS[props.asset].real ? <Real {...props} /> : <Placeholder {...props} />;
}

/** Start every real asset's download at once (call before mounting the scene): mounting
 *  them one Suspense step at a time would chain the downloads. */
export function preloadRealAssets(tier: "high" | "medium"): void {
  (Object.keys(ASSETS) as AssetKey[]).forEach((k) => {
    if (ASSETS[k].real) useGLTF.preload(assetUrl(k, tier), false, true);
  });
  if (ASSETS.cityFar.real) useTexture.preload([OUTER_ATLAS.base, OUTER_ATLAS.emissive]);
  // the samurai's clips and sword bones (components/three/samurai-katana.tsx)
  if (ASSETS.samurai.real) useGLTF.preload(SAMURAI_MOTION_URL, false, false);
}
