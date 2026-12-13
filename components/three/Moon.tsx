/* eslint-disable react-hooks/immutability -- R3F: three.js objects and uniforms are mutated per frame in useFrame, by design */
"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WORLD } from "@/lib/intro/assets";
import { frame } from "@/lib/intro/frame";
import { GLSL_COMMON, worldUniforms } from "@/lib/intro/world";
import { smoothSeg } from "@/lib/intro/timeline";

const vertex = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const diskFragment = /* glsl */ `
${GLSL_COMMON}
varying vec2 vUv;
uniform float uIntensity;

float craters(vec2 uv, float scale){
  vec2 g = uv * scale; vec2 i = floor(g); vec2 f = fract(g);
  float acc = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    vec2 cell = i + o;
    if (hash21(cell + 3.7) > 0.5) {
      vec2 c = o + hash22(cell) - f;
      float rad = 0.16 + 0.26 * hash21(cell + 9.1);
      float d = length(c) / rad;
      float bowl = smoothstep(1.0, 0.1, d);
      float rim = smoothstep(0.72, 0.98, d) * smoothstep(1.28, 0.98, d);
      acc += rim * 0.32 - bowl * 0.30;
    }
  }
  return acc;
}

void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float edge = 1.0 - smoothstep(0.978, 1.0, r);
  if (edge <= 0.001) discard;
  float z = sqrt(max(1.0 - r * r, 0.0));
  vec3 n = vec3(p, z);
  // sphere-ish mapping so craters foreshorten near the limb
  vec2 sp = p / (0.55 + 0.45 * z);
  float maria = smoothstep(0.42, 0.72, fbm(sp * 1.5 + 4.0));
  float cr = craters(sp, 5.0) + craters(sp + 11.0, 11.0) * 0.6;
  float mu = z;
  vec3 rimCol = vec3(0.30, 0.02, 0.05);
  vec3 midCol = vec3(0.60, 0.07, 0.10);
  vec3 coreCol = vec3(0.85, 0.25, 0.165);
  vec3 col = mix(rimCol, midCol, smoothstep(0.0, 0.45, mu));
  col = mix(col, coreCol, smoothstep(0.30, 0.95, mu) * 0.85);
  float lit = 0.62 + 0.38 * dot(n, normalize(vec3(-0.45, 0.4, 0.8)));
  float tex = 1.0 + cr * 0.9 - maria * 0.38;
  col *= tex * lit * uIntensity;
  // faint banded haze crossing the lower part (towers' glow in front of it)
  col += vec3(0.4, 0.06, 0.03) * smoothstep(-0.2, -1.0, p.y) * 0.5;
  gl_FragColor = vec4(col, edge * uReveal);
}`;

const haloFragment = /* glsl */ `
${GLSL_COMMON}
varying vec2 vUv;
uniform float uBoost;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float inner = 1.0 / 3.4; // where the disk edge sits
  float d = max(r - inner, 0.0);
  float g = exp(-d * 6.5) * 0.34 + exp(-d * 2.2) * 0.07 + exp(-r * 7.0) * 0.12;
  g *= smoothstep(1.0, 0.7, r);
  vec3 col = mix(vec3(1.0, 0.18, 0.08), vec3(1.0, 0.42, 0.16), exp(-d * 8.0)) * g * uBoost;
  gl_FragColor = vec4(col * uReveal, 1.0);
}`;

/** The reddish moon: shader disk (crater noise, limb darkening) plus a soft additive halo. */
export function Moon({ highIntensity }: { highIntensity: boolean }) {
  const group = useRef<THREE.Group>(null);
  const boost = useMemo(() => ({ value: 1 }), []);
  const disk = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...worldUniforms, uIntensity: { value: highIntensity ? 1.25 : 1.0 } },
        vertexShader: vertex,
        fragmentShader: diskFragment,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    [highIntensity],
  );
  const halo = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...worldUniforms, uBoost: boost },
        vertexShader: vertex,
        fragmentShader: haloFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    [boost],
  );

  useFrame(({ camera }) => {
    const g = group.current;
    if (!g) return;
    // slow rise during the city beat, then it holds low behind the towers
    const rise = smoothSeg(frame.p, 0, 0.42) * 70 + frame.x * 8;
    g.position.set(
      WORLD.moon.position[0],
      WORLD.moon.position[1] - 70 + rise,
      WORLD.moon.position[2],
    );
    g.quaternion.copy(camera.quaternion);
    boost.value = 1 + frame.hit * 0.4 + Math.sin(frame.time * 0.7) * 0.03;
  });

  const R = WORLD.moon.radius;
  return (
    <group ref={group}>
      <mesh material={halo} renderOrder={-3} frustumCulled={false}>
        <planeGeometry args={[R * 2 * 3.4, R * 2 * 3.4]} />
      </mesh>
      <mesh material={disk} renderOrder={-2} frustumCulled={false}>
        <planeGeometry args={[R * 2, R * 2]} />
      </mesh>
    </group>
  );
}
