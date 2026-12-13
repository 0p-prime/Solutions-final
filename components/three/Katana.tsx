"use client";

import { useCallback, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { setEnvStrength } from "@/lib/intro/env";
import { frame } from "@/lib/intro/frame";
import {
  CUT_ANGLE,
  blade,
  easeInOut,
  lerp,
  seg,
  smooth,
  smoothSeg,
} from "@/lib/intro/timeline";
import { Asset } from "./Asset";

/* Strike line in aspect-corrected NDC units along the cut direction. */
const TIP_START = -0.3;
const TIP_END = 2.6;
const BLADE_LEN = 0.7;
const CENTER_OFFSET = 0.2; // local y of the visual middle of the katana

interface Pose {
  /** centre as a fraction of the half width / half height at depth z */
  x: number;
  y: number;
  z: number;
  /** blade direction in degrees (0 = right, 90 = up) */
  a: number;
  roll: number;
  scale: number;
}

/** One pose per suit chapter: text alternates sides, the katana takes the opposite half. */
const CHAPTER_POSES: Pose[] = [
  { x: 0.42, y: -0.12, z: -1.1, a: 10, roll: 0, scale: 1 },
  { x: -0.44, y: 0.04, z: -1.2, a: 52, roll: 0.5, scale: 1 },
  { x: 0.46, y: 0.0, z: -0.78, a: 92, roll: 0.9, scale: 1 },
  { x: -0.46, y: -0.04, z: -1.05, a: -78, roll: 0.2, scale: 1 },
];

/** Reflection strength per katana material: the mirror blade needs the studio env map. */
const KATANA_ENV: Record<string, number> = {
  KatanaSteel: 1.6,
  KatanaEdge: 1.4,
  KatanaGold: 1.2,
  KatanaIron: 0.8,
  KatanaLacquer: 1.1,
};

/** Intro: the camera-space katana sits this far in front of the camera (smaller = bigger on screen). */
const INTRO_DEPTH = -2.7;

const gleamUniforms = { uGleam: { value: -1 }, uGleamAmt: { value: 0 } };

function addGleam(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGleam = gleamUniforms.uGleam;
    shader.uniforms.uGleamAmt = gleamUniforms.uGleamAmt;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vObj;\nuniform float uGleam;\nuniform float uGleamAmt;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float gd = vObj.y - uGleam * 0.72;
        float gl = exp(-gd * gd * 1400.0) * uGleamAmt * step(0.0, uGleam);
        float edgeBias = 0.55 + 0.45 * smoothstep(0.0, 0.026, vObj.x);
        totalEmissiveRadiance += vec3(1.0, 0.76, 0.34) * gl * 3.2 * edgeBias;`,
      );
    mat.customProgramCacheKey = () => "katana-gleam";
  };
  mat.needsUpdate = true;
}

function makeFlareTexture(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const c = cv.getContext("2d")!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,240,200,1)");
  g.addColorStop(0.15, "rgba(255,200,110,0.6)");
  g.addColorStop(1, "rgba(255,170,60,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  c.globalCompositeOperation = "lighter";
  const streak = c.createLinearGradient(0, 64, 128, 64);
  streak.addColorStop(0, "rgba(255,200,120,0)");
  streak.addColorStop(0.5, "rgba(255,235,190,0.9)");
  streak.addColorStop(1, "rgba(255,200,120,0)");
  c.fillStyle = streak;
  c.fillRect(0, 62, 128, 4);
  const v = c.createLinearGradient(64, 0, 64, 128);
  v.addColorStop(0, "rgba(255,200,120,0)");
  v.addColorStop(0.5, "rgba(255,235,190,0.7)");
  v.addColorStop(1, "rgba(255,200,120,0)");
  c.fillStyle = v;
  c.fillRect(62, 0, 4, 128);
  return new THREE.CanvasTexture(cv);
}

/**
 * The hero katana. It lives in camera space (a rig that copies the camera each frame), so it
 * stays on screen through the intro and all four suit chapters, changing pose per chapter.
 * Intro: slides in sheathed, the `Draw` clip (scrubbed by scroll) pulls the blade, the sheath
 * drops away, gold gleam runs the blade, one strike. Group origin = tsuba of the drawn sword.
 */
export function Katana() {
  const rig = useRef<THREE.Group>(null);
  const sword = useRef<THREE.Group>(null);
  const sheath = useRef<THREE.Object3D | null>(null);
  const sheathRest = useMemo(() => new THREE.Vector3(), []);
  const bladeNode = useRef<THREE.Object3D | null>(null);
  const draw = useRef<{
    mixer: THREE.AnimationMixer;
    action: THREE.AnimationAction;
  } | null>(null);
  const flare = useRef<THREE.Sprite>(null);
  const flareTex = useMemo(() => makeFlareTexture(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  const onReady = useCallback(
    (root: THREE.Object3D, clips: THREE.AnimationClip[]) => {
      sheath.current = root.getObjectByName("Sheath") ?? null;
      if (sheath.current) sheathRest.copy(sheath.current.position);
      bladeNode.current = root.getObjectByName("Blade") ?? null;
      const clip = clips.find((c) => c.name === "Draw");
      if (clip) {
        const mixer = new THREE.AnimationMixer(root);
        const action = mixer.clipAction(clip);
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
        action.play();
        action.paused = true;
        draw.current = { mixer, action };
      }
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.frustumCulled = false;
        (Array.isArray(m.material) ? m.material : [m.material]).forEach((mat) => {
          if (mat.name === "KatanaSteel" || mat.name === "KatanaEdge")
            addGleam(mat as THREE.MeshStandardMaterial);
          const k = KATANA_ENV[mat.name];
          if (k !== undefined) setEnvStrength(mat, k);
        });
      });
    },
    [sheathRest],
  );

  useFrame(({ camera, pointer }) => {
    const r = rig.current;
    const s = sword.current;
    if (!r || !s) return;
    r.position.copy(camera.position);
    r.quaternion.copy(camera.quaternion);

    const persp = camera as THREE.PerspectiveCamera;
    const tanH = Math.tan(THREE.MathUtils.degToRad(persp.fov / 2));
    const aspect = frame.aspect;
    const narrow = Math.min(1, aspect / 1.6);
    const zScale = 1 / Math.max(narrow, 0.45);

    const p = frame.p;
    const x = frame.x;

    // pose in the camera's view space
    let visible = true;
    let px = 0;
    let py = 0;
    let pz = -2.6;
    let ang: number = CUT_ANGLE;
    let roll = 0;
    let scale = 1;
    let sheathOff = 0;
    let drawT = 1;
    let gleam = -1;
    let gleamAmt = 0;

    if (p < 0.78 && x <= 0) {
      // ---- intro ----
      const d = new THREE.Vector2(Math.cos(CUT_ANGLE), Math.sin(CUT_ANGLE));
      pz = INTRO_DEPTH;
      const halfH = -pz * tanH;
      let tip = TIP_START;
      const enter = easeInOut(seg(p, 0.55, 0.605));
      visible = p > 0.545 && p < 0.725;
      tip = lerp(-2.7, TIP_START, enter);
      // pull back slightly before the strike (stillness, then strike)
      tip -= 0.09 * smoothSeg(p, 0.655, 0.678) * (1 - seg(p, 0.678, 0.68));
      const strike = blade(seg(p, 0.68, 0.715));
      if (p >= 0.68) tip = lerp(TIP_START - 0.09, TIP_END, strike);
      drawT = easeInOut(seg(p, 0.605, 0.665));
      sheathOff = 2.2 * smoothSeg(p, 0.665, 0.69);
      gleam = seg(p, 0.6, 0.675);
      gleamAmt = smoothSeg(p, 0.6, 0.615) * (1 - smoothSeg(p, 0.68, 0.7));
      const tsuba = tip - BLADE_LEN / halfH;
      const cx = frame.cardNdc.x + d.x * tsuba;
      const cy = frame.cardNdc.y + d.y * tsuba;
      px = cx * halfH;
      py = cy * halfH;
      ang = CUT_ANGLE;
      roll = 0.15;
    } else if (x <= 0.0 && p >= 0.725) {
      visible = false;
    } else {
      // ---- chapters ----
      const tChapter = x - 1.5; // 0 at chapter 0 centre
      const k = Math.floor(tChapter + 0.5);
      const kc = Math.min(Math.max(k, 0), 3);
      const kn = Math.min(kc + 1, 3);
      const mix = smooth(seg(tChapter, kc + 0.25, kc + 0.75));
      const a = CHAPTER_POSES[kc];
      const b = CHAPTER_POSES[kn];
      const enter = smooth(seg(x, 0.25, 1.35));
      const exit = smoothSeg(x, 4.7, 5);
      const o =
        (lerp(a.x, b.x, mix) as number) * narrow + (1 - enter) * 2.3 + exit * -0.4;
      const oy = lerp(a.y, b.y, mix) + (1 - enter) * -0.3;
      pz = lerp(a.z, b.z, mix) * zScale;
      const halfH = -pz * tanH;
      px = o * halfH * aspect;
      py = oy * halfH;
      ang = THREE.MathUtils.degToRad(lerp(a.a, b.a, mix) + (1 - enter) * -20);
      roll = lerp(a.roll, b.roll, mix);
      scale = lerp(a.scale, b.scale, mix);
      sheathOff = 4; // sheath long gone
      visible = x > 0.2 && x < 5.2;
      // a gleam sweep per chapter
      const local = tChapter - kc;
      gleam = seg(local, -0.2, 0.35);
      gleamAmt =
        smoothSeg(local, -0.2, 0) * (1 - smoothSeg(local, 0.3, 0.45)) * 0.9 + 0.12;
    }

    s.visible = visible;
    if (!visible) return;

    // idle float + pointer tilt
    const idle = Math.sin(frame.time * 0.9) * 0.012;
    const tx = pointer.x * 0.06;
    const ty = pointer.y * 0.04;
    // group origin = tsuba; the visual centre sits CENTER_OFFSET along the blade
    s.rotation.set(0, 0, ang - Math.PI / 2 + tx * 0.5);
    s.rotateY(roll + ty);
    tmp
      .set(Math.cos(ang), Math.sin(ang), 0)
      .multiplyScalar(p < 0.78 && x <= 0 ? 0 : CENTER_OFFSET * scale);
    s.position.set(px - tmp.x, py - tmp.y + idle, pz);
    s.scale.setScalar(scale);

    const d = draw.current;
    if (d) {
      d.action.time = drawT * d.action.getClip().duration;
      d.mixer.update(0);
    }
    if (sheath.current) {
      // once drawn, the empty sheath drops away down the blade line
      sheath.current.position.set(sheathRest.x, sheathRest.y - sheathOff, sheathRest.z);
      sheath.current.visible = sheathOff < 3.5;
    }
    gleamUniforms.uGleam.value = gleam;
    gleamUniforms.uGleamAmt.value = gleamAmt;
    frame.gleam = gleam >= 0 ? gleam : -1;

    // flare sprite riding the gleam
    if (flare.current) {
      flare.current.visible = gleam >= 0 && gleamAmt > 0.05;
      flare.current.position.set(0.012, gleam * BLADE_LEN * 0.98 + 0.01, 0.03);
      const sc = 0.1 + gleamAmt * 0.16;
      flare.current.scale.set(sc, sc, 1);
      (flare.current.material as THREE.SpriteMaterial).opacity = Math.min(
        1,
        gleamAmt * 1.1,
      );
    }
  });

  return (
    <group ref={rig}>
      <group ref={sword} visible={false}>
        <Asset asset="katana" onReady={onReady} />
        <sprite ref={flare} visible={false}>
          <spriteMaterial
            map={flareTex}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            transparent
            toneMapped={false}
          />
        </sprite>
      </group>
      {/* katana-only lighting: lives in camera space, short range */}
      <pointLight
        position={[1.7, 1.5, -1.0]}
        color="#ff7a48"
        intensity={22}
        distance={9}
        decay={2}
      />
      <pointLight
        position={[-1.9, -1.1, -1.4]}
        color="#c9a45c"
        intensity={12}
        distance={9}
        decay={2}
      />
      <pointLight
        position={[0.2, 1.3, 0.6]}
        color="#9fd0e8"
        intensity={7}
        distance={9}
        decay={2}
      />
    </group>
  );
}
