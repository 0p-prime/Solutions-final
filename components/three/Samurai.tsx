"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { createPortal, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WORLD } from "@/lib/intro/assets";
import { setEnvStrength } from "@/lib/intro/env";
import { frame } from "@/lib/intro/frame";
import { seg, smoothSeg } from "@/lib/intro/timeline";
import { Asset } from "./Asset";

/** Camera distance (m) below which each LOD is used; beyond the last, LOD2. */
const LOD_DIST = [14, 40];

interface Rig {
  mixer: THREE.AnimationMixer;
  idle?: THREE.AnimationAction;
  standoff?: THREE.AnimationAction;
  draw?: THREE.AnimationAction;
  lods: THREE.Object3D[];
}

interface SwordRig {
  mixer: THREE.AnimationMixer;
  draw?: THREE.AnimationAction;
}

function scrubbed(mixer: THREE.AnimationMixer, clip?: THREE.AnimationClip) {
  if (!clip) return undefined;
  const a = mixer.clipAction(clip);
  a.setLoop(THREE.LoopOnce, 1);
  a.clampWhenFinished = true;
  a.play();
  a.paused = true;
  return a;
}

/**
 * The armoured samurai at the centre of the crossing, facing the camera (+Z), back-lit by the
 * moon. Idle in the wind, settles into the standoff stance, then draws in step with the
 * hero katana (clip time scrubbed by scroll). Carries katana_v2 on `KatanaAttach` (tsuba).
 */
export function Samurai() {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const rim = useRef<THREE.PointLight>(null);
  const fill = useRef<THREE.PointLight>(null);
  const rig = useRef<Rig | null>(null);
  const sword = useRef<SwordRig | null>(null);
  const [attach, setAttach] = useState<THREE.Object3D | null>(null);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  const onReady = useCallback((root: THREE.Object3D, clips: THREE.AnimationClip[]) => {
    const mixer = new THREE.AnimationMixer(root);
    const clip = (n: string) => clips.find((c) => c.name === n);
    const loop = (c?: THREE.AnimationClip) => {
      if (!c) return undefined;
      const a = mixer.clipAction(c);
      a.play();
      return a;
    };
    const lods = ["Samurai_LOD0", "Samurai_LOD1", "Samurai_LOD2"]
      .map((n) => root.getObjectByName(n))
      .filter((o): o is THREE.Object3D => !!o);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      // skinned bounds are the bind pose; the figure is small, never worth culling
      m.frustumCulled = false;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) =>
        setEnvStrength(mat, mat.name === "Samurai_Armour" ? 1.0 : 0.5),
      );
    });
    rig.current = {
      mixer,
      idle: loop(clip("Idle_Wind")),
      standoff: loop(clip("Standoff")),
      draw: scrubbed(mixer, clip("Draw")),
      lods,
    };
    setAttach(root.getObjectByName("KatanaAttach") ?? null);
  }, []);

  /** The katana rests sheathed with its tsuba off the origin: shift it so the tsuba sits on the attach. */
  const onSwordReady = useCallback(
    (root: THREE.Object3D, clips: THREE.AnimationClip[]) => {
      const tsuba = root.getObjectByName("Tsuba");
      if (tsuba) {
        tsuba.updateMatrix();
        tsuba.matrix
          .clone()
          .invert()
          .decompose(root.position, root.quaternion, root.scale);
      }
      const mixer = new THREE.AnimationMixer(root);
      sword.current = {
        mixer,
        draw: scrubbed(
          mixer,
          clips.find((c) => c.name === "Draw"),
        ),
      };
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.frustumCulled = false;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => setEnvStrength(mat, 1.2));
      });
    },
    [],
  );

  useFrame(({ camera }, dtRaw) => {
    const g = group.current;
    const b = body.current;
    if (!g || !b) return;
    const p = frame.p;
    // visible once the camera nears street level. Only the body is hidden: the rim lights
    // stay in the scene at zero intensity, since a light appearing changes the light count
    // and recompiles every material mid-scroll.
    b.visible = p > 0.25;
    const lit = b.visible ? 1 : 0;
    if (rim.current) rim.current.intensity = 7 * lit;
    if (fill.current) fill.current.intensity = 3 * lit;
    if (!b.visible) return;

    const r = rig.current;
    if (!r) return;
    // standoff settles in before the draw; the draw follows the hero katana's draw beat
    const ws = smoothSeg(p, 0.4, 0.48);
    const wd = smoothSeg(p, 0.56, 0.6);
    const drawT = seg(p, 0.58, 0.68);
    r.idle?.setEffectiveWeight((1 - ws) * (1 - wd));
    r.standoff?.setEffectiveWeight(ws * (1 - wd));
    if (r.draw) {
      r.draw.setEffectiveWeight(wd);
      r.draw.time = drawT * r.draw.getClip().duration;
    }
    r.mixer.update(Math.min(dtRaw, 0.05) * frame.timeScale * (0.6 + 0.4 * frame.wind));

    const sw = sword.current;
    if (sw?.draw) {
      sw.draw.time = drawT * sw.draw.getClip().duration;
      sw.mixer.update(0);
    }

    // LOD by camera distance
    const d = camera.position.distanceTo(g.getWorldPosition(tmp));
    const lod = d < LOD_DIST[0] ? 0 : d < LOD_DIST[1] ? 1 : 2;
    r.lods.forEach((o, i) => (o.visible = i === Math.min(lod, r.lods.length - 1)));
  });

  return (
    <group ref={group} position={WORLD.samurai.position}>
      <group ref={body}>
        <Asset asset="samurai" onReady={onReady} />
        {attach && createPortal(<Asset asset="katana" onReady={onSwordReady} />, attach)}
      </group>
      {/* moon-colour rim from behind the figure */}
      <pointLight
        ref={rim}
        position={[0, 1.3, -3.2]}
        color="#ff5a2a"
        intensity={7}
        distance={14}
        decay={2}
      />
      <pointLight
        ref={fill}
        position={[-2.6, 2.2, -1.5]}
        color="#c8102e"
        intensity={3}
        distance={10}
        decay={2}
      />
    </group>
  );
}
