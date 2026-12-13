import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WORLD } from "@/lib/intro/assets";
import { GLSL_COMMON, worldUniforms } from "@/lib/intro/world";

/**
 * Procedural stand-in for city.glb (asset contract): nodes CityFar, CityMid, CityNear,
 * Landmark, Neon, Road. Instanced boxes with an emissive window shader, scramble crossing at
 * the origin, taller and denser toward -Z (the moon side), a lattice broadcast tower.
 */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PITCH = 100;
const BLOCK = 68;

interface Lot {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  seed: number;
}
interface Sign {
  pos: THREE.Vector3;
  rotY: number;
  w: number;
  h: number;
  color: THREE.Color;
  seed: number;
}

function layout() {
  const rnd = mulberry32(2727);
  const lots: Lot[] = [];
  const signs: Sign[] = [];
  const colors = [
    new THREE.Color("#3ee6f0"),
    new THREE.Color("#ff3d7f"),
    new THREE.Color("#ff2a2a"),
  ];

  for (let i = -9; i <= 8; i++) {
    for (let j = -10; j <= 6; j++) {
      const bx = (i + 0.5) * PITCH;
      const bz = (j + 0.5) * PITCH;
      const split = rnd() < 0.45 ? 3 : 2;
      const cell = BLOCK / split;
      for (let a = 0; a < split; a++) {
        for (let b = 0; b < split; b++) {
          if (rnd() < 0.07) continue;
          const ox = -BLOCK / 2 + cell * (a + 0.5);
          const oz = -BLOCK / 2 + cell * (b + 0.5);
          const x = bx + ox;
          const z = bz + oz;
          const w = cell - 2 - rnd() * 4;
          const d = cell - 2 - rnd() * 4;
          // taller and denser toward -Z, with a lower valley under the moon
          const north = THREE.MathUtils.smoothstep(-z, -150, 700);
          let h = 16 + Math.pow(rnd(), 1.7) * (90 + 170 * north);
          h *= 0.75 + 0.5 * north;
          if (z < -250) {
            const cap = 38 + Math.max(0, Math.abs(x) - 70) * 0.85;
            h = Math.min(h, cap * (0.7 + rnd() * 0.5));
          }
          if (Math.abs(z) > 600 && z > 0) h *= 0.6;
          h = Math.max(h, 10);
          const seed = rnd() * 1000;
          lots.push({ x, z, w, d, h, seed });
          if (h > 55 && rnd() < 0.55) {
            const h2 = h * (0.15 + rnd() * 0.25);
            lots.push({ x, z, w: w * 0.6, d: d * 0.6, h: h + h2, seed: seed + 1 });
          }
          // neon sign on the face toward the nearest street
          const near = Math.hypot(x, z) < 520;
          if (near && h > 18 && rnd() < 0.34) {
            const faceX = Math.abs(ox) > Math.abs(oz);
            const sgn = faceX ? Math.sign(ox) || 1 : Math.sign(oz) || 1;
            const sh = Math.min(10 + rnd() * 8, h - 6);
            const sy = 6 + rnd() * Math.max(2, Math.min(h - sh - 4, 55));
            const lat = (rnd() - 0.5) * (faceX ? d : w) * 0.6;
            signs.push({
              pos: new THREE.Vector3(
                faceX ? x + sgn * (w / 2 + 0.4) : x + lat,
                sy + sh / 2,
                faceX ? z + lat : z + sgn * (d / 2 + 0.4),
              ),
              rotY: faceX
                ? sgn > 0
                  ? Math.PI / 2
                  : -Math.PI / 2
                : sgn > 0
                  ? 0
                  : Math.PI,
              w: 2.6 + rnd() * 2.4,
              h: sh,
              color: colors[rnd() < 0.45 ? 0 : rnd() < 0.55 ? 1 : 2],
              seed: rnd() * 100,
            });
          }
        }
      }
    }
  }
  return { lots, signs };
}

const buildingVertex = /* glsl */ `
attribute float aSeed;
varying vec3 vWPos;
varying vec3 vNormalW;
varying float vSeed;
void main(){
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWPos = wp.xyz;
  vNormalW = normal;
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const buildingFragment = /* glsl */ `
${GLSL_COMMON}
varying vec3 vWPos;
varying vec3 vNormalW;
varying float vSeed;
void main(){
  vec3 n = normalize(vNormalW);
  vec3 toCam = cameraPosition - vWPos;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec3 base = mix(vec3(0.030, 0.034, 0.048), vec3(0.060, 0.045, 0.052), hash11(vSeed * 7.3));
  float h01 = smoothstep(0.0, 160.0, vWPos.y);
  vec3 amb = vec3(0.16, 0.22, 0.30) * (0.45 + 0.55 * n.y) + vec3(0.30, 0.07, 0.04) * h01 * 0.9;
  float ndl = max(dot(n, uMoonDir), 0.0);
  vec3 col = base * (amb + uMoonColor * ndl * 1.4);
  float fr = pow(1.0 - abs(dot(n, V)), 2.6);
  col += uMoonColor * fr * 0.22 * (0.35 + 0.65 * smoothstep(0.0, 90.0, vWPos.y));
  col += vec3(0.55, 0.10, 0.05) * pow(max(n.y, 0.0), 2.0) * 0.10;

  // windows: mostly dark, a few lit, switching on building by building with uNeon
  if (abs(n.y) < 0.5) {
    vec2 uvw = abs(n.x) > 0.5 ? vec2(vWPos.z, vWPos.y) : vec2(vWPos.x, vWPos.y);
    vec2 g = uvw / vec2(3.4, 4.0);
    vec2 id = floor(g);
    vec2 f = fract(g);
    float rect = step(0.16, f.x) * step(f.x, 0.84) * step(0.24, f.y) * step(f.y, 0.76);
    float r = hash21(id + vSeed * 131.0);
    float prob = mix(0.06, 0.42, pow(hash11(vSeed * 3.1), 1.5));
    float lit = step(r, prob);
    float order = hash11(vSeed * 9.7) * 0.85;
    float on = smoothstep(order, order + 0.12, uNeon);
    float flick = 1.0 - step(0.992, hash21(id + floor(uTime * 2.0) + vSeed)) * 0.9;
    vec3 wcol = mix(vec3(1.0, 0.74, 0.40), vec3(0.50, 0.85, 1.0), step(0.78, hash21(id + 5.3)));
    wcol = mix(wcol, vec3(1.0, 0.25, 0.2), step(0.97, hash21(id + 11.0)));
    float aa = clamp((fwidth(g.x) + fwidth(g.y)) * 1.2, 0.0, 1.0);
    float win = mix(rect * lit, prob * 0.40, smoothstep(0.12, 0.7, aa));
    col += wcol * win * on * flick * 1.5;
  }
  col = applyFog(col, dist, -V);
  col *= 1.0 - 0.6 * uDim;
  gl_FragColor = vec4(col, 1.0);
}`;

const neonVertex = /* glsl */ `
attribute float aSeed;
attribute vec3 aColor;
varying vec2 vUv;
varying vec3 vColor;
varying float vSeed;
varying float vDist;
varying vec3 vDir;
void main(){
  vUv = uv; vColor = aColor; vSeed = aSeed;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vec3 toCam = wp.xyz - cameraPosition;
  vDist = length(toCam); vDir = toCam / vDist;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const neonFragment = /* glsl */ `
${GLSL_COMMON}
varying vec2 vUv;
varying vec3 vColor;
varying float vSeed;
varying float vDist;
varying vec3 vDir;
void main(){
  // quad is 2.2x the sign: sign occupies the middle, the rest is halo
  vec2 q = (vUv - 0.5) * 2.2;
  vec2 a = abs(q);
  float box = max(a.x, a.y);
  float inside = step(box, 1.0);
  float frame = inside * smoothstep(0.78, 0.86, box);
  vec2 cell = floor(vec2(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5) * vec2(3.0, 9.0));
  float glyph = inside * step(box, 0.78) * step(0.42, hash21(cell + vSeed));
  float order = hash11(vSeed * 3.3) * 0.9;
  float on = smoothstep(order, order + 0.08, uNeon);
  float flick = 1.0 - 0.8 * step(0.65, hash11(floor(uTime * 7.0) + vSeed)) * step(0.8, hash11(vSeed + 5.0));
  float halo = exp(-max(box - 1.0, 0.0) * 4.0) * (1.0 - inside) * 0.55;
  vec3 col = vColor * (frame * 1.6 + glyph * 1.15 + halo + inside * 0.10) * on * flick;
  float fogF = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);
  col *= (1.0 - fogF) * (1.0 - 0.6 * uDim);
  gl_FragColor = vec4(col, 1.0);
}`;

const roadVertex = /* glsl */ `
varying vec3 vWPos;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const roadFragment = /* glsl */ `
${GLSL_COMMON}
varying vec3 vWPos;
float stripes(float t){ return step(0.5, fract(t * 0.5)); }
float zebra(vec2 p){
  float inX = step(abs(p.x), 16.0);
  float inZ = step(abs(p.y), 16.0);
  float armZ = step(19.0, abs(p.y)) * step(abs(p.y), 27.0) * inX * stripes(p.x);
  float armX = step(19.0, abs(p.x)) * step(abs(p.x), 27.0) * inZ * stripes(p.y);
  vec2 d1 = vec2(p.x + p.y, p.y - p.x) * 0.70710678;
  float diag1 = step(abs(d1.y), 3.2) * step(abs(p.x), 16.0) * step(abs(p.y), 16.0) * stripes(d1.y * 1.0 + 0.0);
  float diag2 = step(abs(d1.x), 3.2) * step(abs(p.x), 16.0) * step(abs(p.y), 16.0) * stripes(d1.x);
  return max(max(armZ, armX), max(diag1, diag2));
}
void main(){
  vec3 toCam = cameraPosition - vWPos;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec2 p = vWPos.xz;
  vec2 q = abs(mod(p + ${(PITCH / 2).toFixed(1)}, ${PITCH.toFixed(1)}) - ${(PITCH / 2).toFixed(1)});
  float street = step(min(q.x, q.y), 16.0);
  float wetN = fbm(p * vec2(0.07, 0.025) + 3.0);
  float wet = smoothstep(0.28, 0.7, wetN);
  vec3 asphalt = mix(vec3(0.020, 0.022, 0.030), vec3(0.030, 0.026, 0.032), wetN);
  asphalt = mix(vec3(0.012, 0.013, 0.018), asphalt, street);
  float paint = zebra(p);
  // dashed centre lines
  float cl = step(abs(p.x), 0.18) * step(30.0, abs(p.y)) * step(0.5, fract(p.y / 12.0))
           + step(abs(p.y), 0.18) * step(30.0, abs(p.x)) * step(0.5, fract(p.x / 12.0));
  paint = max(paint, min(cl, 1.0) * 0.8) * street;
  vec3 col = asphalt + paint * vec3(0.42, 0.40, 0.38) * (0.35 + 0.4 * (1.0 - wet));
  // wet reflection of the haze and the moon
  vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));
  vec2 jit = vec2(fbm(p * 0.3), fbm(p * 0.3 + 9.0)) - 0.5;
  R = normalize(vec3(R.x + jit.x * 0.14 * wet, R.y, R.z + jit.y * 0.04 * wet));
  vec3 sky = hazeAt(vec3(R.x, abs(R.y), R.z)) * 0.8;
  float md = max(dot(vec3(R.x, abs(R.y), R.z), uMoonDir), 0.0);
  sky += uMoonColor * (smoothstep(0.972, 0.99, md) * 2.4 + pow(md, 30.0) * 0.5);
  float fres = 0.03 + 0.97 * pow(1.0 - clamp(V.y, 0.0, 1.0), 4.5);
  col = mix(col, sky, clamp(fres * (0.25 + 0.75 * wet) * mix(0.35, 1.0, street), 0.0, 0.95));
  // neon spill near the crossing
  float near = exp(-length(p) / 90.0);
  col += (vec3(0.0, 0.10, 0.13) * step(0.0, p.x) + vec3(0.14, 0.01, 0.05) * step(p.x, 0.0)) * near * 0.14 * wet * street;
  col = applyFog(col, dist, -V);
  col *= 1.0 - 0.5 * uDim;
  gl_FragColor = vec4(col, 1.0);
}`;

function makeBuildingMaterial() {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...worldUniforms },
    vertexShader: buildingVertex,
    fragmentShader: buildingFragment,
  });
  m.name = "Windows";
  return m;
}

function layerMesh(name: string, lots: Lot[], material: THREE.ShaderMaterial) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, lots.length));
  const seeds = new Float32Array(Math.max(1, lots.length));
  const m = new THREE.Matrix4();
  lots.forEach((l, i) => {
    m.compose(
      new THREE.Vector3(l.x, 0, l.z),
      new THREE.Quaternion(),
      new THREE.Vector3(l.w, l.h, l.d),
    );
    mesh.setMatrixAt(i, m);
    seeds[i] = l.seed;
  });
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  mesh.count = lots.length;
  mesh.frustumCulled = false;
  mesh.name = name;
  return mesh;
}

function buildTower(): THREE.Mesh {
  const H = 300;
  const geos: THREE.BufferGeometry[] = [];
  const red = new THREE.Color("#d4281c");
  const white = new THREE.Color("#e8e4dc");
  const addBar = (a: THREE.Vector3, b: THREE.Vector3, t: number) => {
    const len = a.distanceTo(b);
    const g = new THREE.BoxGeometry(t, len, t);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      b.clone().sub(a).normalize(),
    );
    g.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
    const band = Math.floor(mid.y / 22) % 2 === 0 ? red : white;
    const col = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < g.attributes.position.count; i++) band.toArray(col, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geos.push(g);
  };
  const half = (y: number) => 34 * (1 - Math.min(y / 260, 1)) ** 1.3 + 4;
  const levels = [0, 40, 80, 120, 160, 200, 240, 285];
  const corner = (y: number, k: number) => {
    const s = half(y);
    return new THREE.Vector3(k & 1 ? s : -s, y, k & 2 ? s : -s);
  };
  for (let l = 0; l < levels.length - 1; l++) {
    const y0 = levels[l];
    const y1 = levels[l + 1];
    for (let k = 0; k < 4; k++) addBar(corner(y0, k), corner(y1, k), 1.6);
    const pairs: [number, number][] = [
      [0, 1],
      [1, 3],
      [3, 2],
      [2, 0],
    ];
    for (const [a, b] of pairs) {
      addBar(corner(y1, a), corner(y1, b), 0.9);
      addBar(corner(y0, a), corner(y1, b), 0.5);
    }
  }
  // observation deck and mast
  const deck = new THREE.BoxGeometry(34, 8, 34);
  deck.translate(0, 150, 0);
  const dc = new Float32Array(deck.attributes.position.count * 3);
  for (let i = 0; i < dc.length / 3; i++) white.toArray(dc, i * 3);
  deck.setAttribute("color", new THREE.BufferAttribute(dc, 3));
  geos.push(deck);
  addBar(new THREE.Vector3(0, 280, 0), new THREE.Vector3(0, H + 30, 0), 1.2);
  const merged = mergeGeometries(
    geos.map((g) => g.toNonIndexed()),
    false,
  );
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...worldUniforms },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec3 vColor; varying vec3 vWPos; varying vec3 vN;
      void main(){ vColor = color; vN = normal; vec4 wp = modelMatrix * vec4(position,1.0); vWPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMON}
      varying vec3 vColor; varying vec3 vWPos; varying vec3 vN;
      void main(){
        vec3 toCam = cameraPosition - vWPos; float dist = length(toCam);
        float blink = 0.55 + 0.45 * step(0.5, fract(uTime * 0.7));
        vec3 col = vColor * (0.10 + 0.5 * uNeon) * (0.55 + 0.45 * max(vN.y, 0.0) + 0.3 * smoothstep(0.0, 300.0, vWPos.y));
        col += vec3(1.0, 0.1, 0.1) * smoothstep(298.0, 312.0, vWPos.y) * 4.0 * blink;
        col = applyFog(col, dist, -toCam / dist);
        col *= 1.0 - 0.6 * uDim;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  mat.name = "TowerRed";
  const mesh = new THREE.Mesh(merged, mat);
  mesh.position.set(...WORLD.landmark.position);
  mesh.name = "Landmark";
  mesh.frustumCulled = false;
  return mesh;
}

export function buildCityPlaceholder(): THREE.Group {
  const { lots, signs } = layout();
  const root = new THREE.Group();
  root.name = "City";

  const far: Lot[] = [];
  const mid: Lot[] = [];
  const near: Lot[] = [];
  for (const l of lots) {
    const d = Math.hypot(l.x, l.z);
    (d > 430 ? far : d > 170 ? mid : near).push(l);
  }
  const material = makeBuildingMaterial();
  root.add(layerMesh("CityFar", far, material));
  root.add(layerMesh("CityMid", mid, material));
  root.add(layerMesh("CityNear", near, material));
  root.add(buildTower());

  // Neon: instanced sign quads (sign + halo in one quad)
  const nGeo = new THREE.PlaneGeometry(1, 1);
  const neonMat = new THREE.ShaderMaterial({
    uniforms: { ...worldUniforms },
    vertexShader: neonVertex,
    fragmentShader: neonFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  neonMat.name = "NeonCyan";
  const neon = new THREE.InstancedMesh(nGeo, neonMat, Math.max(1, signs.length));
  const colors = new Float32Array(signs.length * 3);
  const seeds = new Float32Array(signs.length);
  const m = new THREE.Matrix4();
  signs.forEach((s, i) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.rotY, 0));
    m.compose(s.pos, q, new THREE.Vector3(s.w * 2.2, s.h * 2.2, 1));
    neon.setMatrixAt(i, m);
    s.color.toArray(colors, i * 3);
    seeds[i] = s.seed;
  });
  nGeo.setAttribute("aColor", new THREE.InstancedBufferAttribute(colors, 3));
  nGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  neon.count = signs.length;
  neon.frustumCulled = false;
  neon.renderOrder = 2;
  neon.name = "Neon";
  root.add(neon);

  // Road
  const roadMat = new THREE.ShaderMaterial({
    uniforms: { ...worldUniforms },
    vertexShader: roadVertex,
    fragmentShader: roadFragment,
  });
  roadMat.name = "RoadWet";
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(7000, 7000).rotateX(-Math.PI / 2),
    roadMat,
  );
  road.position.set(0, 0, -700);
  road.name = "Road";
  road.frustumCulled = false;
  root.add(road);
  return root;
}
