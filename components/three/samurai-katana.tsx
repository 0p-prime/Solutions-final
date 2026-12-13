"use client";

import { useCallback } from "react";
import { createPortal } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { SAMURAI_MOTION_URL } from "@/lib/intro/assets";
import { setEnvStrength } from "@/lib/intro/env";
import { Asset } from "./Asset";

/**
 * The samurai's motion: clips Idle_Wind, Standoff, Draw and Sheathe on the samurai_v2 rig plus
 * two control bones under the pelvis, SwordCtrl (the blade assembly) and SayaCtrl (the
 * scabbard). Authored by scripts/blender/samurai_v2_anim.py: the hands are posed from the
 * sword's path, so the blade can only leave and enter through the scabbard mouth. Suspends
 * until loaded (preloaded with the samurai); no meshes, so no meshopt decoder.
 */
export function useSamuraiMotion() {
  return useGLTF(SAMURAI_MOTION_URL, false, false);
}

export interface KatanaMounts {
  sword: THREE.Object3D;
  saya: THREE.Object3D;
}

const CTRL = { sword: "SwordCtrl", saya: "SayaCtrl" } as const;

/**
 * Adds SwordCtrl and SayaCtrl to the samurai's pelvis (rest pose from the motion GLB) so the
 * motion clips can drive them, and under each a mount that sits exactly on KatanaAttach at
 * rest: the katana model, laid out sheathed with its tsuba at the origin, goes on the mounts.
 * Call before binding the clips. Returns null when the model lacks the nodes.
 */
export function mountKatana(
  root: THREE.Object3D,
  motion: THREE.Object3D,
): KatanaMounts | null {
  const pelvis = root.getObjectByName("pelvis");
  const attach = root.getObjectByName("KatanaAttach");
  if (!pelvis || !attach || attach.parent !== pelvis) return null;
  attach.updateMatrix();
  const mount = (name: string): THREE.Object3D | null => {
    const src = motion.getObjectByName(name);
    if (!src) return null;
    let ctrl = pelvis.children.find((c) => c.name === name);
    if (!ctrl) {
      ctrl = new THREE.Object3D();
      ctrl.name = name;
      pelvis.add(ctrl);
    }
    ctrl.position.copy(src.position);
    ctrl.quaternion.copy(src.quaternion);
    ctrl.scale.set(1, 1, 1);
    ctrl.updateMatrix();
    let m = ctrl.children.find((c) => c.name === `${name}Mount`);
    if (!m) {
      m = new THREE.Object3D();
      m.name = `${name}Mount`;
      ctrl.add(m);
    }
    // the control bones carry the katana's own frame: +Y along the blade, +X the edge
    m.position.set(0, 0, 0);
    m.quaternion.identity();
    return m;
  };
  const sword = mount(CTRL.sword);
  const saya = mount(CTRL.saya);
  return sword && saya ? { sword, saya } : null;
}

/**
 * Lay a katana_v2 clone out sheathed (its node rest pose has the blade drawn: the sheathed
 * layout is frame 0 of its own Draw clip), shift it so the tsuba sits on the mount, and show one
 * part of it: the blade assembly (blade, habaki, tsuba, handle, pommel) or the scabbard.
 */
function prepareKatana(
  root: THREE.Object3D,
  clips: THREE.AnimationClip[],
  part: "sword" | "saya",
  env: number,
) {
  const draw = clips.find((c) => c.name === "Draw");
  draw?.tracks.forEach((t) => {
    const [node, prop] = t.name.split(".");
    const o = root.getObjectByName(node);
    if (!o) return;
    if (prop === "position") o.position.fromArray(t.values, 0);
    else if (prop === "quaternion") o.quaternion.fromArray(t.values, 0);
    else if (prop === "scale") o.scale.fromArray(t.values, 0);
  });
  const tsuba = root.getObjectByName("Tsuba");
  if (tsuba) {
    tsuba.updateMatrix();
    tsuba.matrix.clone().invert().decompose(root.position, root.quaternion, root.scale);
  }
  root.children.forEach((c) => {
    const isSaya = c.name === "Sheath";
    c.visible = part === "saya" ? isSaya : !isSaya;
  });
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.frustumCulled = false;
    if (env > 0) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => setEnvStrength(mat, env));
    }
  });
}

/** The katana in two pieces, the sword on SwordCtrl and the scabbard on SayaCtrl. */
export function SamuraiKatana({
  mounts,
  env = 0,
}: {
  mounts: KatanaMounts;
  env?: number;
}) {
  const onSword = useCallback(
    (r: THREE.Object3D, c: THREE.AnimationClip[]) => prepareKatana(r, c, "sword", env),
    [env],
  );
  const onSaya = useCallback(
    (r: THREE.Object3D, c: THREE.AnimationClip[]) => prepareKatana(r, c, "saya", env),
    [env],
  );
  return (
    <>
      {createPortal(<Asset asset="katana" onReady={onSword} />, mounts.sword)}
      {createPortal(<Asset asset="katana" onReady={onSaya} />, mounts.saya)}
    </>
  );
}
