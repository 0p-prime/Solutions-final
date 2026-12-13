import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Stand-in for samurai.glb: faceless silhouette, ~1.8 m tall, feet at y=0, facing +Z, hand on
 * the sheathed sword at the left hip. Node `Samurai`, material `SamuraiCloth`.
 */
export function buildSamuraiPlaceholder(): THREE.Group {
  const root = new THREE.Group();
  root.name = "SamuraiRoot";
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1),
    );
    const c = g.clone().applyMatrix4(m);
    parts.push(c.index ? c.toNonIndexed() : c);
  };
  // hakama (wide trousers) as a flared frustum, tapering at the waist
  add(new THREE.CylinderGeometry(0.2, 0.34, 0.92, 14, 1), 0, 0.5, 0);
  // legs/feet hint
  add(new THREE.BoxGeometry(0.16, 0.06, 0.28), -0.13, 0.03, 0.03);
  add(new THREE.BoxGeometry(0.16, 0.06, 0.28), 0.13, 0.03, 0.03);
  // torso (kimono top)
  add(new THREE.CylinderGeometry(0.22, 0.2, 0.5, 14), 0, 1.2, 0);
  // shoulders + arms
  add(new THREE.CylinderGeometry(0.07, 0.06, 0.55, 8), -0.3, 1.18, 0.05, 0.25, 0, 0.18);
  add(new THREE.CylinderGeometry(0.07, 0.06, 0.5, 8), 0.28, 1.2, 0.12, 0.9, 0, -0.35);
  // neck + head with topknot, wide kasa hat
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), 0, 1.5, 0);
  add(new THREE.SphereGeometry(0.1, 12, 10), 0, 1.6, 0);
  add(new THREE.ConeGeometry(0.34, 0.16, 20, 1, true), 0, 1.72, 0);
  // sash (obi) and sheathed sword at the left hip pointing back-left
  add(new THREE.BoxGeometry(0.42, 0.08, 0.28), 0, 0.97, 0.0);
  add(new THREE.BoxGeometry(0.035, 0.035, 0.95), -0.27, 0.95, -0.28, -0.25, 0, 0.1);
  add(new THREE.BoxGeometry(0.05, 0.05, 0.2), -0.27, 0.99, 0.2, -0.25, 0, 0.1);
  // short cloak flap at the back for a more readable silhouette
  add(new THREE.PlaneGeometry(0.5, 0.7), 0, 1.05, -0.22, 0.12, 0, 0);

  const geo = mergeGeometries(parts, false);
  const mat = new THREE.MeshStandardMaterial({
    name: "SamuraiCloth",
    color: "#07080b",
    roughness: 0.9,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "Samurai";
  root.add(mesh);
  return root;
}
