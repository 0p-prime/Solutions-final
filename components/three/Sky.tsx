"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLSL_COMMON, worldUniforms } from "@/lib/intro/world";

const vertex = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragment = /* glsl */ `
${GLSL_COMMON}
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 haze = hazeAt(d);
  float h = d.y;
  vec3 top = vec3(0.010, 0.012, 0.026);
  vec3 col = mix(haze, haze * 0.5 + vec3(0.02, 0.008, 0.01), smoothstep(0.0, 0.10, h));
  col = mix(col, top, smoothstep(0.04, 0.62, h));
  col = mix(col, haze * 0.35, smoothstep(0.0, -0.2, h));
  float md = max(dot(d, uMoonDir), 0.0);
  col += uMoonColor * (pow(md, 40.0) * 0.35 + pow(md, 9.0) * 0.07 + pow(md, 3.0) * 0.008);
  // sparse stars, fading toward the horizon and the moon glow
  vec2 sp = vec2(atan(d.z, d.x) * 260.0, asin(clamp(d.y, -1.0, 1.0)) * 260.0);
  vec2 cell = floor(sp);
  float s = step(0.9965, hash21(cell));
  vec2 f = fract(sp) - 0.5;
  float tw = 0.6 + 0.4 * sin(uTime * (1.0 + hash21(cell + 3.0) * 3.0) + hash21(cell) * 40.0);
  col += vec3(0.8, 0.85, 1.0) * s * smoothstep(0.35, 0.0, length(f)) * tw * smoothstep(0.12, 0.4, h) * (1.0 - md * 2.0) * 0.8;
  col *= (1.0 - 0.35 * uDim) * uReveal;
  gl_FragColor = vec4(col, 1.0);
}`;

/** Gradient night sky: near-black zenith, red-brown horizon, soft glow around the moon. */
export function Sky() {
  const ref = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...worldUniforms },
        vertexShader: vertex,
        fragmentShader: fragment,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [],
  );
  useFrame(({ camera }) => {
    ref.current?.position.copy(camera.position);
  });
  return (
    <mesh ref={ref} material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[5000, 32, 16]} />
    </mesh>
  );
}
