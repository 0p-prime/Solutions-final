/* eslint-disable react-hooks/immutability -- R3F: three.js objects are mutated per frame in useFrame, by design */
"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { canvasDpr } from "@/lib/three-dpr";
import { whenScrollQuiet } from "@/lib/scroll-quiet";
import { AssetTierContext, Asset } from "./Asset";
import {
  mountKatana,
  SamuraiKatana,
  useSamuraiMotion,
  type KatanaMounts,
} from "./samurai-katana";

/** Scroll progress of the showcase (0..1), written by the DOM section, read per frame. */
export const showcase = { p: 0 };

interface Shot {
  at: number;
  cam: [number, number, number];
  look: [number, number, number];
  fov: number;
}

/**
 * Camera beats around the samurai (feet at the origin, facing +Z, ~1.85 m tall):
 * full figure, helmet and crest, his right side for the draw and the cut, then step back
 * while he resheathes.
 */
const SHOTS: Shot[] = [
  { at: 0, cam: [2.5, 1.3, 4.9], look: [0, 0.98, 0], fov: 30 },
  { at: 0.36, cam: [1.45, 1.62, 2.9], look: [0, 1.34, 0], fov: 28 },
  { at: 0.7, cam: [-1.15, 1.32, 2.7], look: [0.08, 1.08, 0.1], fov: 29 },
  { at: 1, cam: [-2.3, 1.3, 4.7], look: [0, 1.0, 0], fov: 30 },
];

const smooth = (t: number) => t * t * (3 - 2 * t);
const v3 = (a: [number, number, number]) => new THREE.Vector3(...a);

function shotAt(p: number, cam: THREE.Vector3, look: THREE.Vector3): number {
  let i = 0;
  while (i < SHOTS.length - 2 && p > SHOTS[i + 1].at) i++;
  const a = SHOTS[i];
  const b = SHOTS[i + 1];
  const t = smooth(Math.min(1, Math.max(0, (p - a.at) / (b.at - a.at))));
  cam.copy(v3(a.cam)).lerp(v3(b.cam), t);
  look.copy(v3(a.look)).lerp(v3(b.look), t);
  return a.fov + (b.fov - a.fov) * t;
}

/** Neutral studio reflections so the lacquer, gold and silk read as materials. */
function Studio() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const rt = pmrem.fromScene(room, 0.04);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.95;
    return () => {
      scene.environment = null;
      rt.dispose();
      pmrem.dispose();
      room.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** Soft contact shadow: a radial gradient on the floor, cheaper than a shadow pass. */
function Floor() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(128, 128, 8, 128, 128, 128);
    r.addColorStop(0, "rgba(0,0,0,0.85)");
    r.addColorStop(0.45, "rgba(0,0,0,0.45)");
    r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, 0]}>
      <planeGeometry args={[2.6, 2.6]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

interface Rig {
  mixer: THREE.AnimationMixer;
  idle?: THREE.AnimationAction;
  draw?: THREE.AnimationAction;
  sheathe?: THREE.AnimationAction;
}

function scrubbed(mixer: THREE.AnimationMixer, clip?: THREE.AnimationClip) {
  if (!clip) return undefined;
  const a = mixer.clipAction(clip);
  a.setLoop(THREE.LoopOnce, 1);
  a.clampWhenFinished = true;
  a.play();
  a.paused = true;
  a.setEffectiveWeight(0);
  return a;
}

function Figure() {
  const group = useRef<THREE.Group>(null);
  const rig = useRef<Rig | null>(null);
  const [mounts, setMounts] = useState<KatanaMounts | null>(null);
  const motion = useSamuraiMotion();
  const cam = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const pos = useRef(new THREE.Vector3(...SHOTS[0].cam));
  const tgt = useRef(new THREE.Vector3(...SHOTS[0].look));
  const p = useRef(0);

  const onReady = useCallback(
    (root: THREE.Object3D) => {
      // clips and the sword / scabbard bones come from the motion GLB (samurai-katana.tsx)
      const katana = mountKatana(root, motion.scene);
      const mixer = new THREE.AnimationMixer(root);
      const clip = (n: string) => motion.animations.find((c) => c.name === n);
      const idleClip = clip("Standoff") ?? clip("Idle_Wind");
      const idle = idleClip ? mixer.clipAction(idleClip).play() : undefined;
      // the hero close-ups want the full-detail mesh only
      ["Samurai_LOD1", "Samurai_LOD2"].forEach((n) => {
        const o = root.getObjectByName(n);
        if (o) o.visible = false;
      });
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.frustumCulled = false;
      });
      rig.current = {
        mixer,
        idle,
        draw: scrubbed(mixer, clip("Draw")),
        sheathe: scrubbed(mixer, clip("Sheathe")),
      };
      setMounts(katana);
    },
    [motion],
  );

  useFrame(({ camera, size }, dt) => {
    // damped progress: scroll scrubs, the camera glides
    p.current = THREE.MathUtils.damp(p.current, showcase.p, 4, dt);
    const fov = shotAt(p.current, cam, look);
    pos.current.lerp(cam, 1 - Math.exp(-6 * dt));
    tgt.current.lerp(look, 1 - Math.exp(-6 * dt));
    camera.position.copy(pos.current);
    camera.lookAt(tgt.current);
    // wide screens: the figure stands in the right half, the copy takes the left
    const persp = camera as THREE.PerspectiveCamera;
    const shift = size.width / size.height > 1.1 ? -0.2 * size.width : 0;
    persp.fov = fov;
    persp.setViewOffset(size.width, size.height, shift, 0, size.width, size.height);
    // a slow turn of the figure on top of the camera moves
    if (group.current) group.current.rotation.y = -0.35 + p.current * 0.5;

    const r = rig.current;
    if (r) {
      // hand to the hilt, draw and cut, then chiburi and noto; Sheathe starts on Draw's last
      // frame and ends on its first, so the switch between them is seamless
      const q = p.current;
      const range = (a: number, b: number) => Math.min(1, Math.max(0, (q - a) / (b - a)));
      const w = smooth(range(0.5, 0.56));
      const sheathing = q >= 0.79;
      // the weights must sum to one: three.js averages clips by weight, so a full-weight
      // idle under the draw put the arm halfway between them and the hand off the hilt
      r.idle?.setEffectiveWeight(1 - w);
      if (r.draw) {
        r.draw.setEffectiveWeight(sheathing ? 0 : w);
        r.draw.time = range(0.55, 0.74) * r.draw.getClip().duration;
      }
      if (r.sheathe) {
        r.sheathe.setEffectiveWeight(sheathing ? w : 0);
        r.sheathe.time = range(0.79, 0.97) * r.sheathe.getClip().duration;
      }
      r.mixer.update(Math.min(dt, 0.05) * 0.6);
    }
  });

  return (
    <group ref={group}>
      <Asset asset="samurai" onReady={onReady} />
      {mounts && <SamuraiKatana mounts={mounts} />}
    </group>
  );
}

export interface ShowcaseCanvasProps {
  /** Rendering paused (off-screen or tab hidden). */
  paused: boolean;
  /** The section is within a couple of screens: finish warming up without waiting. */
  near: boolean;
  onFail: () => void;
}

/**
 * The canvas mounts about a screen before the section and stays paused until it is on
 * screen. Without this, its first frame (texture uploads plus shader links, ~0.5 s on an
 * iGPU) landed mid-scroll. Here, once the assets are in: one texture upload per frame,
 * shaders compiled off the main thread (KHR_parallel_shader_compile; no post-processing, so
 * these are the programs the screen uses), then one real frame. Each step waits until the
 * page has not scrolled for a moment, so the work never lands mid-scroll.
 */
function Warmup({ urgent }: { urgent: boolean }) {
  const urgentRef = useRef(urgent);
  useEffect(() => {
    urgentRef.current = urgent;
  }, [urgent]);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    let dead = false;
    const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
    // once the section is near, stop waiting for quiet: one step per frame beats one big
    // stall on the first visible frame
    const quiet = () =>
      whenScrollQuiet(
        450,
        () => dead,
        () => urgentRef.current,
      );
    (async () => {
      await nextFrame(); // let Figure's effects (LOD hiding, katana attach) run first
      const textures = new Set<THREE.Texture>();
      scene.traverseVisible((o) => {
        const m = (o as THREE.Mesh).material;
        for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
          for (const v of Object.values(mat))
            if (v instanceof THREE.Texture) textures.add(v);
        }
      });
      for (const t of textures) {
        await quiet();
        if (dead) return;
        gl.initTexture(t);
      }
      await quiet();
      if (dead) return;
      await gl.compileAsync(scene, camera);
      await quiet();
      if (!dead) advance(performance.now());
    })();
    return () => {
      dead = true;
    };
  }, [gl, scene, camera, advance]);
  return null;
}

/** Studio-lit samurai for the home showcase (High and Medium tiers). */
export default function ShowcaseCanvas({ paused, near, onFail }: ShowcaseCanvasProps) {
  const [dpr] = useState(() => canvasDpr(1.5));
  return (
    <Canvas
      frameloop={paused ? "never" : "always"}
      dpr={dpr}
      camera={{ fov: SHOTS[0].fov, near: 0.05, far: 40, position: SHOTS[0].cam }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.2,
      }}
      onCreated={({ gl }) => {
        gl.setClearColor("#000000");
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onFail();
        });
      }}
      style={{ position: "absolute", inset: 0 }}
    >
      <Suspense fallback={null}>
        <AssetTierContext value="high">
          <Studio />
          {/* key: warm, high front-left; rim: blood red from behind; fill: cool, low */}
          <directionalLight position={[2.5, 4, 3.5]} intensity={3.6} color="#fff3e6" />
          <directionalLight position={[-2.2, 2.6, -3]} intensity={2.2} color="#ff3b30" />
          <directionalLight position={[-3, 0.8, 2]} intensity={0.9} color="#a9c1de" />
          <Figure />
          <Floor />
          <Warmup urgent={near} />
        </AssetTierContext>
      </Suspense>
    </Canvas>
  );
}
