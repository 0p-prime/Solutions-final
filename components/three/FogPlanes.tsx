"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { GLSL_COMMON, worldUniforms } from "@/lib/intro/world";

const vertex = /* glsl */ `
varying vec3 vWPos;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const fragment = /* glsl */ `
${GLSL_COMMON}
varying vec3 vWPos;
uniform float uLayer;
uniform float uHeight;
void main(){
  vec3 toCam = vWPos - cameraPosition;
  float dist = length(toCam);
  vec3 dir = toCam / dist;
  vec2 p = vWPos.xz * 0.0045 + vec2(uTime * 0.012 * (1.0 + uLayer * 0.4), uTime * 0.005 * uLayer);
  float n = vnoise(p + uLayer * 11.0) * 0.55 + vnoise(p * 2.3 - uTime * 0.01) * 0.3 + vnoise(p * 5.1) * 0.15;
  float cover = smoothstep(0.42, 0.95, n);
  float nearFade = smoothstep(2.0, 38.0, abs(cameraPosition.y - uHeight));
  float distFade = smoothstep(40.0, 260.0, dist) * (1.0 - smoothstep(1800.0, 3200.0, dist));
  vec3 col = hazeAt(dir) * 1.1 + uMoonColor * pow(max(dot(dir, uMoonDir), 0.0), 8.0) * 0.12;
  float a = cover * nearFade * distFade * 0.22 * uReveal;
  gl_FragColor = vec4(col * a, a);
}`;

const HEIGHTS = [5, 18, 40, 75, 130];

/** Drifting fog banks: soft noise planes stacked over the city. */
export function FogPlanes({ layers }: { layers: number }) {
  const mats = useMemo(
    () =>
      HEIGHTS.slice(0, layers).map(
        (h, i) =>
          new THREE.ShaderMaterial({
            uniforms: { ...worldUniforms, uLayer: { value: i }, uHeight: { value: h } },
            vertexShader: vertex,
            fragmentShader: fragment,
            transparent: true,
            depthWrite: false,
            blending: THREE.CustomBlending,
            blendEquation: THREE.AddEquation,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
          }),
      ),
    [layers],
  );
  return (
    <group>
      {mats.map((m, i) => (
        <mesh
          key={i}
          material={m}
          position={[0, HEIGHTS[i], -500]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={1}
          frustumCulled={false}
        >
          <planeGeometry args={[4200, 4200]} />
        </mesh>
      ))}
    </group>
  );
}
