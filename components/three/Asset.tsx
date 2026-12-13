"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import type { AnimationClip, Object3D } from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { ASSETS, assetUrl, SAMURAI_MOTION_URL, type AssetKey } from "@/lib/intro/assets";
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

function Real({ asset, onReady }: AssetProps) {
  const tier = useContext(AssetTierContext);
  const gltf = useGLTF(assetUrl(asset, tier), false, true);
  // SkeletonUtils keeps skinned meshes bound to their own cloned bones
  const root = useMemo(() => cloneSkinned(gltf.scene), [gltf.scene]);
  useLayoutEffect(
    () => onReady?.(root, gltf.animations),
    [root, onReady, gltf.animations],
  );
  return <primitive object={root} />;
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

/** Warm the cache for real, non-deferred assets (call before mounting the scene). */
export function preloadRealAssets(tier: "high" | "medium"): void {
  (Object.keys(ASSETS) as AssetKey[]).forEach((k) => {
    if (ASSETS[k].real && !ASSETS[k].deferred)
      useGLTF.preload(assetUrl(k, tier), false, true);
  });
  // the samurai's clips and sword bones (components/three/samurai-katana.tsx)
  if (ASSETS.samurai.real) useGLTF.preload(SAMURAI_MOTION_URL, false, false);
}
