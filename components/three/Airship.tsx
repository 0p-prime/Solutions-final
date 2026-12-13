/* eslint-disable react-hooks/immutability -- R3F: three.js objects and uniforms are mutated per frame in useFrame, by design */
"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WORLD } from "@/lib/intro/assets";
import { frame } from "@/lib/intro/frame";
import { keyed, lerp } from "@/lib/intro/timeline";
import { Asset } from "./Asset";

export interface VisaPanelData {
  /** ISO date the visa expires / the game starts, or null while dates are still a placeholder. */
  target: string | null;
  /** Mono label read from data/site.json (never hard-coded here). */
  label: string;
}

const PW = 2048;
const PH = 432;

function drawPanel(ctx: CanvasRenderingContext2D, data: VisaPanelData, now: number) {
  ctx.fillStyle = "#05080b";
  ctx.fillRect(0, 0, PW, PH);
  // scanlines
  ctx.fillStyle = "rgba(62,230,240,0.05)";
  for (let y = 0; y < PH; y += 6) ctx.fillRect(0, y, PW, 2);
  ctx.strokeStyle = "#3ee6f0";
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, PW - 28, PH - 28);
  ctx.fillStyle = "#3ee6f0";
  ctx.textBaseline = "middle";
  ctx.font = "600 64px ui-monospace, Consolas, 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText("BORDERLAND", 64, 86);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ff3d7f";
  ctx.fillText("● REC", PW - 64, 86);
  ctx.fillStyle = "#edeae3";
  ctx.textAlign = "center";
  if (data.target) {
    const left = Math.max(0, Math.floor((new Date(data.target).getTime() - now) / 1000));
    const d = Math.floor(left / 86400);
    const h = Math.floor((left % 86400) / 3600);
    const m = Math.floor((left % 3600) / 60);
    const s = left % 60;
    const pad = (n: number) => String(n).padStart(2, "0");
    ctx.font = "700 230px ui-monospace, Consolas, 'Courier New', monospace";
    ctx.fillText(`${pad(d)}:${pad(h)}:${pad(m)}:${pad(s)}`, PW / 2, PH / 2 + 40);
  } else {
    ctx.font = "700 150px ui-monospace, Consolas, 'Courier New', monospace";
    ctx.fillText(data.label.toUpperCase(), PW / 2, PH / 2 + 10);
    ctx.font = "500 64px ui-monospace, Consolas, 'Courier New', monospace";
    ctx.fillStyle = "#c8102e";
    ctx.fillText("GAME START SOON", PW / 2, PH - 78);
  }
}

/** The airship drifting over the city; its Panel shows the visa countdown (CanvasTexture). */
export function Airship({ visa }: { visa: VisaPanelData }) {
  const group = useRef<THREE.Group>(null);
  const tex = useMemo(() => {
    const cv = document.createElement("canvas");
    cv.width = PW;
    cv.height = PH;
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);
  const lightMats = useRef<THREE.MeshStandardMaterial[]>([]);
  const last = useRef(0);

  useEffect(() => () => tex.dispose(), [tex]);
  useEffect(() => {
    const ctx = (tex.image as HTMLCanvasElement).getContext("2d");
    if (ctx) drawPanel(ctx, visa, Date.now());
    tex.needsUpdate = true;
  }, [tex, visa]);

  const onReady = useCallback(
    (root: THREE.Object3D) => {
      lightMats.current = [];
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const m = mesh.material as THREE.MeshStandardMaterial;
        if (m.name === "AirshipPanel") {
          m.map = tex;
          m.emissiveMap = tex;
          m.emissive = new THREE.Color("#ffffff");
          m.emissiveIntensity = 1.5;
          m.needsUpdate = true;
        } else if (m.name === "AirshipLights") {
          lightMats.current.push(m);
        }
      });
    },
    [tex],
  );

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const { from, to, beyond } = WORLD.airship;
    // 0 -> 1 across the intro, then it keeps drifting off during the chapters
    const t =
      keyed(frame.p, [
        [0, -0.05],
        [0.08, 0.02],
        [0.78, 0.98],
        [1, 1.08],
      ]) +
      frame.x * 0.05;
    const a = Math.min(t, 1);
    const b = Math.max(t - 1, 0) * 3;
    g.position.set(
      lerp(lerp(from[0], to[0], a), beyond[0], b),
      lerp(lerp(from[1], to[1], a), beyond[1], b) + Math.sin(frame.time * 0.25) * 2.5,
      lerp(lerp(from[2], to[2], a), beyond[2], b),
    );
    g.rotation.y = -0.07 + Math.sin(frame.time * 0.12) * 0.02; // turn the panel a touch toward camera
    g.rotation.z = Math.sin(frame.time * 0.3) * 0.012;
    // blink nav lights, refresh the panel once a second
    const k = 0.35 + 0.65 * (Math.sin(clock.elapsedTime * 3) > 0 ? 1 : 0.1);
    for (const m of lightMats.current) m.emissiveIntensity = 3 * k;
    if (visa.target && clock.elapsedTime - last.current > 1) {
      last.current = clock.elapsedTime;
      const ctx = (tex.image as HTMLCanvasElement).getContext("2d");
      if (ctx) drawPanel(ctx, visa, Date.now());
      tex.needsUpdate = true;
    }
  });

  return (
    <group ref={group}>
      <Asset asset="airship" onReady={onReady} />
    </group>
  );
}
