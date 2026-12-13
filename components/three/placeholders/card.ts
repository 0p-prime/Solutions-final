import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Stand-in for card.glb: 2.5 x 3.5 m, 0.02 m thick, rounded corners, pre-split along the
 * diagonal (-1.25,-0.9) -> (1.25,0.9). Nodes CardLeft (upper-left half) and CardRight
 * (lower-right half), each with materials [CardFront, CardBack, CardEdge]. Front and back UVs
 * span 0-1 over the whole card so the halves line up across the cut.
 */
export const CARD_W = 2.5;
export const CARD_H = 3.5;
const T = 0.02;

type P = [number, number];

function roundedRect(): P[] {
  const pts: P[] = [];
  const r = 0.12;
  const hw = CARD_W / 2;
  const hh = CARD_H / 2;
  const corners: [number, number, number][] = [
    [hw - r, -hh + r, -Math.PI / 2],
    [hw - r, hh - r, 0],
    [-hw + r, hh - r, Math.PI / 2],
    [-hw + r, -hh + r, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

const A: P = [-1.25, -0.9];
const B: P = [1.25, 0.9];
const side = (p: P) => (B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0]); // >0: upper-left

function clip(poly: P[], keepPositive: boolean): P[] {
  const out: P[] = [];
  const sg = keepPositive ? 1 : -1;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = side(a) * sg;
    const db = side(b) * sg;
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function halfGeometry(poly: P[]): THREE.BufferGeometry {
  const shape = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, y)));
  const front = new THREE.ShapeGeometry(shape).toNonIndexed();
  const back = front.clone();
  const setUv = (g: THREE.BufferGeometry, mirror: boolean, z: number, nz: number) => {
    const pos = g.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    const nrm = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) + CARD_W / 2) / CARD_W;
      uv[i * 2] = mirror ? 1 - u : u;
      uv[i * 2 + 1] = (pos.getY(i) + CARD_H / 2) / CARD_H;
      pos.setZ(i, z);
      nrm[i * 3 + 2] = nz;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  };
  setUv(front, false, T / 2, 1);
  setUv(back, true, -T / 2, -1);
  // flip back-face winding
  const bp = back.attributes.position;
  for (let i = 0; i < bp.count; i += 3) {
    const x = bp.getX(i + 1);
    const y = bp.getY(i + 1);
    const z = bp.getZ(i + 1);
    bp.setXYZ(i + 1, bp.getX(i + 2), bp.getY(i + 2), bp.getZ(i + 2));
    bp.setXYZ(i + 2, x, y, z);
  }
  // edge wall
  const ep: number[] = [];
  const en: number[] = [];
  const eu: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = dy / len;
    const ny = -dx / len;
    const quad = [
      [a[0], a[1], -T / 2],
      [b[0], b[1], -T / 2],
      [b[0], b[1], T / 2],
      [a[0], a[1], -T / 2],
      [b[0], b[1], T / 2],
      [a[0], a[1], T / 2],
    ];
    for (const v of quad) {
      ep.push(v[0], v[1], v[2]);
      en.push(nx, ny, 0);
      eu.push(0.5, 0.5);
    }
  }
  const edge = new THREE.BufferGeometry();
  edge.setAttribute("position", new THREE.Float32BufferAttribute(ep, 3));
  edge.setAttribute("normal", new THREE.Float32BufferAttribute(en, 3));
  edge.setAttribute("uv", new THREE.Float32BufferAttribute(eu, 2));
  return mergeGeometries([front, back, edge], true);
}

/* ---------- textures drawn in code (original art: no franchise assets) ---------- */

function spadePath(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.bezierCurveTo(
    cx + s * 0.15,
    cy - s * 0.7,
    cx + s * 1.0,
    cy - s * 0.35,
    cx + s * 0.95,
    cy + s * 0.2,
  );
  ctx.bezierCurveTo(
    cx + s * 0.9,
    cy + s * 0.65,
    cx + s * 0.3,
    cy + s * 0.75,
    cx + s * 0.12,
    cy + s * 0.4,
  );
  ctx.quadraticCurveTo(cx + s * 0.12, cy + s * 0.8, cx + s * 0.38, cy + s * 1.0);
  ctx.lineTo(cx - s * 0.38, cy + s * 1.0);
  ctx.quadraticCurveTo(cx - s * 0.12, cy + s * 0.8, cx - s * 0.12, cy + s * 0.4);
  ctx.bezierCurveTo(
    cx - s * 0.3,
    cy + s * 0.75,
    cx - s * 0.9,
    cy + s * 0.65,
    cx - s * 0.95,
    cy + s * 0.2,
  );
  ctx.bezierCurveTo(cx - s * 1.0, cy - s * 0.35, cx - s * 0.15, cy - s * 0.7, cx, cy - s);
  ctx.closePath();
}

export function makeCardTextures(): {
  front: THREE.CanvasTexture;
  back: THREE.CanvasTexture;
} {
  const W = 1024;
  const H = 1434;
  const mk = (draw: (c: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const c = cv.getContext("2d")!;
    draw(c);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  const front = mk((c) => {
    c.fillStyle = "#12141a";
    c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 900);
    g.addColorStop(0, "rgba(200,16,46,0.22)");
    g.addColorStop(1, "rgba(0,0,0,0.5)");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = "#c9a45c";
    c.lineWidth = 6;
    c.strokeRect(56, 56, W - 112, H - 112);
    c.strokeStyle = "rgba(237,234,227,0.55)";
    c.lineWidth = 2;
    c.strokeRect(74, 74, W - 148, H - 148);
    // big spade
    c.fillStyle = "#edeae3";
    spadePath(c, W / 2, H / 2 + 10, 300);
    c.fill();
    // blade-line through the spade (red hairline), echoing the cut
    c.strokeStyle = "#c8102e";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(W / 2 - 420, H / 2 + 280);
    c.lineTo(W / 2 + 420, H / 2 - 260);
    c.stroke();
    // corner indices
    const corner = (x: number, y: number, flip: boolean) => {
      c.save();
      c.translate(x, y);
      if (flip) c.rotate(Math.PI);
      c.fillStyle = "#c9a45c";
      c.font = "700 150px Georgia, 'Times New Roman', serif";
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillText("A", 0, 0);
      spadePath(c, 0, 90, 52);
      c.fill();
      c.restore();
    };
    corner(150, 235, false);
    corner(W - 150, H - 235, true);
    // small red seal
    c.fillStyle = "#c8102e";
    c.beginPath();
    c.arc(W - 170, 190, 44, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#edeae3";
    c.font = "700 56px 'Noto Serif JP', 'Yu Mincho', serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("刃", W - 170, 194);
  });

  const back = mk((c) => {
    c.fillStyle = "#0b0c11";
    c.fillRect(0, 0, W, H);
    c.strokeStyle = "#c9a45c";
    c.lineWidth = 5;
    c.strokeRect(56, 56, W - 112, H - 112);
    c.lineWidth = 2;
    c.strokeRect(78, 78, W - 156, H - 156);
    // wave pattern (seigaiha-like arcs), original and subtle
    c.save();
    c.beginPath();
    c.rect(96, 96, W - 192, H - 192);
    c.clip();
    c.strokeStyle = "rgba(200,16,46,0.55)";
    c.lineWidth = 3;
    const r = 64;
    for (let row = 0; row < 24; row++) {
      for (let col = -1; col < 10; col++) {
        const cx = col * r * 2 + (row % 2 ? r : 0) + 40;
        const cy = row * r * 0.55 + 100;
        for (let k = 1; k <= 3; k++) {
          c.beginPath();
          c.arc(cx, cy, (r * k) / 3, Math.PI, 0);
          c.stroke();
        }
      }
    }
    c.restore();
    // seal
    const rg = c.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 260);
    rg.addColorStop(0, "#e0233f");
    rg.addColorStop(1, "#8b0a1f");
    c.fillStyle = "#0b0c11";
    c.beginPath();
    c.arc(W / 2, H / 2, 290, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#c9a45c";
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = rg;
    c.beginPath();
    c.arc(W / 2, H / 2, 250, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#edeae3";
    c.font = "700 300px 'Noto Serif JP', 'Yu Mincho', 'MS Mincho', serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("刃", W / 2, H / 2 + 14);
  });

  return { front, back };
}

export function buildCardPlaceholder(): THREE.Group {
  const root = new THREE.Group();
  root.name = "Card";
  const mats = [
    new THREE.MeshStandardMaterial({
      name: "CardFront",
      color: "#ffffff",
      roughness: 0.55,
    }),
    new THREE.MeshStandardMaterial({
      name: "CardBack",
      color: "#ffffff",
      roughness: 0.55,
    }),
    new THREE.MeshStandardMaterial({
      name: "CardEdge",
      color: "#c9a45c",
      metalness: 0.8,
      roughness: 0.35,
      side: THREE.DoubleSide,
    }),
  ];
  const outline = roundedRect();
  const left = new THREE.Mesh(halfGeometry(clip(outline, true)), mats);
  left.name = "CardLeft";
  const right = new THREE.Mesh(halfGeometry(clip(outline, false)), mats);
  right.name = "CardRight";
  root.add(left, right);
  return root;
}
