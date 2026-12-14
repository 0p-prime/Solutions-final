/* eslint-disable react-hooks/immutability -- R3F: three.js objects are mutated per frame in useFrame, by design */
"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Canvas,
  useFrame,
  useLoader,
  useThree,
  type ThreeEvent,
} from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { canvasDpr } from "@/lib/three-dpr";
import { whenScrollQuiet } from "@/lib/scroll-quiet";

/** Scroll progress of the gallery stage (0..1), written by the DOM section, read per frame;
 *  `shown` is the damped, speed-capped progress the camera is actually at. */
export const galleryStage = { p: 0, shown: 0 };
/** The damped progress the scene actually shows (written by Rig, read by the frames). */
const shown = { p: 0 };

export interface StageFrame {
  src: string;
  width: number;
  height: number;
  /** Index into the stage's lightbox list. */
  index: number;
}

const MODEL = "/models/camera.glb";

/* ---------------------------------------------------------------- layout */

/** The SLR model is authored at real size (~0.14 m wide); this makes it ~1.1 units. */
const S = 7;
const LENS_Y = -0.003 * S;
const LENS_FRONT = 0.065 * S;
const IRIS = (0.065 - 0.0176) * S;

const RING_R = 3.4;
const RING_Y = 0.0;
/** Fewest frames on the ring (the ring repeats frames to reach it). */
const RING_MIN = 18;
const RING_H = 0.66;
const NEAR_H = 0.86;

/** Seeded jitter (no Math.random: stable between renders and reloads). */
function jitter(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

interface Shot {
  at: number;
  cam: [number, number, number];
  look: [number, number, number];
  fov: number;
  /** Yaw of the SLR (radians; 0 = lens toward the viewer). */
  yaw: number;
  /** Rotation of the ring of frames. */
  ring: number;
}

/**
 * Beats after reference video 1: rest (three near frames, the far row dim behind the
 * camera), pull up so the far row becomes the ring around the SLR, orbit while the SLR
 * turns, then line up on the lens axis and dolly through the glass into the iris.
 */
const SHOTS: Shot[] = [
  { at: 0, cam: [0, 0.3, 3.0], look: [0, 0.1, 0], fov: 36, yaw: -0.5, ring: 0 },
  { at: 0.27, cam: [0, 0.46, 2.5], look: [0, 0.1, 0], fov: 38, yaw: -0.62, ring: -0.3 },
  // the ring turns a full circle while the SLR rolls, so every photo passes the camera
  { at: 0.5, cam: [0.7, 0.5, 1.9], look: [0, 0.1, 0], fov: 38, yaw: -1.35, ring: -2.6 },
  {
    at: 0.7,
    cam: [-0.5, 0.38, 1.85],
    look: [0, 0.1, 0],
    fov: 37,
    yaw: -0.55,
    ring: -4.9,
  },
  {
    at: 0.86,
    cam: [0, LENS_Y + 0.03, LENS_FRONT + 0.8],
    look: [0, LENS_Y, 0],
    fov: 34,
    yaw: 0,
    ring: -6.0,
  },
  {
    at: 1,
    cam: [0, LENS_Y, IRIS + 0.05],
    look: [0, LENS_Y, -2],
    fov: 30,
    yaw: 0,
    ring: -6.4,
  },
];

/** Most stage progress the camera covers per second (the whole stage takes >= ~3.5 s). */
const MAX_RATE = 0.28;

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

function shotAt(p: number, cam: THREE.Vector3, look: THREE.Vector3) {
  let i = 0;
  while (i < SHOTS.length - 2 && p > SHOTS[i + 1].at) i++;
  const a = SHOTS[i];
  const b = SHOTS[i + 1];
  const t = smooth(clamp01((p - a.at) / (b.at - a.at)));
  cam.copy(_a.fromArray(a.cam)).lerp(_b.fromArray(b.cam), t);
  look.copy(_a.fromArray(a.look)).lerp(_b.fromArray(b.look), t);
  return {
    fov: a.fov + (b.fov - a.fov) * t,
    yaw: a.yaw + (b.yaw - a.yaw) * t,
    ring: a.ring + (b.ring - a.ring) * t,
  };
}

/* ---------------------------------------------------------------- scene parts */

/** Neutral studio reflections so the satin metal, chrome and glass read as materials. */
function Studio() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const rt = pmrem.fromScene(room, 0.04);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.75;
    return () => {
      scene.environment = null;
      rt.dispose();
      pmrem.dispose();
      room.dispose();
    };
  }, [gl, scene]);
  return null;
}

function SLR({ yaw }: { yaw: React.RefObject<number> }) {
  const { scene } = useGLTF(MODEL, false, true);
  const root = useMemo(() => {
    const r = scene.clone(true);
    r.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats as THREE.MeshStandardMaterial[]) {
        if (mat.name === "LensGlass" || mat.name === "LensCoating") {
          mat.depthWrite = false;
          mat.envMapIntensity = 1.6;
        }
        if (mat.name === "CamLeather") mat.normalScale?.set(0.8, 0.8);
      }
      if (o.name === "LensGlass") o.renderOrder = 2;
    });
    return r;
  }, [scene]);
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    if (group.current) group.current.rotation.y = yaw.current ?? 0;
  });
  return (
    <group ref={group} scale={S}>
      <primitive object={root} />
    </group>
  );
}

/** A rounded rectangle with 0..1 UVs, shared by every frame of the same aspect. */
function roundedRect(w: number, h: number, r: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ShapeGeometry(s, 4);
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - x) / w;
    uv[i * 2 + 1] = (pos.getY(i) - y) / h;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

interface Placed {
  frame: StageFrame;
  /** Index of the frame's texture (frames repeat around the ring). */
  tex: number;
  pos: [number, number, number];
  rot: [number, number, number];
  h: number;
  /** In the rotating ring (true) or one of the near frames (false). */
  ring: boolean;
}

function layout(frames: StageFrame[]): Placed[] {
  const near = frames.length >= 8 ? frames.slice(0, 3) : [];
  const ring = frames.slice(near.length);
  const out: Placed[] = [];
  // the three near frames at rest: centre one low in front of the camera, sides angled in
  const nearSpots: [number, number, number, number][] = [
    [0, -0.19, 1.42, 0],
    [-1.42, -0.15, 1.3, 0.45],
    [1.44, -0.17, 1.26, -0.42],
  ];
  near.forEach((frame, i) => {
    const [x, y, z, ry] = nearSpots[i];
    out.push({
      frame,
      tex: i,
      pos: [x, y, z],
      rot: [-0.06 + jitter(i, 1) * 0.02, ry + jitter(i, 2) * 0.04, jitter(i, 3) * 0.03],
      h: NEAR_H * (i === 0 ? 1 : 0.94),
      ring: false,
    });
  });
  // enough frames that about six share the far arc, as in the reference; repeat if needed
  const n = Math.max(ring.length, RING_MIN);
  for (let i = 0; i < n; i++) {
    const k = i % ring.length;
    const frame = ring[k];
    // start the ring so a frame sits right behind the SLR at rest
    const th = Math.PI + (i / n) * Math.PI * 2;
    const r = RING_R * (1 + jitter(i, 4) * 0.05);
    out.push({
      frame,
      tex: near.length + k,
      pos: [Math.sin(th) * r, RING_Y + jitter(i, 5) * 0.12, Math.cos(th) * r],
      // face the ring centre, each tilted a little differently
      rot: [jitter(i, 6) * 0.05, th + Math.PI + jitter(i, 7) * 0.1, jitter(i, 8) * 0.06],
      h: RING_H * (1 + jitter(i, 9) * 0.06),
      ring: true,
    });
  }
  return out;
}

function Frames({
  frames,
  ringRot,
  onOpen,
}: {
  frames: StageFrame[];
  ringRot: React.RefObject<number>;
  onOpen: (index: number) => void;
}) {
  const urls = useMemo(() => frames.map((f) => f.src), [frames]);
  // decoded and downscaled off the main thread; the ring never shows a frame bigger than this
  const bitmaps = useLoader(THREE.ImageBitmapLoader, urls, (loader) => {
    (loader as THREE.ImageBitmapLoader).setOptions({
      imageOrientation: "flipY",
      premultiplyAlpha: "none",
      resizeWidth: 1024,
      resizeQuality: "high",
    });
  }) as unknown as ImageBitmap[];
  const gl = useThree((s) => s.gl);

  const textures = useMemo(
    () =>
      bitmaps.map((b) => {
        const t = new THREE.Texture(b);
        t.flipY = false;
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.needsUpdate = true;
        return t;
      }),
    [bitmaps, gl],
  );
  useEffect(() => () => textures.forEach((t) => t.dispose()), [textures]);

  const placed = useMemo(() => layout(frames), [frames]);
  const geoms = useMemo(() => {
    const cache = new Map<string, THREE.ShapeGeometry>();
    return placed.map((p) => {
      const w = (p.h * p.frame.width) / p.frame.height;
      const key = `${w.toFixed(3)}x${p.h.toFixed(3)}`;
      let g = cache.get(key);
      if (!g) {
        g = roundedRect(w, p.h, 0.025);
        cache.set(key, g);
      }
      return g;
    });
  }, [placed]);
  useEffect(() => () => new Set(geoms).forEach((g) => g.dispose()), [geoms]);

  const ringGroup = useRef<THREE.Group>(null);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const hovered = useRef<number>(-1);
  const lift = useRef<number[]>(placed.map(() => 0));

  useFrame((_, dt) => {
    if (ringGroup.current) ringGroup.current.rotation.y = ringRot.current ?? 0;
    // the near frames sink out of the bottom as the view rises (and clear the dolly path)
    const sink = smooth(clamp01(shown.p / 0.3));
    meshes.current.forEach((m, i) => {
      if (!m) return;
      const pl = placed[i];
      if (!pl.ring) {
        m.position.y = pl.pos[1] - sink * 1.5;
        m.visible = sink < 0.999;
      } else {
        // the far row waits dim behind the near frames, then lights up as the ring
        (m.material as THREE.MeshBasicMaterial).color.setScalar(0.42 + 0.58 * sink);
      }
      const target = hovered.current === i ? 1 : 0;
      lift.current[i] = THREE.MathUtils.damp(lift.current[i], target, 10, dt);
      const s = 1 + lift.current[i] * 0.05;
      m.scale.setScalar(s);
    });
  });

  const handlers = (i: number) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      hovered.current = i;
      document.body.style.cursor = "pointer";
    },
    onPointerOut: () => {
      if (hovered.current === i) hovered.current = -1;
      document.body.style.cursor = "";
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onOpen(placed[i].frame.index);
    },
  });
  useEffect(() => () => void (document.body.style.cursor = ""), []);

  const render = (ring: boolean) =>
    placed.map((p, i) =>
      p.ring !== ring ? null : (
        <mesh
          key={p.frame.src + i}
          ref={(m) => {
            meshes.current[i] = m;
          }}
          position={p.pos}
          rotation={p.rot}
          geometry={geoms[i]}
          {...handlers(i)}
        >
          <meshBasicMaterial map={textures[p.tex]} toneMapped={false} />
        </mesh>
      ),
    );

  return (
    <>
      {render(false)}
      <group ref={ringGroup}>{render(true)}</group>
    </>
  );
}

function Rig({
  yaw,
  ringRot,
}: {
  yaw: React.RefObject<number>;
  ringRot: React.RefObject<number>;
}) {
  const cam = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const pos = useRef(new THREE.Vector3(...SHOTS[0].cam));
  const tgt = useRef(new THREE.Vector3(...SHOTS[0].look));
  const p = useRef(galleryStage.p);
  const par = useRef({ x: 0, y: 0 });

  useFrame(({ camera, size, pointer, clock }, dt) => {
    const d = Math.min(dt, 0.05);
    // damped progress: scroll scrubs, the camera glides (weighty, no overshoot)
    // and never faster than MAX_RATE: a fast flick still plays the roll and the dive into
    // the lens instead of jumping past them
    const next = THREE.MathUtils.damp(p.current, galleryStage.p, 3.5, d);
    const step = MAX_RATE * d;
    p.current += Math.min(step, Math.max(-step, next - p.current));
    shown.p = p.current;
    galleryStage.shown = p.current;
    const s = shotAt(p.current, cam, look);
    pos.current.lerp(cam, 1 - Math.exp(-7 * d));
    tgt.current.lerp(look, 1 - Math.exp(-7 * d));

    // a faint pointer drift at rest, gone by the dolly
    const calm = 1 - clamp01((p.current - 0.7) / 0.15);
    par.current.x = THREE.MathUtils.damp(par.current.x, pointer.x * 0.07 * calm, 3, d);
    par.current.y = THREE.MathUtils.damp(par.current.y, pointer.y * 0.04 * calm, 3, d);
    camera.position.copy(pos.current);
    camera.position.x += par.current.x;
    camera.position.y += par.current.y;
    camera.lookAt(tgt.current);

    // keep the SLR in frame on portrait screens: widen to a minimum horizontal angle
    const persp = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const minH = THREE.MathUtils.degToRad(aspect < 1 ? 44 : 56);
    const vMin = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(minH / 2) / aspect));
    const fov = Math.max(
      s.fov,
      Math.min(vMin, 92) * (1 - clamp01((p.current - 0.8) / 0.2) * 0.6),
    );
    if (Math.abs(persp.fov - fov) > 1e-3) {
      persp.fov = fov;
      persp.updateProjectionMatrix();
    }

    // the SLR turns with scroll, plus a slow breathing sway that settles for the dolly
    yaw.current = s.yaw + Math.sin(clock.elapsedTime * 0.35) * 0.09 * calm;
    ringRot.current = s.ring + Math.sin(clock.elapsedTime * 0.12) * 0.02 * calm;
  });
  return null;
}

/**
 * Uploads every frame texture (one per animation frame), compiles the programs off the
 * main thread (KHR_parallel_shader_compile), renders one real frame, then reports ready
 * so the poster still can fade out. Each step waits for a still moment unless the stage
 * is on screen (`urgent`), as in ShowcaseCanvas: no upload or link lands mid-scroll.
 */
function Warmup({ urgent, onReady }: { urgent: boolean; onReady: () => void }) {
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
    const quiet = () =>
      whenScrollQuiet(
        300,
        () => dead,
        () => urgentRef.current,
      );
    (async () => {
      await new Promise((r) => requestAnimationFrame(r));
      const textures = new Set<THREE.Texture>();
      scene.traverse((o) => {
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
      if (dead) return;
      advance(performance.now());
      requestAnimationFrame(() => !dead && onReady());
    })();
    return () => {
      dead = true;
    };
  }, [gl, scene, camera, advance, onReady]);
  return null;
}

export interface GalleryCanvasProps {
  frames: StageFrame[];
  /** Rendering paused (off-screen or tab hidden). */
  paused: boolean;
  /** The stage is on screen or about to be: warm up without waiting for a still moment. */
  near: boolean;
  onReady: () => void;
  onOpen: (index: number) => void;
  onFail: () => void;
}

/** The SLR in a ring of frames, scroll-driven (High and Medium tiers). */
export default function GalleryCanvas({
  frames,
  paused,
  near,
  onReady,
  onOpen,
  onFail,
}: GalleryCanvasProps) {
  const [dpr] = useState(() => canvasDpr(1.5));
  const [warm, setWarm] = useState(false);
  const yaw = useRef(SHOTS[0].yaw);
  const ringRot = useRef(0);
  const ready = useMemo(
    () => () => {
      setWarm(true);
      onReady();
    },
    [onReady],
  );
  return (
    <Canvas
      frameloop={paused || !warm ? "never" : "always"}
      dpr={dpr}
      camera={{ fov: SHOTS[0].fov, near: 0.01, far: 30, position: SHOTS[0].cam }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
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
      {/* depth falloff: far frames sink into the black */}
      <fog attach="fog" args={["#000000", 3.6, 12]} />
      <Suspense fallback={null}>
        <Studio />
        {/* key: warm, high front-right; rim: blood red from behind-left; fill: cool, low */}
        <directionalLight position={[2.2, 3.2, 3]} intensity={2.6} color="#fff1e2" />
        <directionalLight position={[-2.6, 1.6, -2.4]} intensity={3.2} color="#ff2a3a" />
        <directionalLight position={[-2.5, -0.4, 2.2]} intensity={0.6} color="#9fb6d8" />
        <SLR yaw={yaw} />
        <Frames frames={frames} ringRot={ringRot} onOpen={onOpen} />
        <Rig yaw={yaw} ringRot={ringRot} />
        <Warmup urgent={near} onReady={ready} />
      </Suspense>
    </Canvas>
  );
}

useGLTF.preload(MODEL, false, true);
