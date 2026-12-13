"""Occlusion cull for the web chunk: drop triangles that no intro camera position can see.

chunk.py already drops buildings outside the view cones and walls that face away from every
camera. What is left still holds a lot the camera never sees: the lower floors of towers behind
other towers, ground under buildings, streets hidden behind blocks, most of the far skyline
(hidden by the inner towers). This step ray-casts from sample points on every triangle to camera
positions along the intro path (Blender's BVH, world/blender/visibility.py, run in parallel
background processes) and keeps:
  * every triangle with a visible sample point, plus every triangle that shares a vertex with
    one (one ring of slack, so a sliver that slipped between sample points still has its face);
  * on window-grid walls (Facade / OuterFacade), the floor x bay rectangle around the visible
    cells grown by one cell, so a wall never gets holes;
  * everything within `near_m` of a camera position (thin faces seen edge-on right by the lens);
  * Screen_* panels always (the site may use them).
Faces turned away from a camera do not block it (the site renders single-sided), and sample
points inside a building volume count as hidden without a ray.
Camera positions mirror components/three/Driver.tsx: the centripetal Catmull-Rom through
WORLD.cameraPath for t in 0..1, widened by the pointer parallax and idle sway (about +-13 m x,
+-5.5 m y in the aerial shots, +-0.6 / 0.3 m at street level) and the chapter lift (+1.25 m).
Settings: `web_chunk.occlusion` in config.yaml. If the camera path or the pointer ranges grow,
rebuild the chunk (asset contract).
"""
import os, shutil, subprocess, tempfile, time, numpy as np, shapely
from common import ROOT

BLENDER = os.environ.get("BLENDER", r"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe")


def catmull_centripetal(P, t):
    """three.js CatmullRomCurve3(points, false, 'centripetal').getPoint(t)."""
    P = np.asarray(P, float); l = len(P); p = (l - 1) * t; i = int(np.floor(p)); w = p - i
    if i >= l - 1: i, w = l - 2, 1.0
    p0 = P[i - 1] if i > 0 else 2 * P[0] - P[1]; p1, p2 = P[i], P[i + 1]
    p3 = P[i + 2] if i + 2 < l else 2 * P[l - 1] - P[l - 2]
    d0, d1, d2 = (float(np.sum((a - b) ** 2)) ** 0.25 for a, b in ((p0, p1), (p1, p2), (p2, p3)))
    if d1 < 1e-4: d1 = 1.0
    if d0 < 1e-4: d0 = d1
    if d2 < 1e-4: d2 = d1
    t1 = ((p1 - p0) / d0 - (p2 - p0) / (d0 + d1) + (p2 - p1) / d1) * d1
    t2 = ((p2 - p1) / d1 - (p3 - p1) / (d1 + d2) + (p3 - p2) / d2) * d1
    return p1 + t1 * w + (-3 * p1 + 3 * p2 - 2 * t1 - t2) * w * w + (2 * p1 - 2 * p2 + t1 + t2) * w ** 3


def camera_samples(cfg):
    oc = cfg["occlusion"]; out = []
    for t in np.linspace(0, 1, int(oc.get("t_samples", 97))):
        s = np.clip((t - 0.5) / 0.3, 0, 1); s = s * s * (3 - 2 * s)          # Driver.tsx `street`
        lerp = lambda a, b: a + (b - a) * s
        dx = (lerp(10, 0.45) + lerp(3, 0.12)) * oc.get("margin", 1.15)
        dy = (lerp(4, 0.2) + lerp(1.5, 0.06)) * oc.get("margin", 1.15)
        c = catmull_centripetal(cfg["camera"], t)
        for ox in (-dx, 0.0, dx):
            for oy in (-dy, 0.0, dy + oc.get("lift_m", 1.25)):
                out.append(c + (ox, oy, 0.0))
    return np.array(out, np.float32)


def sample_points(P, T, spacing):
    """Barycentric grid on each triangle (step <= spacing, pulled 10% toward the centroid) plus the centroid."""
    A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    n = np.cross(B - A, C - A); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    edge = np.max([np.linalg.norm(B - A, axis=1), np.linalg.norm(C - B, axis=1), np.linalg.norm(A - C, axis=1)], 0)
    K = np.clip(np.ceil(edge / spacing), 1, 10).astype(int); cen = (A + B + C) / 3
    pts, own = [cen], [np.arange(len(T))]
    for k in np.unique(K):
        sel = np.nonzero(K == k)[0]
        for i in range(k + 1):
            for j in range(k + 1 - i):
                u, v = i / k, j / k; q = A[sel] * (1 - u - v) + B[sel] * u + C[sel] * v
                pts.append(cen[sel] + (q - cen[sel]) * 0.9); own.append(sel)
    pts = np.concatenate(pts); own = np.concatenate(own)
    return (pts + n[own] * 0.05).astype(np.float32), n[own].astype(np.float32), own


def inside_buildings(pts, solids):
    """Points strictly inside a building volume (footprint x [base, top]) can never be seen."""
    if not solids: return np.zeros(len(pts), bool)
    polys = [s[0] for s in solids]; lo = np.array([s[1] for s in solids]); hi = np.array([s[2] for s in solids])
    tree = shapely.STRtree(polys)
    pi, gi = tree.query(shapely.points(pts[:, 0], pts[:, 2]), predicate="within")
    ok = (pts[pi, 1] > lo[gi] + 0.3) & (pts[pi, 1] < hi[gi] - 0.3)
    hid = np.zeros(len(pts), bool); hid[pi[ok]] = True
    return hid


def visible_triangles(prims, cams, solids, cfg):
    """prims: list of (P site float32 (n,3), I (m*3,)). Returns per-prim bool arrays (visible triangles)."""
    oc = cfg["occlusion"]; workers = int(oc.get("workers", min(10, max(1, (os.cpu_count() or 4) - 2))))
    Ps, Fs, pts, nrm, own, off_v, off_t, tri_off = [], [], [], [], [], 0, 0, []
    for P, I in prims:
        T = I.reshape(-1, 3); Ps.append(P); Fs.append(T + off_v)
        p, n, o = sample_points(P.astype(np.float64), T, float(oc.get("spacing_m", 5.0)))
        pts.append(p); nrm.append(n); own.append(o + off_t); tri_off.append(off_t)
        off_v += len(P); off_t += len(T)
    pts = np.concatenate(pts); nrm = np.concatenate(nrm); own = np.concatenate(own)
    hid = inside_buildings(pts, solids)
    # right by the lens the path samples are too sparse for thin faces seen edge-on: keep those outright
    from scipy.spatial import cKDTree
    near_m = float(oc.get("near_m", 30)); near = (cKDTree(cams).query(pts, distance_upper_bound=near_m)[0] < near_m) & ~hid
    vis0 = np.zeros(off_t, bool); vis0[own[near]] = True
    keep = ~hid & ~vis0[own]; order = np.argsort(own[keep], kind="stable")
    pts, nrm, own = pts[keep][order], nrm[keep][order], own[keep][order]
    print(f"occlusion: {off_t} triangles ({vis0.sum()} near a camera kept), {len(pts)} sample points ({hid.sum()} inside buildings skipped), {len(cams)} cameras, {workers} workers", flush=True)
    tmp = tempfile.mkdtemp(prefix="chunkvis_"); probe = os.path.join(tmp, "probe.npz")
    np.savez(probe, V=np.concatenate(Ps).astype(np.float32), F=np.concatenate(Fs).astype(np.int32), pts=pts, nrm=nrm,
             own=own.astype(np.int32), cams=cams, ntri=np.int64(off_t))
    script = str(ROOT / "blender" / "visibility.py"); t0 = time.time()
    procs = [subprocess.Popen([BLENDER, "-b", "--factory-startup", "--python-exit-code", "1", "-P", script, "--",
                               probe, os.path.join(tmp, f"vis_{w}.npy"), str(w), str(workers)],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for w in range(workers)]
    for p in procs:
        if p.wait() != 0: raise RuntimeError("visibility worker failed (world/blender/visibility.py)")
    vis = vis0.copy()
    for w in range(workers): vis |= np.load(os.path.join(tmp, f"vis_{w}.npy"))
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"occlusion: {vis.sum()} / {off_t} triangles visible ({time.time() - t0:.0f} s)", flush=True)
    return [vis[o:o + len(I) // 3] for o, (P, I) in zip(tri_off, prims)]


def grow_ring(P, I, vis):
    """Also keep triangles that share a vertex position (1 cm) with a visible triangle."""
    T = I.reshape(-1, 3)
    _, key = np.unique(np.round(P / 0.01).astype(np.int64), axis=0, return_inverse=True); key = key.ravel()
    hot = np.zeros(key.max() + 1, bool); hot[key[T[vis]].ravel()] = True
    return vis | hot[key[T]].any(1)


def grow_walls(tags, I, vis):
    """Window-grid walls: keep the floor x bay rectangle around the visible cells, grown by one cell.
    tags: per-vertex wall*2^20 + floor*2^10 + bay (-1 = untagged); returns the mask for tagged triangles."""
    T = I.reshape(-1, 3); tg = tags[T[:, 0]]; walls = tg >> 20; f = (tg >> 10) & 1023; b = tg & 1023
    keep = vis.copy(); tagged = tg >= 0
    if not tagged.any(): return keep
    W = walls[tagged]; uw, inv = np.unique(W, return_inverse=True)
    v = vis[tagged]; ft, bt = f[tagged], b[tagged]
    big = 1 << 30
    fmin = np.full(len(uw), big); fmax = np.full(len(uw), -big); bmin = np.full(len(uw), big); bmax = np.full(len(uw), -big)
    np.minimum.at(fmin, inv[v], ft[v]); np.maximum.at(fmax, inv[v], ft[v]); np.minimum.at(bmin, inv[v], bt[v]); np.maximum.at(bmax, inv[v], bt[v])
    inside = (ft >= fmin[inv] - 1) & (ft <= fmax[inv] + 1) & (bt >= bmin[inv] - 1) & (bt <= bmax[inv] + 1)
    keep[np.nonzero(tagged)[0]] = inside
    return keep
