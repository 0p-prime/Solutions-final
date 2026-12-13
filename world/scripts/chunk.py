"""Web chunk: the smallest part of the city the landing camera can see.

The full build (inner.glb + 16 outer tiles) stays untouched. `build_city.py --chunk` runs the
same generator but keeps only:
  * buildings whose footprint centre lies inside the union of the camera's 2D view cones,
  * walls that face at least one camera position (back walls are never seen),
  * ground, roads, rail, trees, furniture triangles inside the same area.
Inner-detail geometry goes to crossing.glb (load first), outer-detail geometry in view goes to
crossing_far.glb (cheap skyline, shared outer atlas). The camera samples come from
`web_chunk` in config.yaml, which mirrors WORLD.cameraPath / lookPath in lib/intro/assets.ts.
If the site's camera path leaves that area, update config.yaml and rebuild the chunk.
"""
import math, numpy as np, shapely
from shapely.geometry import Polygon
from shapely.ops import unary_union


class Chunk:
    def __init__(self, cfg, ca, sa):
        self.ca, self.sa = ca, sa
        pos = np.array(cfg["camera"], float); look = np.array(cfg["look"], float)
        steps = int(cfg.get("samples_per_segment", 12)); hfov = math.radians(cfg.get("hfov_deg", 90))
        far = float(cfg.get("far_m", 1100)); margin = float(cfg.get("margin_m", 30)); sway = float(cfg.get("sway_m", 12))
        cams, cones = [], []
        for k in range(len(pos) - 1):
            for t in np.linspace(0, 1, steps, endpoint=(k == len(pos) - 2)):
                p = pos[k] + (pos[k + 1] - pos[k]) * t; q = look[k] + (look[k + 1] - look[k]) * t
                d = np.array([q[0] - p[0], q[2] - p[2]]); d /= np.linalg.norm(d) + 1e-9
                for dx in (-sway, 0.0, sway):                                  # pointer parallax / idle sway
                    c = np.array([p[0] + dx, p[2]]); cams.append(c)
                    ring = [c]
                    for a in np.linspace(-hfov / 2, hfov / 2, 9):
                        r = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]) @ d
                        ring.append(c + r * far)
                    cones.append(Polygon(ring))
        self.area = unary_union(cones).buffer(margin)                         # site x, site z
        self.cams = np.array(cams)
        shapely.prepare(self.area)

    # local (x east, y north) -> site (x, z)
    def site_xz(self, x, y):
        x, y = np.asarray(x, float), np.asarray(y, float)
        return x * self.ca - y * self.sa, -(x * self.sa + y * self.ca)

    def keep_local(self, x, y):
        sx, sz = self.site_xz(x, y); return bool(shapely.contains_xy(self.area, sx, sz))

    def wall_visible(self, a, b):
        """a->b is a CCW ring edge in local coords; outward normal is to the right of travel."""
        d = np.asarray(b, float) - np.asarray(a, float); L = math.hypot(*d)
        if L < 1e-6: return False
        nx, ny = d[1] / L, -d[0] / L; m = (np.asarray(a, float) + np.asarray(b, float)) / 2
        sn = np.array([nx * self.ca - ny * self.sa, -(nx * self.sa + ny * self.ca)])
        sm = np.array(self.site_xz(*m))
        return bool(((self.cams - sm) @ sn > 0.5).any())

    def crop_tris(self, P_site, I):
        """Keep triangles whose centroid (site coords) is inside the area. Returns compacted (keep_vertex_idx, new_I)."""
        T = I.reshape(-1, 3); c = P_site[T].mean(1)
        ok = shapely.contains_xy(self.area, c[:, 0], c[:, 2]); T = T[ok]
        if not len(T): return None, None
        used = np.unique(T); remap = np.full(len(P_site), -1, np.int64); remap[used] = np.arange(len(used))
        return used, remap[T].ravel()
