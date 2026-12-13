"""Minimal GLB writer: named nodes, one primitive per material, PBR textures embedded as PNG or WebP (by extension)."""
import json, struct, io, numpy as np

class Mat:
    def __init__(self, name, color=(1, 1, 1, 1), metal=0.0, rough=0.8, emissive=(0, 0, 0), estrength=1.0,
                 base=None, orm=None, normal=None, emis=None, double=False, blend=False, ao=True):
        self.name, self.color, self.metal, self.rough = name, color, metal, rough
        self.ao = ao   # False: the ORM map is used for roughness (G) only; metal stays a factor, no occlusion map
        self.emissive, self.estrength = emissive, estrength
        self.base, self.orm, self.normal, self.emis = base, orm, normal, emis   # PNG paths
        self.double, self.blend = double, blend

class Buf:
    """Accumulates geometry for one primitive."""
    def __init__(self):
        self.P, self.N, self.UV, self.C, self.I, self.n = [], [], [], [], [], 0
        self.T = []   # per-vertex int64 tag (-1: none); not written, used by the web-chunk occlusion cull
    def add(self, P, N, UV, C, I, T=None):
        P = np.asarray(P, np.float32); k = len(P)
        self.T.append(np.full(k, -1, np.int64) if T is None else np.asarray(T, np.int64))
        self.P.append(P); self.N.append(np.asarray(N, np.float32))
        self.UV.append(np.asarray(UV, np.float32) if UV is not None else np.zeros((k, 2), np.float32))
        C = np.asarray(C, np.float32)
        if C.ndim == 1: C = np.tile(C, (k, 1))
        if C.shape[1] == 3: C = np.concatenate([C, np.ones((k, 1), np.float32)], 1)
        self.C.append(C); self.I.append(np.asarray(I, np.int64) + self.n); self.n += k
    def tris(self): return sum(len(i) for i in self.I) // 3
    def cat(self):
        return (np.concatenate(self.P), np.concatenate(self.N), np.concatenate(self.UV), np.concatenate(self.C), np.concatenate(self.I))
    def tags(self): return np.concatenate(self.T)

def write_glb(path, nodes, mats, extras=None):
    """nodes: list of (name, {matname: Buf}); mats: dict name->Mat"""
    bin_ = bytearray(); views, accs, images, textures, materials, meshes, gnodes = [], [], [], [], [], [], []
    def add_view(data, target=None):
        while len(bin_) % 4: bin_.append(0)
        v = {"buffer": 0, "byteOffset": len(bin_), "byteLength": len(data)}
        if target: v["target"] = target
        bin_.extend(data); views.append(v); return len(views) - 1
    def add_acc(arr, ctype, atype, target, norm=False, minmax=False):
        vi = add_view(arr.tobytes(), target)
        a = {"bufferView": vi, "componentType": ctype, "count": int(len(arr)), "type": atype}
        if norm: a["normalized"] = True
        if minmax: a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    imgcache = {}
    def tex(pathp, srgb=True):
        if not pathp: return None
        if pathp not in imgcache:
            data = open(pathp, "rb").read()
            vi = add_view(data); mime = "image/png" if pathp.endswith("png") else "image/webp"
            images.append({"bufferView": vi, "mimeType": mime, "name": pathp.replace("\\", "/").split("/")[-1].split(".")[0]})
            textures.append({"source": len(images) - 1, "sampler": 0}); imgcache[pathp] = len(textures) - 1
        return imgcache[pathp]
    matidx, ext_used = {}, set()
    def mat_index(m):
        if m.name in matidx: return matidx[m.name]
        d = {"name": m.name, "pbrMetallicRoughness": {"baseColorFactor": list(m.color), "metallicFactor": m.metal, "roughnessFactor": m.rough}}
        t = tex(m.base)
        if t is not None: d["pbrMetallicRoughness"]["baseColorTexture"] = {"index": t}
        t = tex(m.orm)
        if t is not None:
            d["pbrMetallicRoughness"]["metallicRoughnessTexture"] = {"index": t}
            d["pbrMetallicRoughness"]["roughnessFactor"] = 1.0
            if m.ao: d["pbrMetallicRoughness"]["metallicFactor"] = 1.0; d["occlusionTexture"] = {"index": t}
        t = tex(m.normal)
        if t is not None: d["normalTexture"] = {"index": t}
        if any(m.emissive) or m.emis:
            d["emissiveFactor"] = list(m.emissive) if any(m.emissive) else [1, 1, 1]
            t = tex(m.emis)
            if t is not None: d["emissiveTexture"] = {"index": t}
            if m.estrength != 1.0:
                d["extensions"] = {"KHR_materials_emissive_strength": {"emissiveStrength": m.estrength}}; ext_used.add("KHR_materials_emissive_strength")
        if m.double: d["doubleSided"] = True
        if m.blend: d["alphaMode"] = "BLEND"
        materials.append(d); matidx[m.name] = len(materials) - 1; return matidx[m.name]
    for name, prims in nodes:
        pl = []
        for mn, buf in prims.items():
            if buf.n == 0: continue
            P, N, UV, C, I = buf.cat()
            attrs = {"POSITION": add_acc(P, 5126, "VEC3", 34962, minmax=True), "NORMAL": add_acc(N, 5126, "VEC3", 34962),
                     "TEXCOORD_0": add_acc(UV, 5126, "VEC2", 34962),
                     "COLOR_0": add_acc((np.clip(C, 0, 1) * 255 + .5).astype(np.uint8), 5121, "VEC4", 34962, norm=True)}
            idx = add_acc(I.astype(np.uint32 if buf.n > 65535 else np.uint16), 5125 if buf.n > 65535 else 5123, "SCALAR", 34963)
            pl.append({"attributes": attrs, "indices": idx, "material": mat_index(mats[mn]), "mode": 4})
        if not pl: continue
        meshes.append({"name": name, "primitives": pl}); gnodes.append({"name": name, "mesh": len(meshes) - 1})
    j = {"asset": {"version": "2.0", "generator": "solutions-world-builder"}, "scene": 0, "scenes": [{"nodes": list(range(len(gnodes)))}],
         "nodes": gnodes, "meshes": meshes, "materials": materials, "accessors": accs, "bufferViews": views,
         "buffers": [{"byteLength": len(bin_)}]}
    if images: j["images"] = images; j["textures"] = textures; j["samplers"] = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]
    if ext_used: j["extensionsUsed"] = sorted(ext_used)
    if extras: j["asset"]["extras"] = extras
    js = json.dumps(j, separators=(",", ":")).encode()
    while len(js) % 4: js += b" "
    while len(bin_) % 4: bin_.append(0)
    out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(bin_), 0x004E4942) + bytes(bin_)
    open(path, "wb").write(out)
    return len(out)
