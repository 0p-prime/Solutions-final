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
  float body = pow(sin(3.14159 * pow(t, 0.7)), 0.55);
  float wob = (vnoise(vec2(u * 8.0, 1.7)) - 0.5) * 0.45 + (vnoise(vec2(u * 38.0, 7.3)) - 0.5) * 0.18;
  float w = uWidth * body * (1.0 + wob);
  float meander = (vnoise(vec2(u * 2.5, 4.1)) - 0.5) * 0.07;
  float a = abs(v + meander);
  float streak = vnoise(vec2(v * 220.0, u * 1.5));
  float dry = mix(1.0, step(0.22, streak), smoothstep(0.5, 1.0, a / max(w, 1e-4)));
  float ink = smoothstep(w, w * 0.72, a) * dry;
  float core = smoothstep(w * 0.38, 0.0, a) * ink;
  float fresh = smoothstep(0.35, 1.0, t);
  vec3 col = mix(vec3(0.42, 0.01, 0.045), vec3(0.95, 0.07, 0.12), smoothstep(0.0, 0.8, ink));
  col = mix(col, vec3(1.0, 0.88, 0.76), core * mix(0.3, 1.0, fresh));
  col *= 1.0 + core * 3.0 * fresh;
  float glow = exp(-a / max(uWidth * 1.7, 1e-4)) * body * 0.55;
  vec3 outc = col * ink + vec3(1.0, 0.08, 0.06) * glow * (0.5 + fresh);
  float alpha = clamp(max(ink, glow * 0.6), 0.0, 1.0) * uAmt;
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
    u.uHead.value = lerp(U_START, U_END, strike);
    u.uTail.value = U_START;
    // fat while striking, then settles to a glowing hairline scar
    const settle = smoothSeg(p, 0.72, 0.82);
    u.uWidth.value = lerp(0.075, 0.011, settle);
    u.uAmt.value =
      p < 0.678
        ? 0
        : lerp(1, 0.9, smoothSeg(p, 0.8, 1)) * (1 - smoothSeg(frame.x, 0, 0.4));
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
