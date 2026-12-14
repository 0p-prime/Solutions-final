"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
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

/**
 * One pose per suit chapter (reference video 2): text alternates sides and the katana takes
 * the other half. Horizontal with a gleam, a steep diagonal across the frame, a near-vertical
 * close-up of the steel, then upright with the tip down so the guard and hilt fill the frame.
 */
const CHAPTER_POSES: Pose[] = [
  { x: 0.62, y: -0.06, z: -0.95, a: 6, roll: -0.35, scale: 1 },
  { x: -0.46, y: 0.02, z: -0.82, a: 62, roll: 0.7, scale: 1 },
  { x: 0.5, y: -0.05, z: -0.42, a: 97, roll: 1.15, scale: 1 },
  { x: -0.5, y: -0.4, z: -0.8, a: -86, roll: 0.35, scale: 1 },
];

/** Portrait screens: the text takes the full width, so the sword stays in the free band
 *  under it, near horizontal, and changes its angle and turn per chapter. */
const PHONE_POSES: Pose[] = [
  { x: 0.1, y: -0.66, z: -1.25, a: 8, roll: -0.35, scale: 1 },
  { x: -0.1, y: -0.7, z: -1.25, a: -10, roll: 0.5, scale: 1 },
  { x: 0.08, y: -0.66, z: -1.2, a: 13, roll: 0.9, scale: 1 },
  { x: -0.05, y: -0.68, z: -1.25, a: -6, roll: 0.35, scale: 1 },
];

/**
 * The katana's own studio, in camera space (the rig follows the camera and the env map is
 * turned with it each frame): a soft key behind the viewer so a blade facing the camera reads
 * as polished steel, a white strip overhead for the edge line, a warm rim from the right, a
 * cool rim from the left (the reference's blue edge) and a low red bounce from the street.
 */
function makeKatanaStudio(gl: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const env = new THREE.Scene();
  // a dim warm-grey room (a mirror blade shows the room, so it is never pure black), with
  // a darker floor half so the steel keeps a horizon line
  env.background = new THREE.Color("#2a2724");
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ color: "#0c0b0b", side: THREE.DoubleSide }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.2;
  env.add(floor);
  const panel = (
    color: string,
    k: number,
    w: number,
    h: number,
    pos: [number, number, number],
  ) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(k),
        side: THREE.DoubleSide,
      }),
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel("#f4efe6", 2.4, 22, 15, [0, 3, 8]); // broad key, behind the viewer
  panel("#ffffff", 9, 26, 1.4, [0, 9, 2]); // overhead strip: the edge line
  panel("#ffffff", 6, 1.2, 14, [-3, 2, 9]); // vertical strip behind the viewer
  panel("#ff7a48", 6, 6, 14, [10, 1, 1]); // warm side
  panel("#8fc8ff", 5, 6, 14, [-10, 1, 0]); // cool side
  panel("#c8102e", 2.5, 20, 5, [0, -6, 6]); // street bounce
  const pmrem = new THREE.PMREMGenerator(gl);
  const rt = pmrem.fromScene(env, 0.02);
  pmrem.dispose();
  env.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return rt;
}

/** Reflection strength per katana material: the mirror blade needs the studio env map. */
const KATANA_ENV: Record<string, number> = {
  KatanaSteel: 1.6,
  KatanaEdge: 1.4,
  KatanaGold: 1.2,
  KatanaIron: 0.8,
  KatanaWrap: 0.5,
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
  const gl = useThree((st) => st.gl);
  const mats = useRef<THREE.MeshStandardMaterial[]>([]);
  const studio = useRef<THREE.WebGLRenderTarget | null>(null);
  // made and disposed in one effect (a memo + cleanup pair would dispose the map under
  // the materials when React re-runs effects in development)
  useEffect(() => {
    const rt = makeKatanaStudio(gl);
    studio.current = rt;
    for (const m of mats.current) {
      m.envMap = rt.texture;
      m.needsUpdate = true;
    }
    return () => {
      studio.current = null;
      for (const m of mats.current) {
        m.envMap = null;
        m.needsUpdate = true;
      }
      rt.dispose();
    };
  }, [gl]);
  /** The drawn sword in the katana's own space: tsuba position and the rotation that turns
   *  its frame (+Y blade, +X edge) onto the group's axes. The group origin is NOT the tsuba
   *  once drawn (the Draw clip leaves the tsuba ~0.8 m down the blade line). */
  const drawn = useRef<{
    tsuba: THREE.Vector3;
    align: THREE.Quaternion;
    dir: THREE.Vector3;
  } | null>(null);
  const dimmer = useRef<THREE.Mesh>(null);
  const tsubaNode = useRef<THREE.Object3D | null>(null);
  const q = useMemo(
    () => ({
      a: new THREE.Quaternion(),
      b: new THREE.Quaternion(),
      v: new THREE.Vector3(),
      z: new THREE.Vector3(0, 0, 1),
      y: new THREE.Vector3(0, 1, 0),
      e: new THREE.Euler(),
    }),
    [],
  );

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
        tsubaNode.current = root.getObjectByName("Tsuba") ?? null;
      }
      // Own copies of the materials: the hero katana is lit by its own studio, while the
      // samurai's katana (same GLB, same cached materials) stays lit by the street.
      const copies = new Map<THREE.Material, THREE.MeshStandardMaterial>();
      const own = (mat: THREE.Material) => {
        let c = copies.get(mat);
        if (!c) {
          c = (mat as THREE.MeshStandardMaterial).clone();
          if (c.name === "KatanaSteel") {
            // the asset's steel maps (dark base, near-matte roughness) read black at this
            // size against the dark street; the hero blade is a plain polished mirror
            c.map = null;
            c.roughnessMap = null;
            c.metalnessMap = null;
            c.color.set("#dfe3e8");
            c.roughness = 0.2;
          }
          if (c.name === "KatanaSteel" || c.name === "KatanaEdge") addGleam(c);
          const k = KATANA_ENV[c.name];
          if (k !== undefined && "envMapIntensity" in c) {
            c.envMap = studio.current?.texture ?? null;
            c.envMapIntensity = k;
          }
          copies.set(mat, c);
        }
        return c;
      };
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.frustumCulled = false;
        m.material = Array.isArray(m.material) ? m.material.map(own) : own(m.material);
      });
      mats.current = [...copies.values()].filter((c) => KATANA_ENV[c.name] !== undefined);
    },
    [sheathRest],
  );

  useFrame(({ camera, pointer }) => {
    const r = rig.current;
    const s = sword.current;
    if (!r || !s) return;
    r.position.copy(camera.position);
    r.quaternion.copy(camera.quaternion);
    // keep the studio in camera space
    // three applies the inverse of envMapRotation in reversed axis order, so an Euler
    // solved in ZYX and read as XYZ turns world reflections into camera space
    for (const m of mats.current) {
      const e = q.e.setFromQuaternion(camera.quaternion, "ZYX");
      m.envMapRotation.set(e.x, e.y, e.z, "XYZ");
    }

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
      // chapter i fills the screen at x = 1 + i (HomeExperience: progress over the whole
      // chapter block, top-bottom to bottom-top, times 5); the pose holds through the
      // middle of each chapter and turns into the next in the second half
      const tChapter = x - 1;
      const k = Math.floor(tChapter);
      const kc = Math.min(Math.max(k, 0), 3);
      const kn = Math.min(kc + 1, 3);
      const mix = smooth(seg(tChapter, kc + 0.25, kc + 0.75));
      const poses = aspect < 0.9 ? PHONE_POSES : CHAPTER_POSES;
      const a = poses[kc];
      const b = poses[kn];
      const enter = smooth(seg(x, 0.2, 0.9));
      const exit = smoothSeg(x, 4.35, 4.85);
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
      visible = x > 0.15 && x < 4.95;
      // a gleam sweep per chapter
      const local = tChapter - Math.round(tChapter); // 0 where a chapter fills the screen
      gleam = seg(local, -0.25, 0.25);
      gleamAmt =
        smoothSeg(local, -0.25, -0.1) * (1 - smoothSeg(local, 0.2, 0.35)) * 0.9 + 0.12;
    }

    s.visible = visible;
    // in the chapters the street sinks into the dark behind the sword
    const chapterDim =
      x > 0 ? smoothSeg(x, 0.2, 0.8) * (1 - smoothSeg(x, 4.35, 4.85)) : 0;
    if (dimmer.current) {
      dimmer.current.visible = chapterDim > 0.001;
      (dimmer.current.material as THREE.MeshBasicMaterial).opacity = chapterDim * 0.7;
    }
    if (!visible) return;

    // idle float + pointer tilt
    const idle = Math.sin(frame.time * 0.9) * 0.012;
    const tx = pointer.x * 0.06;
    const ty = pointer.y * 0.04;
    const dr = drawn.current;
    if (x > 0 && dr) {
      // chapters: the sword's own frame (+Y blade, +X edge) turned to the pose, the visual
      // centre (CENTER_OFFSET up the blade from the tsuba) placed at (px, py, pz)
      q.a.setFromAxisAngle(q.z, ang - Math.PI / 2 + tx * 0.5);
      q.b.setFromAxisAngle(q.y, roll + ty);
      q.a.multiply(q.b); // pose frame
      s.quaternion.copy(q.a).multiply(dr.align);
      s.scale.setScalar(scale);
      q.v
        .copy(dr.tsuba)
        .applyQuaternion(dr.align)
        .add(tmp.set(0, CENTER_OFFSET, 0));
      q.v.applyQuaternion(q.a).multiplyScalar(scale);
      s.position.set(px - q.v.x, py - q.v.y + idle, pz - q.v.z);
    } else {
      // intro: group origin as authored for the draw and the strike
      s.rotation.set(0, 0, ang - Math.PI / 2 + tx * 0.5);
      s.rotateY(roll + ty);
      tmp
        .set(Math.cos(ang), Math.sin(ang), 0)
        .multiplyScalar(p < 0.78 && x <= 0 ? 0 : CENTER_OFFSET * scale);
      s.position.set(px - tmp.x, py - tmp.y + idle, pz);
      s.scale.setScalar(scale);
    }

    const d = draw.current;
    if (d) {
      d.action.time = drawT * d.action.getClip().duration;
      d.mixer.update(0);
    }
    // once, fully drawn: where the tsuba sits in the sword group's own space (everything
    // between the group and the tsuba: the asset's wrapper, the GLB root, the Draw clip)
    if (!dr && tsubaNode.current && drawT >= 1) {
      s.updateMatrixWorld(true);
      const m = new THREE.Matrix4()
        .copy(s.matrixWorld)
        .invert()
        .multiply(tsubaNode.current.matrixWorld);
      const pos = new THREE.Vector3();
      const rot = new THREE.Quaternion();
      m.decompose(pos, rot, new THREE.Vector3());
      drawn.current = {
        tsuba: pos,
        align: rot.clone().invert(),
        dir: new THREE.Vector3(0, 1, 0).applyQuaternion(rot),
      };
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
      if (x > 0 && dr) {
        // ride the real blade, from the tsuba toward the tip
        flare.current.position
          .copy(dr.tsuba)
          .addScaledVector(dr.dir, gleam * BLADE_LEN * 0.98);
      } else {
        flare.current.position.set(0.012, gleam * BLADE_LEN * 0.98 + 0.01, 0.03);
      }
      // close-ups must not bloom into a blob: the flare shrinks with the sword's distance
      const sc = (0.1 + gleamAmt * 0.16) * Math.min(1, -pz / 2.6);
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
      {/* darkens the street behind the sword in the chapters (the sword is nearer, so it
          stays bright); camera space, drawn after the opaque city */}
      <mesh ref={dimmer} position={[0, 0, -3]} visible={false} renderOrder={5}>
        <planeGeometry args={[12, 8]} />
        <meshBasicMaterial color="#000000" transparent opacity={0} depthWrite={false} />
      </mesh>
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
