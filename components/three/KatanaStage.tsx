"use client";

import { Suspense } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { frame } from "@/lib/intro/frame";
import { introStore } from "@/lib/intro/store";
import { canvasDpr } from "@/lib/three-dpr";
import { AssetTierContext } from "./Asset";
import { Katana } from "./Katana";

/**
 * The lite tier's chapters (phones, low-power devices): the same hero katana and the same
 * poses as the full scene, without the city. One model with its own studio light, so a
 * budget phone can carry it. The intro on this tier stays the 2D night scene.
 */
function StageDriver() {
  const size = useThree((s) => s.size);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    frame.p = 1;
    frame.x = THREE.MathUtils.damp(frame.x, introStore.chapterX, 6, dt);
    frame.aspect = size.width / Math.max(size.height, 1);
    frame.time += dt;
  });
  return null;
}

export default function KatanaStage({ paused }: { paused: boolean }) {
  return (
    <Canvas
      frameloop={paused ? "never" : "always"}
      dpr={canvasDpr(1.5, 1.2e6)}
      camera={{ fov: 42, near: 0.1, far: 20, position: [0, 0, 0] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ position: "absolute", inset: 0 }}
    >
      <StageDriver />
      <hemisphereLight args={["#4a6a8a", "#3a0d10", 0.5]} />
      <AssetTierContext value="medium">
        <Suspense fallback={null}>
          <Katana />
        </Suspense>
      </AssetTierContext>
    </Canvas>
  );
}
