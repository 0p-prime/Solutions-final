"""Ray-cast visibility worker for the web-chunk occlusion cull (world/scripts/occlusion.py).

blender -b --factory-startup --python-exit-code 1 -P world/blender/visibility.py -- probe.npz out.npy worker workers

probe.npz: V, F (every triangle of the chunk, the occluders), pts / nrm / own (sample points,
their triangle normal and owner triangle, sorted by owner), cams (camera positions), ntri.
A point is visible when some camera in front of its triangle has a clear line to it. The worker
takes every `workers`-th block of 512 owner triangles and writes a bool per triangle (out.npy).
"""
import sys, numpy as np
from mathutils.bvhtree import BVHTree

probe, out, w, nw = sys.argv[sys.argv.index("--") + 1:][:4]; w, nw = int(w), int(nw)
d = np.load(probe)
bvh = BVHTree.FromPolygons(d["V"].astype(np.float64).tolist(), d["F"].tolist(), all_triangles=True)
pts, nrm, own, cams = d["pts"].astype(np.float64), d["nrm"].astype(np.float64), d["own"], d["cams"].astype(np.float64)
vis = np.zeros(int(d["ntri"]), bool)
mine = ((own // 512) % nw) == w
idx = np.nonzero(mine)[0]
rc = bvh.ray_cast; last = 0


def clear(P, D, L):
    """No camera-facing triangle between P and the camera. Faces turned away from the camera are
    back-face culled by the site (single-sided materials), so the ray passes through them."""
    x, y, z = P
    for _ in range(8):
        hit = rc((x, y, z), D, L)
        if hit[0] is None: return True
        n = hit[1]
        if n[0] * D[0] + n[1] * D[1] + n[2] * D[2] > 0: return False
        t = hit[3] + 0.01; x += D[0] * t; y += D[1] * t; z += D[2] * t; L -= t
        if L <= 0: return True
    return False


for k in idx:
    o = int(own[k])
    if vis[o]: continue                                  # owner already seen from another point
    p = pts[k]; dv = cams - p; L = np.sqrt((dv * dv).sum(1))
    front = np.nonzero(dv @ nrm[k] > 0)[0]                 # any camera in front, grazing included
    if not len(front): continue
    dirs = (dv[front] / L[front, None]).tolist(); Ls = L[front].tolist(); P = p.tolist()
    n = len(front); s = int(np.searchsorted(front, last)) % n   # start near the camera that worked last
    for j in range(n):
        i = (s + j) % n
        if clear(P, dirs[i], Ls[i]):
            vis[o] = True; last = int(front[i]); break
np.save(out, vis)
