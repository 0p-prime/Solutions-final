import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Stand-in for katana.glb: ~1.0 m total, origin at the tsuba centre, blade along +Y, edge on
 * +X. Nodes Blade, Habaki, Tsuba, Handle, Pommel, Sheath; materials KatanaSteel, KatanaEdge,
 * KatanaGold, KatanaWrap, KatanaLacquer.
 */
export function buildKatanaPlaceholder(): THREE.Group {
  const root = new THREE.Group();
  root.name = "Katana";

  const steel = new THREE.MeshStandardMaterial({
    name: "KatanaSteel",
    color: "#8d95a0",
    metalness: 1,
    roughness: 0.25,
  });
  const edge = new THREE.MeshStandardMaterial({
    name: "KatanaEdge",
    color: "#dfe6ee",
    metalness: 1,
    roughness: 0.18,
    emissive: "#ffe9b0",
    emissiveIntensity: 0.18,
    side: THREE.DoubleSide,
  });
  const gold = new THREE.MeshStandardMaterial({
    name: "KatanaGold",
    color: "#c9a45c",
    metalness: 1,
    roughness: 0.3,
  });
  const wrap = new THREE.MeshStandardMaterial({
    name: "KatanaWrap",
    color: "#a30d27",
    metalness: 0,
    roughness: 0.75,
  });
  const lacquer = new THREE.MeshPhysicalMaterial({
    name: "KatanaLacquer",
    color: "#08090c",
    metalness: 0.1,
    roughness: 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });

  // Blade profile in XY: spine at x = 0, edge at x = +W, curved (sori) and a kissaki tip.
  const L = 0.7;
  const W = 0.031;
  const bladeShape = (w: number, x0: number) => {
    const s = new THREE.Shape();
    const curve = (y: number) => 0.012 * Math.pow(y / L, 2);
    s.moveTo(x0 + curve(0), 0);
    const n = 20;
    for (let i = 1; i <= n; i++) {
      const y = (i / n) * (L - 0.05);
      s.lineTo(x0 + curve(y), y);
    }
    s.lineTo(x0 + curve(L) + w * 0.55, L); // kissaki tip
    for (let i = n; i >= 0; i--) {
      const y = (i / n) * (L - 0.05);
      s.lineTo(x0 + curve(y) + w * (1 - 0.18 * (y / L)), y);
    }
    s.closePath();
    return s;
  };
  const body = new THREE.ExtrudeGeometry(bladeShape(W, -0.004), {
    depth: 0.0075,
    bevelEnabled: true,
    bevelSize: 0.0012,
    bevelThickness: 0.0012,
    bevelSegments: 1,
  });
  body.translate(0, 0, -0.00375);
  // temper-line strip along the edge
  const strip = new THREE.Shape();
  const n = 20;
  const curve = (y: number) => 0.012 * Math.pow(y / L, 2);
  for (let i = 0; i <= n; i++) {
    const y = 0.02 + (i / n) * (L - 0.1);
    const x = curve(y) + W * (0.72 - 0.15 * (y / L));
    if (i === 0) strip.moveTo(x, y);
    else strip.lineTo(x, y);
  }
  for (let i = n; i >= 0; i--) {
    const y = 0.02 + (i / n) * (L - 0.1);
    strip.lineTo(curve(y) + W * (1 - 0.18 * (y / L)) - 0.0004, y);
  }
  strip.closePath();
  const edgeGeo = new THREE.ShapeGeometry(strip);
  const edgeFront = edgeGeo.clone().translate(0, 0, 0.0052);
  const edgeBack = edgeGeo.clone().scale(1, 1, -1).translate(0, 0, -0.0052);
  // Blade mesh: groups [KatanaSteel, KatanaEdge]
  const bladeGeo = mergeGeometries(
    [body.toNonIndexed(), edgeFront.toNonIndexed(), edgeBack.toNonIndexed()],
    true,
  );
  // regroup: first geometry -> 0, others -> 1
  bladeGeo.clearGroups();
  const bodyCount = body.toNonIndexed().attributes.position.count;
  const total = bladeGeo.attributes.position.count;
  bladeGeo.addGroup(0, bodyCount, 0);
  bladeGeo.addGroup(bodyCount, total - bodyCount, 1);
  const blade = new THREE.Mesh(bladeGeo, [steel, edge]);
  blade.name = "Blade";
  blade.position.y = 0.012;
  root.add(blade);

  const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.034, 0.016), gold);
  habaki.position.set(0.012, 0.017, 0);
  habaki.name = "Habaki";
  root.add(habaki);

  // Tsuba: rounded square guard
  const tsubaShape = new THREE.Shape();
  const r = 0.042;
  const k = 0.7;
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const c = Math.cos(a);
    const s2 = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), k) * r;
    const y = Math.sign(s2) * Math.pow(Math.abs(s2), k) * r;
    if (i === 0) tsubaShape.moveTo(x, y);
    else tsubaShape.lineTo(x, y);
  }
  const tsubaGeo = new THREE.ExtrudeGeometry(tsubaShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelSize: 0.0015,
    bevelThickness: 0.0015,
    bevelSegments: 1,
  });
  tsubaGeo.rotateX(Math.PI / 2);
  const tsuba = new THREE.Mesh(tsubaGeo, gold);
  tsuba.position.set(0, -0.004, 0);
  tsuba.scale.set(1, 1, 0.78);
  tsuba.name = "Tsuba";
  root.add(tsuba);

  // Handle (tsuka): oval, red wrap, with raised bands
  const handleGeo = new THREE.CylinderGeometry(0.0155, 0.0155, 0.25, 14, 12);
  handleGeo.scale(0.82, 1, 1);
  const hp = handleGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const y = hp.getY(i);
    const bump = 1 + 0.07 * (Math.sin(y * 150) > 0.35 ? 1 : 0);
    hp.setX(i, hp.getX(i) * bump);
    hp.setZ(i, hp.getZ(i) * bump);
  }
  handleGeo.computeVertexNormals();
  const handle = new THREE.Mesh(handleGeo, wrap);
  handle.position.y = -0.14;
  handle.name = "Handle";
  root.add(handle);

  const pommel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0185, 0.0175, 0.022, 14),
    gold,
  );
  pommel.position.y = -0.275;
  pommel.scale.x = 0.85;
  pommel.name = "Pommel";
  root.add(pommel);

  // Sheath: black lacquer, curved, sits over the blade
  const sShape = new THREE.Shape();
  const sL = 0.72;
  const sw = 0.026;
  const sc = (y: number) => 0.012 * Math.pow(y / L, 2);
  const m = 22;
  sShape.moveTo(-0.014 + sc(0), 0);
  for (let i = 1; i <= m; i++) {
    const y = (i / m) * sL;
    sShape.lineTo(-0.012 + sc(y), y);
  }
  for (let i = m; i >= 0; i--) {
    const y = (i / m) * sL;
    sShape.lineTo(sw + sc(y), y);
  }
  sShape.closePath();
  const sheathGeo = new THREE.ExtrudeGeometry(sShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    bevelSegments: 3,
  });
  sheathGeo.translate(0, 0, -0.009);
  const sheath = new THREE.Mesh(sheathGeo, lacquer);
  sheath.position.y = 0.03;
  sheath.name = "Sheath";
  root.add(sheath);
  return root;
}
