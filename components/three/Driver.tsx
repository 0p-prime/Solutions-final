/* eslint-disable react-hooks/immutability -- R3F: three.js objects and uniforms are mutated per frame in useFrame, by design */
"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { WORLD } from "@/lib/intro/assets";
import { frame } from "@/lib/intro/frame";
import { introStore } from "@/lib/intro/store";
import { blade, easeOut3, keyed, lerp, seg, smoothSeg } from "@/lib/intro/timeline";
import { worldUniforms } from "@/lib/intro/world";
import { sfx } from "@/lib/sound";

const CAMERA_T: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.08, 0.03],
  [0.3, 0.55],
  [0.42, 0.78],
  [0.55, 0.96],
  [0.7, 1],
  [1, 1],
];
/** Story sounds fired when scroll crosses these progress points going forward (docs/04). */
const CUES: readonly { at: number; fire: () => void }[] = [
  { at: 0.605, fire: () => sfx.play("draw") },
  {
    at: 0.68,
    fire: () => {
      sfx.play("slash");
      sfx.duck(0.2, 900);
    },
  },
];

const FOG_DENSITY: readonly (readonly [number, number])[] = [
  [0, 0.02],
  [0.07, 0.009],
  [0.14, 0.0016],
  [0.3, 0.0011],
  [0.55, 0.0013],
  [1, 0.0016],
];

/**
 * Computes the shared per-frame state from the scroll progress refs, and flies the camera
 * along a CatmullRom spline through the contract's camera points. Refs only: no React state.
 */
export function Driver() {
  const { camera, size } = useThree();
  const curves = useMemo(() => {
    const mk = (pts: number[][]) =>
      new THREE.CatmullRomCurve3(
        pts.map((v) => new THREE.Vector3(v[0], v[1], v[2])),
        false,
        "centripetal",
      );
    return { pos: mk(WORLD.cameraPath), look: mk(WORLD.lookPath) };
  }, []);
  const st = useRef({
    t: 0,
    x: 0,
    lastP: 0,
    pos: new THREE.Vector3(),
    look: new THREE.Vector3(),
  });

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = st.current;
    const p = introStore.intro;
    for (const c of CUES) if (s.lastP < c.at && p >= c.at && p - s.lastP < 0.08) c.fire();
    s.lastP = p;
    s.x = THREE.MathUtils.damp(s.x, introStore.chapterX, 6, dt);
    const x = s.x < 0.0005 ? 0 : s.x;
    frame.p = p;
    frame.x = x;
    frame.aspect = size.width / Math.max(size.height, 1);

    // time-freeze right after the slash, easing back through the title
    const freeze = smoothSeg(p, 0.705, 0.725) * (1 - smoothSeg(p, 0.8, 1) * 0.55);
    frame.timeScale = (1 - 0.88 * freeze) * (x > 0 ? 0.8 : 1);
    frame.time += dt * frame.timeScale;

    frame.strike = blade(seg(p, 0.68, 0.715));
    frame.split = easeOut3(seg(p, 0.7, 0.8));
    // impact: a blink, not a wash (decays within ~1% of the intro)
    frame.hit = p < 0.69 ? 0 : Math.exp(-(p - 0.69) * 130);
    frame.wind =
      0.55 +
      1.6 * smoothSeg(p, 0.4, 0.5) * (1 - smoothSeg(p, 0.66, 0.7)) +
      0.15 * smoothSeg(x, 0, 1);
    frame.bloom =
      0.8 +
      0.7 * smoothSeg(p, 0.55, 0.62) * (1 - smoothSeg(p, 0.7, 0.78)) +
      0.6 * frame.hit;
    frame.aberration = frame.hit * 0.013;

    // world uniforms
    const u = worldUniforms;
    u.uTime.value = frame.time;
    // in the chapters the street sinks into the dark so the katana carries the frame
    u.uFogDensity.value = keyed(p, FOG_DENSITY) + 0.0012 * smoothSeg(x, 0, 1.5);
    u.uReveal.value = smoothSeg(p, 0.0, 0.1);
    u.uNeon.value = smoothSeg(p, 0.1, 0.34);
    u.uDim.value = smoothSeg(x, 0.1, 1.4) * 1.15;

    // camera
    s.t = THREE.MathUtils.damp(s.t, keyed(p, CAMERA_T), 7, dt);
    const t = Math.min(Math.max(s.t, 0), 1);
    curves.pos.getPoint(t, s.pos);
    curves.look.getPoint(t, s.look);

    const street = smoothSeg(t, 0.5, 0.8);
    const px = introStore.pointer.x;
    const py = introStore.pointer.y;
    const t01 = state.clock.elapsedTime;
    s.pos.x += px * lerp(10, 0.45, street) + Math.sin(t01 * 0.21) * lerp(3, 0.12, street);
    s.pos.y +=
      py * lerp(4, 0.2, street) +
      Math.sin(t01 * 0.17) * lerp(1.5, 0.06, street) +
      x * 0.25;
    s.look.x += px * lerp(14, 2.5, street);
    s.look.y += py * lerp(6, 1.0, street) + x * 1.6;

    const shake = frame.hit;
    camera.position.copy(s.pos);
    camera.position.x += Math.sin(t01 * 91) * 0.07 * shake;
    camera.position.y += Math.cos(t01 * 77) * 0.05 * shake;
    camera.lookAt(s.look);
    camera.rotateZ(Math.sin(t01 * 63) * 0.006 * shake);

    const persp = camera as THREE.PerspectiveCamera;
    const aspect = frame.aspect;
    const fov =
      42 +
      (1 - Math.min(1, aspect)) * 22 -
      5 * smoothSeg(p, 0.55, 0.68) * (1 - smoothSeg(p, 0.68, 0.72));
    if (Math.abs(persp.fov - fov) > 0.01 || Math.abs(persp.aspect - aspect) > 0.001) {
      persp.fov = fov;
      persp.aspect = aspect;
      persp.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }, -5);

  return null;
}
