import * as THREE from "three";

/**
 * Stand-in for airship.glb (asset contract): ~80 m long along +X, origin at the envelope
 * centre. Nodes Envelope, Fins, Gondola, Panel, Lights; materials AirshipSkin, AirshipTrim,
 * AirshipPanel, AirshipLights. The Panel faces +Z and has UV 0-1.
 */
export function buildAirshipPlaceholder(): THREE.Group {
  const root = new THREE.Group();
  root.name = "Airship";

  const skin = new THREE.MeshStandardMaterial({
    name: "AirshipSkin",
    color: "#4a5565",
    roughness: 0.55,
    metalness: 0.25,
  });
  const trim = new THREE.MeshStandardMaterial({
    name: "AirshipTrim",
    color: "#c9a45c",
    roughness: 0.35,
    metalness: 0.9,
  });
  const panel = new THREE.MeshStandardMaterial({
    name: "AirshipPanel",
    color: "#05080b",
    emissive: "#ffffff",
    emissiveIntensity: 1.6,
    roughness: 0.6,
  });
  const lights = new THREE.MeshStandardMaterial({
    name: "AirshipLights",
    color: "#200000",
    emissive: "#ff1a1a",
    emissiveIntensity: 3,
  });

  // Envelope: scaled sphere, 80 x 24 x 24 m
  const envGeo = new THREE.SphereGeometry(1, 48, 28);
  envGeo.scale(40, 12, 12);
  const envelope = new THREE.Mesh(envGeo, skin);
  envelope.name = "Envelope";
  root.add(envelope);

  // Gold trim: thin rings around the hull
  const trimGeos: THREE.BufferGeometry[] = [];
  for (const x of [-26, -10, 14, 30]) {
    const r = 12 * Math.sqrt(Math.max(0, 1 - (x / 40) ** 2));
    const ring = new THREE.TorusGeometry(r + 0.05, 0.28, 6, 40);
    ring.rotateY(Math.PI / 2);
    ring.translate(x, 0, 0);
    trimGeos.push(ring);
  }
  const trimMesh = new THREE.Group();
  trimMesh.name = "Trim";
  for (const g of trimGeos) trimMesh.add(new THREE.Mesh(g, trim));
  root.add(trimMesh);

  // Fins: four at the tail (-X)
  const fins = new THREE.Group();
  fins.name = "Fins";
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(14, 0);
  finShape.lineTo(5, 13);
  finShape.lineTo(0, 13);
  finShape.closePath();
  for (let i = 0; i < 4; i++) {
    const g = new THREE.ExtrudeGeometry(finShape, { depth: 0.6, bevelEnabled: false });
    g.translate(-14, 0, -0.3);
    // fin extends along +Y local, then rotate about X
    const m = new THREE.Mesh(g, skin);
    m.position.set(-27, 0, 0);
    m.rotation.x = (i * Math.PI) / 2;
    m.rotation.y = Math.PI; // sweep toward the tail
    m.position.x = -22;
    // push the fin to the hull surface
    m.translateY(6.5);
    fins.add(m);
  }
  root.add(fins);

  // Gondola
  const gondolaGeo = new THREE.BoxGeometry(18, 4.5, 5.5);
  gondolaGeo.translate(2, -14.5, 0);
  const gondola = new THREE.Mesh(gondolaGeo, skin);
  gondola.name = "Gondola";
  root.add(gondola);
  for (const x of [-4, 8]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4, 0.7), trim);
    strut.position.set(x, -10.6, 1.8);
    root.add(strut);
    const strut2 = strut.clone();
    strut2.position.z = -1.8;
    root.add(strut2);
  }

  // Panel: curved strip hugging the +Z side of the hull
  const pg = new THREE.PlaneGeometry(40, 8.5, 32, 4);
  const pos = pg.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = 12 * Math.sqrt(Math.max(0, 1 - ((x + 2) / 40) ** 2));
    pos.setZ(i, Math.sqrt(Math.max(r * r - y * y, 0)) + 0.18);
  }
  pg.translate(2, 0.5, 0);
  pg.computeVertexNormals();
  const panelMesh = new THREE.Mesh(pg, panel);
  panelMesh.name = "Panel";
  root.add(panelMesh);

  // Nav lights (red): tail, nose, gondola
  const lightGeo = new THREE.SphereGeometry(0.7, 8, 6);
  const lightsGroup = new THREE.Group();
  lightsGroup.name = "Lights";
  for (const [x, y, z] of [
    [-38, 0.5, 0],
    [39, 0, 0],
    [-30, 9, 0],
    [-30, -9, 0],
    [11.5, -14.5, 0],
    [-7.5, -14.5, 0],
  ] as [number, number, number][]) {
    const l = new THREE.Mesh(lightGeo, lights);
    l.position.set(x, y, z);
    lightsGroup.add(l);
  }
  root.add(lightsGroup);
  return root;
}
