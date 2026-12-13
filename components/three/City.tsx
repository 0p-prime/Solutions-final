/* eslint-disable react-hooks/immutability -- R3F: three.js objects and uniforms are mutated per frame in useFrame, by design */
"use client";

import { useCallback, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ASSETS } from "@/lib/intro/assets";
import { worldUniforms } from "@/lib/intro/world";
import { Asset } from "./Asset";

interface Glow {
  mat: THREE.MeshStandardMaterial;
  base: number;
  seed: number;
  neon: boolean;
}

/**
 * The empty Tokyo skyline. The placeholder animates itself through shared uniforms; a real
 * city.glb gets its Windows / Neon* emissive driven here (flicker on, then steady).
 */
export function City() {
  const glows = useRef<Glow[]>([]);

  const onReady = useCallback((root: THREE.Object3D) => {
    if (!ASSETS.city.real) return;
    const seen = new Set<THREE.Material>();
    const list: Glow[] = [];
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (seen.has(m)) continue;
        seen.add(m);
        const std = m as THREE.MeshStandardMaterial;
        if (/^Windows|^Neon/.test(m.name)) {
          list.push({
            mat: std,
            base: Math.max(std.emissiveIntensity, 1),
            seed: Math.random(),
            neon: /^Neon/.test(m.name),
          });
        }
      }
      mesh.frustumCulled = false;
    });
    glows.current = list;
  }, []);

  useFrame(() => {
    const on = worldUniforms.uNeon.value as number;
    const t = worldUniforms.uTime.value as number;
    const dim = 1 - 0.6 * (worldUniforms.uDim.value as number);
    for (const g of glows.current) {
      const order = g.seed * 0.7;
      let k = THREE.MathUtils.smoothstep(on, order, order + 0.25);
      if (g.neon) k *= 1 - 0.7 * (Math.sin(t * 13 + g.seed * 50) > 0.92 ? 1 : 0);
      g.mat.emissiveIntensity = Math.min(g.base, 1) * (g.neon ? 1.8 : 0.85) * k * dim;
    }
  });

  return <Asset asset="city" onReady={onReady} />;
}
