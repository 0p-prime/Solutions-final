/* eslint-disable react-hooks/immutability -- R3F: three.js objects and uniforms are mutated per frame in useFrame, by design */
"use client";

import { Suspense, useCallback, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { ASSETS, OUTER_ATLAS } from "@/lib/intro/assets";
import { setEnvStrength } from "@/lib/intro/env";
import { worldUniforms } from "@/lib/intro/world";
import { Asset } from "./Asset";

interface Glow {
  mat: THREE.MeshStandardMaterial;
  base: number;
  seed: number;
  /** Signs and screens flicker; windows and lamps only switch on. */
  flicker: boolean;
  /** Switch-on order 0..1 against uNeon: street lights first, windows, then signs. */
  order: number;
}

/** Emissive materials of the city chunk (asset contract) and how they come on. */
const GLOWS: { re: RegExp; flicker: boolean; order: [number, number] }[] = [
  { re: /^(Lamp|SignalRed|SignalGreen|Beacon)$/, flicker: false, order: [0, 0.15] },
  { re: /^(Facade|OuterFacade)$/, flicker: false, order: [0.1, 0.55] },
  { re: /^(Sign|Screen)$/, flicker: true, order: [0.35, 0.7] },
];

/** City materials keep only a little of the studio env map (it is tuned for steel and lacquer). */
const CITY_ENV = 0.3;

function collect(root: THREE.Object3D, into: Glow[]): void {
  const seen = new Set<THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    // one mesh per node spans the whole chunk, so culling would never skip anything
    mesh.frustumCulled = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (seen.has(m)) continue;
      seen.add(m);
      const std = m as THREE.MeshStandardMaterial;
      setEnvStrength(m, CITY_ENV);
      if (m.name === "Asphalt") {
        // The baked puddle mask swings roughness 0.05 <-> 0.5 with hard edges on an 8 m
        // tile, which reads as dark blotches. One even wet sheen looks like rain-soaked
        // asphalt and still mirrors the signs and lamps.
        std.roughnessMap = null;
        std.roughness = 0.3;
        std.needsUpdate = true;
      }
      const g = GLOWS.find((x) => x.re.test(m.name));
      if (!g) continue;
      const seed = Math.random();
      into.push({
        mat: std,
        base: std.emissiveIntensity,
        seed,
        flicker: g.flicker,
        order: g.order[0] + (g.order[1] - g.order[0]) * seed,
      });
    }
  });
}

/** Outer skyline: untextured in the GLB, the shared atlas is assigned to OuterFacade here. */
function CityFar({ register }: { register: (root: THREE.Object3D) => void }) {
  const [base, emissive] = useTexture([OUTER_ATLAS.base, OUTER_ATLAS.emissive]);
  const onReady = useCallback(
    (root: THREE.Object3D) => {
      for (const t of [base, emissive]) {
        t.flipY = false; // glTF UV convention
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        t.needsUpdate = true;
      }
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const m = mesh.material as THREE.MeshStandardMaterial;
        if (m.name === "OuterFacade") {
          m.map = base;
          m.emissiveMap = emissive;
          m.emissive.set("#ffffff");
          m.emissiveIntensity = OUTER_ATLAS.emissiveIntensity;
          m.needsUpdate = true;
        }
      });
      register(root);
    },
    [base, emissive, register],
  );
  return <Asset asset="cityFar" onReady={onReady} />;
}

/**
 * The real Shibuya web chunk: the crossing and tower cluster in full detail (crossing.glb), then
 * the outer skyline in view (crossing_far.glb, streamed). Window, sign, screen and street-light
 * emissives switch on with uNeon; signs flicker.
 */
export function City() {
  const glows = useRef<Glow[]>([]);

  const onReady = useCallback((root: THREE.Object3D) => {
    if (!ASSETS.city.real) return;
    collect(root, glows.current);
  }, []);
  const registerFar = useCallback((root: THREE.Object3D) => collect(root, glows.current), []);

  useFrame(() => {
    const on = worldUniforms.uNeon.value as number;
    const t = worldUniforms.uTime.value as number;
    const dim = 1 - 0.5 * (worldUniforms.uDim.value as number);
    for (const g of glows.current) {
      let k = THREE.MathUtils.smoothstep(on, g.order, g.order + 0.2);
      if (g.flicker) k *= Math.sin(t * 13 + g.seed * 50) > 0.94 ? 0.35 : 1;
      g.mat.emissiveIntensity = g.base * k * dim;
    }
  });

  return (
    <>
      <Asset asset="city" onReady={onReady} />
      {ASSETS.cityFar.real && (
        <Suspense fallback={null}>
          <CityFar register={registerFar} />
        </Suspense>
      )}
    </>
  );
}
