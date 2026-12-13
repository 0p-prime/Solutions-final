"use client";

import { useEffect, useLayoutEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import type { AnimationClip, Object3D } from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { ASSETS, type AssetKey } from "@/lib/intro/assets";
import { PLACEHOLDERS } from "./placeholders";

interface AssetProps {
  asset: AssetKey;
  /** Called once with the root (real GLB clone or placeholder) so the parent can look up
   *  nodes and materials by their contract names, plus the GLB's clips (none for placeholders). */
  onReady?: (root: Object3D, clips: AnimationClip[]) => void;
}

function Real({ asset, onReady }: AssetProps) {
  const gltf = useGLTF(ASSETS[asset].url, false, true);
  // SkeletonUtils keeps skinned meshes bound to their own cloned bones
  const root = useMemo(() => cloneSkinned(gltf.scene), [gltf.scene]);
  useLayoutEffect(() => onReady?.(root, gltf.animations), [root, onReady, gltf.animations]);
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
export function preloadRealAssets(): void {
  (Object.keys(ASSETS) as AssetKey[]).forEach((k) => {
    if (ASSETS[k].real && !ASSETS[k].deferred) useGLTF.preload(ASSETS[k].url, false, true);
  });
}
