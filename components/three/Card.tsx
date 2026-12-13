/* eslint-disable react-hooks/immutability -- R3F: three.js objects and uniforms are mutated per frame in useFrame, by design */
"use client";

import { useCallback, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WORLD } from "@/lib/intro/assets";
import { frame } from "@/lib/intro/frame";
import { CUT_ANGLE, easeOut3, lerp, seg, smoothSeg } from "@/lib/intro/timeline";
import { GLSL_COMMON, worldUniforms } from "@/lib/intro/world";
import { Asset } from "./Asset";
import { makeCardTextures } from "./placeholders/card";

const glowVertex = /* glsl */ `
varying vec2 vP;
void main(){
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const glowFragment = /* glsl */ `
${GLSL_COMMON}
varying vec2 vP;
uniform float uAmt;
uniform float uGap;
uniform vec2 uDir;
void main(){
  vec2 n = vec2(-uDir.y, uDir.x);
  float v = abs(dot(vP, n));
  float u = dot(vP, uDir);
  // only along the cut inside the card, a hot hairline on each cut edge and a short halo
  float along = smoothstep(2.15, 1.6, abs(u));
  float edge = abs(v - uGap);
  float core = smoothstep(0.03, 0.0, edge);
  float glow = exp(-edge * 14.0);
  vec3 hot = mix(vec3(0.9, 0.08, 0.05), vec3(1.0, 0.72, 0.5), core);
  vec3 col = hot * (core * 1.6 + glow * 0.45) * along * uAmt;
  float flick = 0.92 + 0.08 * sin(uTime * 40.0);
  gl_FragColor = vec4(col * flick, 1.0);
}`;

/**
 * The giant playing card (CardLeft / CardRight). Descends in front of the moon, rotates from
 * the seal to the face, then splits along the cut when the slash lands; a hot red glow fills
 * the gap.
 */
export function Card() {
  const group = useRef<THREE.Group>(null);
  const left = useRef<THREE.Object3D | null>(null);
  const right = useRef<THREE.Object3D | null>(null);
  const leftBase = useRef(new THREE.Vector3());
  const rightBase = useRef(new THREE.Vector3());
  const textures = useRef<ReturnType<typeof makeCardTextures> | null>(null);
  const world = useMemo(() => new THREE.Vector3(), []);
  const normal = useMemo(
    () => new THREE.Vector2(-Math.sin(CUT_ANGLE), Math.cos(CUT_ANGLE)),
    [],
  );
  const dir = useMemo(
    () => new THREE.Vector2(Math.cos(CUT_ANGLE), Math.sin(CUT_ANGLE)),
    [],
  );

  const glowMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...worldUniforms,
          uAmt: { value: 0 },
          uGap: { value: 0 },
          uDir: { value: new THREE.Vector2(Math.cos(CUT_ANGLE), Math.sin(CUT_ANGLE)) },
        },
        vertexShader: glowVertex,
        fragmentShader: glowFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  const onReady = useCallback((root: THREE.Object3D) => {
    left.current = root.getObjectByName("CardLeft") ?? null;
    right.current = root.getObjectByName("CardRight") ?? null;
    const mats = new Set<THREE.MeshStandardMaterial>();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) =>
        mats.add(x as THREE.MeshStandardMaterial),
      );
    });
    // Only draw the face and seal in code if the GLB (or placeholder) arrives without maps.
    // The GLB ships without UVs: project card space (x,y) onto 0-1 so face and seal line up
    // across the cut. The back is mirrored so the art reads correctly after the flip.
    // Vertices are quantized: the node's scale and offset bring them back to card metres,
    // so project through the mesh's local matrix (relative to the card root).
    root.updateMatrixWorld(true);
    const toCard = new THREE.Matrix4();
    const inv = root.matrixWorld.clone().invert();
    const v = new THREE.Vector3();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.geometry.attributes.uv) return;
      toCard.multiplyMatrices(inv, m.matrixWorld);
      const pos = m.geometry.attributes.position;
      const back = (m.material as THREE.Material).name === "CardBack";
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(toCard);
        const u = (v.x + 1.25) / 2.5;
        uv[i * 2] = back ? 1 - u : u;
        uv[i * 2 + 1] = (v.y + 1.75) / 3.5;
      }
      m.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    });
    // each half carries its own offset from the card centre; the split adds to it
    if (left.current) leftBase.current.copy(left.current.position);
    if (right.current) rightBase.current.copy(right.current.position);
    const needs = [...mats].some(
      (m) => (m.name === "CardFront" || m.name === "CardBack") && !m.map,
    );
    if (needs) {
      textures.current ??= makeCardTextures();
      for (const m of mats) {
        const t =
          m.name === "CardFront"
            ? textures.current.front
            : m.name === "CardBack"
              ? textures.current.back
              : null;
        if (t) {
          m.map = t;
          m.color.set("#ffffff");
          m.needsUpdate = true;
        }
      }
    }
    for (const m of mats) {
      if (m.name === "CardFront" || m.name === "CardBack") {
        // the moon is behind the card: keep the face readable with a gentle self-glow
        m.emissiveMap = m.map;
        m.emissive = new THREE.Color("#ffffff");
        m.emissiveIntensity = 0.42;
        m.needsUpdate = true;
      }
    }
  }, []);

  useFrame(({ camera }) => {
    const g = group.current;
    if (!g) return;
    const p = frame.p;
    const base = WORLD.card.position;
    const descend = easeOut3(seg(p, 0.29, 0.42));
    g.visible = p > 0.285;
    g.scale.setScalar(WORLD.card.scale);
    const sway = Math.sin(frame.time * 0.35);
    g.position.set(
      base[0],
      lerp(base[1] + 110, base[1], descend) + Math.sin(frame.time * 0.5) * 0.35,
      base[2],
    );
    g.rotation.y =
      lerp(Math.PI, 0, smoothSeg(p, 0.3, 0.45)) + sway * 0.035 * (1 - frame.split);
    g.rotation.z = (1 - descend) * 0.35 + sway * 0.012;
    g.rotation.x = Math.sin(frame.time * 0.27) * 0.015;

    // The cut: the halves shear along the blade line (top half slides down it, bottom half
    // drops), a thin hot seam between them; then they part slowly to frame the title.
    const s = frame.split;
    const part = smoothSeg(p, 0.76, 0.9);
    const chapterAway = smoothSeg(frame.x, 0, 2.2);
    const d = s * 0.14 + part * 1.5 + chapterAway * 2.2;
    const slide = s * 0.5;
    const push = s * 0.3 + chapterAway * 3;
    if (left.current) {
      left.current.position
        .set(normal.x * d - dir.x * slide, normal.y * d - dir.y * slide, push * 0.5)
        .add(leftBase.current);
      left.current.rotation.z = 0.05 * s + 0.06 * part + chapterAway * 0.12;
    }
    if (right.current) {
      right.current.position
        .set(
          -normal.x * d + dir.x * slide * 0.4,
          -normal.y * d + dir.y * slide * 0.4 - s * 0.28,
          -push,
        )
        .add(rightBase.current);
      right.current.rotation.z = -0.07 * s - 0.05 * part - chapterAway * 0.1;
    }
    glowMat.uniforms.uAmt.value =
      smoothSeg(p, 0.69, 0.71) * (1 - smoothSeg(p, 0.78, 0.9)) * (1 - chapterAway);
    glowMat.uniforms.uGap.value = Math.max(0.0, d - 0.01);

    // card centre in aspect-corrected NDC for the slash
    g.getWorldPosition(world);
    world.project(camera);
    frame.cardNdc.x = world.x * frame.aspect;
    frame.cardNdc.y = world.y;
  });

  return (
    <>
      <group ref={group} visible={false}>
        <Asset asset="card" onReady={onReady} />
        <mesh
          material={glowMat}
          position={[0, 0, -0.08]}
          frustumCulled={false}
          renderOrder={4}
        >
          <planeGeometry args={[9, 9]} />
        </mesh>
      </group>
      <GapLight card={group} />
    </>
  );
}

/**
 * Red light in the gap, pulses with the split. Kept outside the card group (which is hidden
 * until the card arrives) and follows it: a light that turns visible changes the scene's
 * light count, which recompiles every material mid-scroll.
 */
function GapLight({ card }: { card: React.RefObject<THREE.Group | null> }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(() => {
    const l = ref.current;
    const g = card.current;
    if (!l || !g) return;
    l.position.set(0, 0, 0.8);
    g.localToWorld(l.position);
    l.intensity = g.visible
      ? frame.split *
        (1 - smoothSeg(frame.p, 0.78, 0.9)) *
        45 *
        (0.85 + 0.15 * Math.sin(frame.time * 8))
      : 0;
  });
  return (
    <pointLight
      ref={ref}
      position={[0, 0, 0.8]}
      color="#ff2a1a"
      intensity={0}
      distance={90}
      decay={2}
    />
  );
}
