/**
 * Pack a raw GLB from world/scripts/gltfw.py for the web: weld, vertex cache/fetch reorder,
 * KHR_mesh_quantization and EXT_meshopt_compression (v0 vertex codec, which the meshopt
 * decoder in three-stdlib reads). Images pass through unchanged: gltfw already embeds them
 * as WebP chosen per texture (world/scripts/webtex.py), they only get EXT_texture_webp.
 *
 *   node scripts/models/pack_glb.mjs in.glb out.glb
 *
 * Replaces `gltf-transform optimize` for the city web chunk so a rebuild needs no npx
 * download. Node and material names are kept as they are (the site looks them up by name).
 * Layout per mesh: one node transform (translation + uniform scale) shared by its
 * primitives, POSITION int16 normalized (16 bit), NORMAL int8 octahedral, TEXCOORD_0
 * uint16 normalized when it lies in 0..1 (atlas UVs) or float snapped to 1/4096 when it
 * tiles, COLOR_0 uint8 (dropped when it is white everywhere); UVs of untextured materials
 * are dropped. Uses the `meshoptimizer` package that @types/three already installs.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptEncoder } from "meshoptimizer";

const [src, dst] = process.argv.slice(2);
if (!src || !dst) {
  console.error("usage: node scripts/models/pack_glb.mjs in.glb out.glb");
  process.exit(1);
}
await MeshoptEncoder.ready;

// ---------------------------------------------------------------- read
const file = readFileSync(src);
const jsonLen = file.readUInt32LE(12);
const js = JSON.parse(file.subarray(20, 20 + jsonLen).toString("utf8"));
const bin = file.subarray(20 + jsonLen + 8);
const TYPED = {
  5126: Float32Array,
  5125: Uint32Array,
  5123: Uint16Array,
  5121: Uint8Array,
};
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function readAccessor(i) {
  const a = js.accessors[i];
  const v = js.bufferViews[a.bufferView];
  const T = TYPED[a.componentType];
  const n = a.count * NCOMP[a.type];
  const off = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return new T(bin.buffer.slice(off, off + n * T.BYTES_PER_ELEMENT));
}

// ---------------------------------------------------------------- write helpers
const chunks = []; // binary chunk pieces (buffer 0)
let binLen = 0;
let fallbackLen = 0; // buffer 1: meshopt fallback, never stored
const views = [];
const accessors = [];
function pushBin(bytes) {
  const pad = (4 - (binLen % 4)) % 4;
  if (pad) {
    chunks.push(new Uint8Array(pad));
    binLen += pad;
  }
  const off = binLen;
  chunks.push(bytes);
  binLen += bytes.byteLength;
  return off;
}
function addCompressedView(raw, count, stride, mode, target, filter) {
  const data = MeshoptEncoder.encodeGltfBuffer(raw, count, stride, mode, 0);
  const off = pushBin(data);
  fallbackLen = Math.ceil(fallbackLen / 4) * 4;
  const view = {
    buffer: 1,
    byteOffset: fallbackLen,
    byteLength: count * stride,
    target,
    extensions: {
      EXT_meshopt_compression: {
        buffer: 0,
        byteOffset: off,
        byteLength: data.byteLength,
        byteStride: stride,
        count,
        mode,
        ...(filter ? { filter } : {}),
      },
    },
  };
  if (mode === "ATTRIBUTES") view.byteStride = stride;
  fallbackLen += count * stride;
  views.push(view);
  return views.length - 1;
}
function addAccessor(view, componentType, type, count, extra = {}) {
  accessors.push({ bufferView: view, componentType, type, count, ...extra });
  return accessors.length - 1;
}

// ---------------------------------------------------------------- meshes
const meshes = [];
const nodes = [];
let tris = 0;
for (const node of js.nodes) {
  const mesh = js.meshes[node.mesh];
  const prims = mesh.primitives.map((p) => ({
    material: p.material,
    pos: readAccessor(p.attributes.POSITION),
    nrm: p.attributes.NORMAL !== undefined ? readAccessor(p.attributes.NORMAL) : null,
    uv:
      p.attributes.TEXCOORD_0 !== undefined
        ? readAccessor(p.attributes.TEXCOORD_0)
        : null,
    col: p.attributes.COLOR_0 !== undefined ? readAccessor(p.attributes.COLOR_0) : null,
    idx: Uint32Array.from(readAccessor(p.indices)),
  }));
  // one quantization volume per mesh: the node carries translation + uniform scale
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const p of prims)
    for (let i = 0; i < p.pos.length; i += 3)
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], p.pos[i + k]);
        hi[k] = Math.max(hi[k], p.pos[i + k]);
      }
  const c = lo.map((v, k) => (v + hi[k]) / 2);
  const s = Math.max(...hi.map((v, k) => (v - lo[k]) / 2), 1e-6);

  const outPrims = [];
  for (const p of prims) {
    const nv = p.pos.length / 3;
    tris += p.idx.length / 3;
    // quantized streams for every source vertex: [bytes, stride, mode extras]
    const streams = {};
    const q = new Int16Array(nv * 4); // POSITION: int16 normalized, xyz + pad
    for (let i = 0; i < nv; i++)
      for (let k = 0; k < 3; k++)
        q[i * 4 + k] = Math.max(
          -32767,
          Math.min(32767, Math.round(((p.pos[i * 3 + k] - c[k]) / s) * 32767)),
        );
    streams.POSITION = {
      data: new Uint8Array(q.buffer),
      stride: 8,
      ct: 5122,
      type: "VEC3",
      norm: true,
    };
    if (p.nrm) {
      // NORMAL: octahedral int8
      const fl = new Float32Array(nv * 4);
      for (let i = 0; i < nv; i++) {
        const x = p.nrm[i * 3],
          y = p.nrm[i * 3 + 1],
          z = p.nrm[i * 3 + 2];
        const l = Math.hypot(x, y, z) || 1;
        fl[i * 4] = x / l;
        fl[i * 4 + 1] = y / l;
        fl[i * 4 + 2] = z / l;
      }
      streams.NORMAL = {
        data: MeshoptEncoder.encodeFilterOct(fl, nv, 4, 8),
        stride: 4,
        ct: 5120,
        type: "VEC3",
        norm: true,
        filter: "OCTAHEDRAL",
      };
    }
    if (p.uv && material(p.material).textured) {
      // TEXCOORD_0: uint16 normalized for atlas UVs (0..1), float for tiling UVs
      let inUnit = true;
      for (const v of p.uv) if (v < 0 || v > 1) inUnit = false;
      if (inUnit) {
        const u16 = new Uint16Array(nv * 2);
        for (let j = 0; j < nv * 2; j++) u16[j] = Math.round(p.uv[j] * 65535);
        streams.TEXCOORD_0 = {
          data: new Uint8Array(u16.buffer),
          stride: 4,
          ct: 5123,
          type: "VEC2",
          norm: true,
        };
      } else {
        // snap to 1/4096 of a tile (a quarter texel of a 1024 tile): exact in float32 near
        // the origin, and the zeroed low mantissa bits compress well
        const uv = new Float32Array(nv * 2);
        for (let j = 0; j < nv * 2; j++) uv[j] = Math.round(p.uv[j] * 4096) / 4096;
        streams.TEXCOORD_0 = {
          data: new Uint8Array(uv.buffer),
          stride: 8,
          ct: 5126,
          type: "VEC2",
          norm: false,
        };
      }
    }
    if (p.col) {
      // COLOR_0: uint8, dropped when every vertex is white (same look, one stream less)
      let white = true;
      for (const v of p.col) if (v !== 255) white = false;
      if (!white)
        streams.COLOR_0 = {
          data: new Uint8Array(p.col),
          stride: 4,
          ct: 5121,
          type: "VEC4",
          norm: true,
        };
    }
    // weld: vertices whose quantized attributes are identical become one
    const names = Object.keys(streams);
    const keyOf = (i) =>
      names
        .map((n) => {
          const st = streams[n];
          return Buffer.from(
            st.data.buffer,
            st.data.byteOffset + i * st.stride,
            st.stride,
          ).toString("latin1");
        })
        .join("|");
    const seen = new Map();
    const weld = new Uint32Array(nv);
    for (let i = 0; i < nv; i++) {
      const k = keyOf(i);
      let w = seen.get(k);
      if (w === undefined) {
        w = i;
        seen.set(k, i);
      }
      weld[i] = w;
    }
    const idx = new Uint32Array(p.idx.length);
    for (let j = 0; j < idx.length; j++) idx[j] = weld[p.idx[j]];
    // vertex cache + fetch order (indices are rewritten in place)
    const [remap, unique] = MeshoptEncoder.reorderMesh(idx, true, true);
    const order = new Uint32Array(unique);
    for (let i = 0; i < nv; i++) if (remap[i] !== 0xffffffff) order[remap[i]] = i;

    const attributes = {};
    for (const n of names) {
      const st = streams[n];
      const out = new Uint8Array(unique * st.stride);
      for (let j = 0; j < unique; j++)
        out.set(
          st.data.subarray(order[j] * st.stride, (order[j] + 1) * st.stride),
          j * st.stride,
        );
      const extra = st.norm ? { normalized: true } : {};
      if (n === "POSITION") {
        const qq = new Int16Array(out.buffer);
        const qmin = [32767, 32767, 32767];
        const qmax = [-32767, -32767, -32767];
        for (let j = 0; j < unique; j++)
          for (let k = 0; k < 3; k++) {
            qmin[k] = Math.min(qmin[k], qq[j * 4 + k]);
            qmax[k] = Math.max(qmax[k], qq[j * 4 + k]);
          }
        Object.assign(extra, { min: qmin, max: qmax });
      }
      attributes[n] = addAccessor(
        addCompressedView(out, unique, st.stride, "ATTRIBUTES", 34962, st.filter),
        st.ct,
        st.type,
        unique,
        extra,
      );
    }
    // indices
    const wide = unique > 65535;
    const ib = wide ? idx : Uint16Array.from(idx);
    const indices = addAccessor(
      addCompressedView(
        new Uint8Array(ib.buffer),
        idx.length,
        wide ? 4 : 2,
        "TRIANGLES",
        34963,
      ),
      wide ? 5125 : 5123,
      "SCALAR",
      idx.length,
    );
    outPrims.push({ attributes, indices, material: p.material, mode: 4 });
  }
  meshes.push({ name: mesh.name, primitives: outPrims });
  nodes.push({
    name: node.name,
    mesh: meshes.length - 1,
    translation: c,
    scale: [s, s, s],
  });
}

function material(i) {
  const m = js.materials[i];
  const pbr = m.pbrMetallicRoughness ?? {};
  const textured = !!(
    pbr.baseColorTexture ||
    pbr.metallicRoughnessTexture ||
    m.normalTexture ||
    m.emissiveTexture ||
    m.occlusionTexture
  );
  return { textured };
}

// ---------------------------------------------------------------- images
const extUsed = new Set(["EXT_meshopt_compression", "KHR_mesh_quantization"]);
for (const m of js.materials)
  for (const e of Object.keys(m.extensions ?? {})) extUsed.add(e);
const images = (js.images ?? []).map((img) => {
  const v = js.bufferViews[img.bufferView];
  const off = bin.byteOffset + (v.byteOffset ?? 0);
  const data = new Uint8Array(bin.buffer.slice(off, off + v.byteLength));
  views.push({ buffer: 0, byteOffset: pushBin(data), byteLength: data.byteLength });
  return { name: img.name, mimeType: img.mimeType, bufferView: views.length - 1 };
});
const textures = (js.textures ?? []).map((t) => {
  if (images[t.source]?.mimeType === "image/webp") {
    extUsed.add("EXT_texture_webp");
    return { sampler: t.sampler, extensions: { EXT_texture_webp: { source: t.source } } };
  }
  return { ...t };
});

// ---------------------------------------------------------------- assemble
const pad = (4 - (binLen % 4)) % 4;
if (pad) {
  chunks.push(new Uint8Array(pad));
  binLen += pad;
}
const out = {
  asset: {
    version: "2.0",
    generator: "solutions pack_glb.mjs (meshopt)",
    ...(js.asset.extras ? { extras: js.asset.extras } : {}),
  },
  extensionsUsed: [...extUsed].sort(),
  extensionsRequired: [...extUsed]
    .filter((e) => e !== "KHR_materials_emissive_strength")
    .sort(),
  scene: 0,
  scenes: [{ nodes: nodes.map((_, i) => i) }],
  nodes,
  meshes,
  materials: js.materials,
  accessors,
  bufferViews: views,
  buffers: [
    { byteLength: binLen },
    {
      byteLength: Math.ceil(fallbackLen / 4) * 4,
      extensions: { EXT_meshopt_compression: { fallback: true } },
    },
  ],
};
if (images.length) {
  out.images = images;
  out.textures = textures;
  out.samplers = js.samplers;
}
let jsonBytes = Buffer.from(JSON.stringify(out), "utf8");
if (jsonBytes.length % 4)
  jsonBytes = Buffer.concat([jsonBytes, Buffer.alloc(4 - (jsonBytes.length % 4), 0x20)]);
const binBytes = Buffer.concat(
  chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)),
);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + jsonBytes.length + 8 + binBytes.length, 8);
const jh = Buffer.alloc(8);
jh.writeUInt32LE(jsonBytes.length, 0);
jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8);
bh.writeUInt32LE(binBytes.length, 0);
bh.writeUInt32LE(0x004e4942, 4);
writeFileSync(dst, Buffer.concat([header, jh, jsonBytes, bh, binBytes]));
console.log(
  `${src} -> ${dst}: ${((12 + 16 + jsonBytes.length + binBytes.length) / 1e6).toFixed(2)} MB, ${tris} tris, ${meshes.reduce((n, m) => n + m.primitives.length, 0)} primitives`,
);
