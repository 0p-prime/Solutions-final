/* eslint-disable react-hooks/immutability -- R3F: three.js objects and uniforms are mutated per frame in useFrame, by design */
"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { setEnvTexture } from "@/lib/intro/env";

/** Tiny studio-style environment (red, gold and cyan soft boxes) for steel and lacquer reflections. */
export function Env({ intensity = 0.8 }: { intensity?: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const env = new THREE.Scene();
    const room = new THREE.Mesh(
      new THREE.BoxGeometry(20, 20, 20),
      new THREE.MeshBasicMaterial({ color: "#07080b", side: THREE.BackSide }),
    );
    env.add(room);
    const panel = (
      color: string,
      k: number,
      w: number,
      h: number,
      pos: [number, number, number],
    ) => {
      const c = new THREE.Color(color).multiplyScalar(k);
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }),
      );
      m.position.set(...pos);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    panel("#ff5a2a", 14, 8, 5, [8, 6, 4]);
    panel("#c9a45c", 8, 2, 12, [-9, 0, 2]);
    panel("#3ee6f0", 5, 12, 1.5, [0, 8, -8]);
    panel("#c8102e", 6, 10, 3, [0, -8, 6]);
    panel("#ffffff", 2.5, 4, 4, [0, 9, 4]);
    const pmrem = new THREE.PMREMGenerator(gl);
    const rt = pmrem.fromScene(env, 0.03);
    scene.environment = rt.texture;
    scene.environmentIntensity = intensity;
    setEnvTexture(rt.texture);
    return () => {
      scene.environment = null;
      setEnvTexture(null);
      rt.dispose();
      pmrem.dispose();
      env.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) (m.material as THREE.Material).dispose();
      });
    };
  }, [gl, scene, intensity]);
  return null;
}
