/* eslint-disable react-hooks/immutability -- R3F: three.js objects and uniforms are mutated per frame in useFrame, by design */
"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { frame } from "@/lib/intro/frame";
import { CUT_ANGLE, lerp, smoothSeg } from "@/lib/intro/timeline";
import { GLSL_COMMON } from "@/lib/intro/world";

const DIST = 4.4;
const U_START = -0.5;
const U_END = 2.6;

const vertex = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragment = /* glsl */ `
${GLSL_COMMON}
varying vec2 vUv;
uniform vec2 uCenter;
uniform float uAngle;
uniform float uAspect;
uniform float uHead;
uniform float uTail;
uniform float uWidth;
uniform float uAmt;
void main(){
  vec2 P = (vUv - 0.5) * 2.0 * vec2(uAspect, 1.0);
  vec2 d = vec2(cos(uAngle), sin(uAngle));
  vec2 nrm = vec2(-d.y, d.x);
  vec2 rel = P - uCenter;
  float u = dot(rel, d);
  float v = dot(rel, nrm);
  float t = (u - uTail) / max(uHead - uTail, 1e-3);
  if (t < 0.0 || t > 1.0 || uAmt <= 0.0) discard;
  // a blade-light streak: tapered both ends, white-hot core, narrow red halo
  float body = pow(sin(3.14159 * t), 0.8);
  float w = uWidth * body;
  float a = abs(v);
  float core = smoothstep(w * 0.45, 0.0, a);
  float rim = smoothstep(w, w * 0.2, a);
  float halo = exp(-a / max(uWidth * 2.2, 1e-4)) * body;
  vec3 col = vec3(1.0, 0.93, 0.86) * core * 2.2 + vec3(0.95, 0.1, 0.12) * (rim * 0.9 + halo * 0.6);
  float alpha = clamp(max(rim, halo * 0.5), 0.0, 1.0) * uAmt;
  vec3 outc = col;
  gl_FragColor = vec4(outc * uAmt, alpha);
}`;

/**
 * One fast diagonal ink slash, drawn on a camera-attached quad (in front of the card, behind
 * the katana so the tip leads the ink). The head position follows the `blade` ease and the
 * stroke stays behind as a glowing scar that shrinks to a hairline.
 */
export function Slash() {
  const rig = useRef<THREE.Group>(null);
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uFogColor: { value: new THREE.Color() },
          uFogDensity: { value: 0 },
          uMoonDir: { value: new THREE.Vector3() },
          uMoonColor: { value: new THREE.Color() },
          uNeon: { value: 0 },
          uDim: { value: 0 },
          uReveal: { value: 1 },
          uCenter: { value: new THREE.Vector2() },
          uAngle: { value: CUT_ANGLE },
          uAspect: { value: 1.6 },
          uHead: { value: U_START },
          uTail: { value: U_START },
          uWidth: { value: 0.05 },
          uAmt: { value: 0 },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    [],
  );

  useFrame(({ camera }) => {
    const r = rig.current;
    const m = mesh.current;
    if (!r || !m) return;
    r.position.copy(camera.position);
    r.quaternion.copy(camera.quaternion);
    const p = frame.p;
    const strike = frame.strike;
    const alive = p > 0.678 && frame.x < 0.4 ? 1 : 0;
    m.visible = alive > 0;
    const persp = camera as THREE.PerspectiveCamera;
    const halfH = DIST * Math.tan(THREE.MathUtils.degToRad(persp.fov / 2));
    m.scale.set(halfH * 2 * frame.aspect, halfH * 2, 1);
    m.position.z = -DIST;
    const u = mat.uniforms;
    u.uCenter.value.set(frame.cardNdc.x, frame.cardNdc.y);
    u.uAspect.value = frame.aspect;
    // the head leads with the blade, the tail chases it, so the light travels and is gone;
    // the seam on the card (Card.tsx) carries the cut afterwards
    u.uHead.value = lerp(U_START, U_END, strike);
    u.uTail.value = lerp(U_START, U_END, Math.pow(strike, 2.2));
    u.uWidth.value = 0.022;
    u.uAmt.value = p < 0.678 ? 0 : 1 - smoothSeg(p, 0.71, 0.735);
    u.uTime.value = frame.time;
  });

  return (
    <group ref={rig}>
      <mesh
        ref={mesh}
        material={mat}
        renderOrder={5}
        frustumCulled={false}
        visible={false}
      >
        <planeGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
}
