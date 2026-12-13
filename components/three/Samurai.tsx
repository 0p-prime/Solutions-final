"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WORLD } from "@/lib/intro/assets";
import { frame } from "@/lib/intro/frame";
import { smoothSeg } from "@/lib/intro/timeline";
import { Asset } from "./Asset";

/** Faceless samurai silhouette at the centre of the crossing, back-lit by the moon. */
export function Samurai() {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    // visible once the camera arrives at street level; breathes a little, sways in the wind
    g.visible = frame.p > 0.25;
    g.rotation.z = Math.sin(frame.time * 0.9) * 0.006 * (0.5 + frame.wind);
    const s = 1 + Math.sin(frame.time * 1.4) * 0.004;
    g.scale.set(s, 1, s);
    void smoothSeg;
  });
  return (
    <group ref={group} position={WORLD.samurai.position}>
      <Asset asset="samurai" />
      {/* moon-colour rim from behind the figure */}
      <pointLight
        position={[0, 1.3, -3.2]}
        color="#ff5a2a"
        intensity={7}
        distance={14}
        decay={2}
      />
      <pointLight
        position={[-2.6, 2.2, -1.5]}
        color="#c8102e"
        intensity={3}
        distance={10}
        decay={2}
      />
    </group>
  );
}
