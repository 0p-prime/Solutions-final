/* eslint-disable react-hooks/immutability -- R3F: three.js objects and uniforms are mutated per frame in useFrame, by design */
"use client";

import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor, useProgress } from "@react-three/drei";
import * as THREE from "three";
import { setLoad } from "@/lib/intro/store";
import { canvasDpr } from "@/lib/three-dpr";
import { WORLD } from "@/lib/intro/assets";
import { frame } from "@/lib/intro/frame";
import { worldUniforms } from "@/lib/intro/world";
import { collectTextures, compileHidden, warmGate } from "@/lib/intro/warm";
import type { Tier } from "@/lib/quality";
import { Airship, type VisaPanelData } from "./Airship";
import { AssetTierContext, IntroWarmContext, preloadRealAssets } from "./Asset";
import { Card } from "./Card";
import { City } from "./City";
import { Driver } from "./Driver";
import { Env } from "./Env";
import { FogPlanes } from "./FogPlanes";
import { Katana } from "./Katana";
import { Leaves } from "./Leaves";
import { Moon } from "./Moon";
import { Post } from "./Post";
import { Samurai } from "./Samurai";
import { Sky } from "./Sky";
import { Slash } from "./Slash";

export interface IntroCanvasProps {
  tier: Extract<Tier, "high" | "medium">;
  visa: VisaPanelData;
  /** Rendering paused (off-screen or tab hidden). */
  paused: boolean;
  /** Called if the WebGL context is lost or the scene throws while rendering. */
  onFail: () => void;
  /** Called when sustained FPS is low; the page steps down a tier. Undefined while loading. */
  onDegrade?: () => void;
}

/**
 * Real asset load progress (drei useProgress), then a warm-up render behind the loader.
 *
 * Shaders compile and textures upload the first time an object is drawn. Models that only
 * come into view mid-scroll (samurai, card, katana) used to compile ~30 programs and upload
 * 4096² textures right then: 4 s freezes on Windows/ANGLE. So once everything has loaded,
 * one frame is drawn through the real pipeline (post included, so the program keys match)
 * with every object visible and unculled, then the flags are put back. Meshes that stream
 * in later (the far skyline) get the same one-frame warm-up when they arrive.
 */
function LoadReporter({
  content,
  offscreen,
}: {
  content: React.RefObject<THREE.Group | null>;
  offscreen: boolean;
}) {
  const { progress, active, total } = useProgress();
  const { scene, gl, camera } = useThree();
  const uploads = useRef<THREE.Texture[]>([]);
  const holdForPost = useRef(false);
  useEffect(() => {
    warmGate.open = false;
  }, []);
  // High draws through the post-processing composer (an offscreen buffer)
  warmGate.offscreen = offscreen;
  const finishWarm = () => {
    performance.mark("intro:warm");
    warming.current = false;
    if (content.current) content.current.visible = true;
    gl.domElement.style.opacity = "1";
    warmGate.open = true;
  };
  const frames = useRef(0);
  const ready = useRef(false);
  const warming = useRef(false);
  const meshes = useRef(0);
  useEffect(() => {
    const p = total === 0 ? 0.55 : Math.min(progress / 100, 0.95);
    setLoad({ progress: 0.4 + 0.5 * p });
  }, [progress, total]);
  useFrame(() => {
    frames.current++;
    // textures go up a couple per frame, never all in one long frame
    if (uploads.current.length) {
      for (let i = 0; i < 2 && uploads.current.length; i++)
        gl.initTexture(uploads.current.shift()!);
      if (!uploads.current.length) holdForPost.current = true;
      return;
    }
    // the content shows through post-processing: wait until its shaders are ready too
    if (holdForPost.current) {
      if (warmGate.postPending) return;
      holdForPost.current = false;
      finishWarm();
      return;
    }
    if (warming.current || active || frames.current < 3) return;
    // only look for new meshes now and then once running (scene traversal is not free)
    if (ready.current && frames.current % 30 !== 0) return;
    let n = 0;
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) n++;
    });
    if (n === meshes.current) {
      if (!ready.current) {
        ready.current = true;
        performance.mark("intro:ready");
        setLoad({ progress: 1, ready: true, sceneWarm: true });
      }
      return;
    }
    meshes.current = n;
    // Warm every shader program off the main thread (lib/intro/warm.ts), then upload the
    // textures a couple per frame; the content is shown once both are done.
    warming.current = true;
    const textures = collectTextures(scene);
    compileHidden(gl, scene, camera, scene).finally(() => {
      uploads.current = textures;
      if (!uploads.current.length) holdForPost.current = true;
    });
  });
  return null;
}

function Lights({ high }: { high: boolean }) {
  const moon = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    if (moon.current) moon.current.intensity = 0.8 + frame.hit * 1.0;
  });
  return (
    <>
      <hemisphereLight args={["#4a6a8a", "#3a0d10", high ? 0.28 : 0.4]} />
      <directionalLight
        ref={moon}
        position={WORLD.moon.position}
        color="#ff5a2a"
        intensity={0.8}
      />
      <directionalLight position={[40, 60, 300]} color="#7fa6c4" intensity={0.5} />
    </>
  );
}

function Scene({ tier, visa }: { tier: "high" | "medium"; visa: VisaPanelData }) {
  const { scene } = useThree();
  const high = tier === "high";
  const content = useRef<THREE.Group>(null);
  useEffect(() => {
    scene.fog = new THREE.FogExp2("#4a1a14", 0.001);
  }, [scene]);
  useFrame(() => {
    const f = scene.fog as THREE.FogExp2 | null;
    if (f) {
      f.density = worldUniforms.uFogDensity.value as number;
      f.color
        .copy(worldUniforms.uFogColor.value as THREE.Color)
        .multiplyScalar(worldUniforms.uReveal.value as number);
    }
  });
  return (
    <>
      <Driver />
      <Env intensity={0.6} />
      <Lights high={high} />
      {/* hidden until its shaders are compiled (LoadReporter, lib/intro/warm.ts) */}
      <group ref={content} visible={false}>
        <Sky />
        <Moon highIntensity={high} />
        <City />
        <FogPlanes layers={high ? 3 : 2} />
        <Samurai />
        <Airship visa={visa} />
        <Card />
        <Leaves count={high ? 3000 : 800} />
        <Katana />
        <Slash />
      </group>
      {high && <Post />}
      <LoadReporter content={content} offscreen={high} />
    </>
  );
}

/** Default export so next/dynamic can load the whole 3D chunk lazily. */
export default function IntroCanvas({
  tier,
  visa,
  paused,
  onFail,
  onDegrade,
}: IntroCanvasProps) {
  const high = tier === "high";
  // asset variants follow the tier the canvas started on (see AssetTierContext); the
  // preload runs in a layout effect (never during render), still before R3F renders the scene
  const [assetTier] = useState(tier);
  const [baseDpr] = useState(() => canvasDpr(high ? 1.5 : 1.25));
  // a sustained dip first lowers the drawn resolution (cheap, keeps the whole scene); only
  // a dip that survives that steps the tier down (HomeExperience never leaves 3D for it)
  const [dprScale, setDprScale] = useState(1);
  const dpr = Math.max(0.75, baseDpr * dprScale);
  useLayoutEffect(() => preloadRealAssets(assetTier), [assetTier]);
  return (
    <Canvas
      frameloop={paused ? "never" : "always"}
      dpr={dpr}
      camera={{ fov: 42, near: 0.1, far: 7000, position: [40, 160, 150] }}
      gl={{
        antialias: !high,
        powerPreference: "high-performance",
        alpha: false,
        stencil: false,
        toneMapping: high ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      onCreated={({ gl, scene, camera }) => {
        gl.setClearColor("#000000");
        // fades in when the scene is warm (LoadReporter); the intro opens on black anyway
        gl.domElement.style.opacity = "0";
        gl.domElement.style.transition = "opacity 0.7s ease";
        // dev only: lets the Playwright checks inspect the live scene
        if (process.env.NODE_ENV === "development")
          (window as unknown as { __r3f?: object }).__r3f = {
            gl,
            scene,
            camera,
            THREE,
            frame,
          };
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onFail();
        });
      }}
      style={{ position: "absolute", inset: 0 }}
    >
      <Suspense fallback={null}>
        <PerformanceMonitor
          bounds={() => [26, 60]}
          iterations={12}
          flipflops={2}
          // frame rates only count once the scene is warm and showing
          onDecline={() => warmGate.open && setDprScale((k) => Math.max(0.55, k * 0.8))}
          onIncline={() => warmGate.open && setDprScale((k) => Math.min(1, k * 1.1))}
          onFallback={() => warmGate.open && onDegrade?.()}
        />
        <AssetTierContext value={assetTier}>
          <IntroWarmContext value>
            <Scene tier={tier} visa={visa} />
          </IntroWarmContext>
        </AssetTierContext>
      </Suspense>
    </Canvas>
  );
}
