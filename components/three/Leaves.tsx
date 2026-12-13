/* eslint-disable react-hooks/immutability -- R3F: three.js objects and uniforms are mutated per frame in useFrame, by design */
"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { frame } from "@/lib/intro/frame";
import { introStore } from "@/lib/intro/store";
import { GLSL_COMMON, worldUniforms } from "@/lib/intro/world";

const vertex = /* glsl */ `
attribute vec4 aSeed;
uniform vec3 uCam;
uniform vec3 uBox;
uniform vec3 uDrift;
uniform float uTime;
uniform float uSize;
varying vec2 vUv;
varying float vRand;
varying float vDist;
varying vec3 vDir;
void main(){
  vec3 p = aSeed.xyz * uBox + uDrift * (0.55 + aSeed.w * 0.9);
  p.x += sin(uTime * 1.3 + aSeed.w * 40.0) * 0.7;
  p.y += sin(uTime * 1.9 + aSeed.w * 17.0) * 0.4 - uTime * 0.12 * (0.5 + aSeed.w);
  p.z += cos(uTime * 1.1 + aSeed.w * 23.0) * 0.7;
  p = mod(p - uCam + uBox * 0.5, uBox) + uCam - uBox * 0.5;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float ang = uTime * (0.8 + aSeed.w * 2.2) + aSeed.w * 6.2831;
  float c = cos(ang), s = sin(ang);
  vec2 q = position.xy * uSize * (0.6 + aSeed.w * 0.9);
  q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  mv.xy += q;
  vUv = position.xy + 0.5;
  vRand = aSeed.w;
  vDist = length(mv.xyz);
  vDir = normalize(p - cameraPosition);
  gl_Position = projectionMatrix * mv;
}`;

const fragment = /* glsl */ `
${GLSL_COMMON}
varying vec2 vUv;
varying float vRand;
varying float vDist;
varying vec3 vDir;
void main(){
  vec2 q = (vUv - 0.5) * 2.0;
  // pointed leaf: ellipse pinched toward the tip
  float w = 1.0 - 0.55 * abs(q.y);
  float shape = length(vec2(q.x / max(w, 0.2), q.y * 0.82));
  if (shape > 0.98) discard;
  float vein = smoothstep(0.05, 0.0, abs(q.x)) * 0.35;
  vec3 deep = vec3(0.30, 0.015, 0.035);
  vec3 bright = vec3(0.95, 0.17, 0.09);
  vec3 col = mix(deep, bright, vRand * vRand);
  col *= 0.55 + 0.9 * pow(max(dot(vDir, uMoonDir), 0.0), 3.0) + 0.25;
  col *= 1.0 - vein;
  col = applyFog(col, vDist, vDir);
  col *= (1.0 - 0.55 * uDim);
  gl_FragColor = vec4(col, 1.0);
}`;

/** GPU-instanced red leaves on the wind. One draw call; positions wrap around the camera. */
export function Leaves({ count }: { count: number }) {
  const { geometry, material, drift } = useMemo(() => {
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute("position", base.attributes.position);
    g.setAttribute("uv", base.attributes.uv);
    const seeds = new Float32Array(count * 4);
    let a = 1337;
    for (let i = 0; i < seeds.length; i++) {
      // mulberry32: deterministic, render-pure
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      seeds[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
    g.instanceCount = count;
    const drift = new THREE.Vector3();
    const m = new THREE.ShaderMaterial({
      uniforms: {
        ...worldUniforms,
        uCam: { value: new THREE.Vector3() },
        uBox: { value: new THREE.Vector3(140, 56, 140) },
        uDrift: { value: drift },
        uSize: { value: 0.3 },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      side: THREE.DoubleSide,
    });
    return { geometry: g, material: m, drift };
  }, [count]);

  useFrame(({ camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05) * frame.timeScale;
    material.uniforms.uCam.value.copy(camera.position);
    // wind: stronger in the standoff, nudged by the cursor
    const w = frame.wind;
    drift.x += (1.2 + introStore.pointer.x * 1.2) * w * dt * 3;
    drift.z += (0.5 + introStore.pointer.y * 0.6) * w * dt * 3;
    drift.y += 0.3 * w * dt;
  });

  return (
    <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />
  );
}
