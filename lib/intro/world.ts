import * as THREE from "three";
import { WORLD } from "./assets";

/**
 * Uniforms shared by every procedural shader in the scene (sky, moon, city, road, fog planes,
 * leaves). One object, mutated per frame by the scene driver.
 */
const moonDir = new THREE.Vector3(...WORLD.moon.position).normalize();

export const worldUniforms = {
  uTime: { value: 0 },
  uFogColor: { value: new THREE.Color("#3a120f") },
  uFogDensity: { value: 0.02 },
  uMoonDir: { value: moonDir },
  uMoonColor: { value: new THREE.Color("#e04a2c") },
  /** 0..1: neon / windows switching on across the city. */
  uNeon: { value: 0 },
  /** 0..1: world dims once the chapters start. */
  uDim: { value: 0 },
  /** 0..1: world reveal from black at the very start. */
  uReveal: { value: 0 },
};

/** GLSL prelude shared by the procedural materials. */
export const GLSL_COMMON = /* glsl */ `
uniform float uTime;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform float uNeon;
uniform float uDim;
uniform float uReveal;

float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash21(i), hash21(i+vec2(1,0)), f.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }

vec3 hazeAt(vec3 dir){
  vec3 fl = vec3(dir.x, 0.0, dir.z);
  vec3 mflat = vec3(uMoonDir.x, 0.0, uMoonDir.z);
  float m = max(dot(normalize(fl + 1e-4), normalize(mflat)), 0.0);
  return (uFogColor * (0.55 + 0.45 * m) + uMoonColor * pow(m, 6.0) * 0.20) * uReveal;
}
vec3 applyFog(vec3 col, float dist, vec3 dir){
  float f = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  return mix(col, hazeAt(dir) * (1.0 - 0.5 * uDim), f);
}
`;
