import yaml, pathlib, numpy as np
from pyproj import Transformer
ROOT = pathlib.Path(__file__).resolve().parents[1]
CFG = yaml.safe_load(open(ROOT / "config.yaml", encoding="utf-8"))
RAW = ROOT / "data" / "raw"; PROC = ROOT / "data" / "processed"
RAW.mkdir(parents=True, exist_ok=True); PROC.mkdir(parents=True, exist_ok=True)
_to = Transformer.from_crs("EPSG:4326", CFG["crs"], always_xy=True)
_from = Transformer.from_crs(CFG["crs"], "EPSG:4326", always_xy=True)
AX, AY = _to.transform(CFG["anchor"]["lon"], CFG["anchor"]["lat"])
HALF = CFG["box_m"] / 2
def to_local(lon, lat):
    x, y = _to.transform(lon, lat); return x - AX, y - AY
def to_lonlat(x, y):
    return _from.transform(x + AX, y + AY)
def bbox_latlon():
    w, s = to_lonlat(-HALF, -HALF); e, n = to_lonlat(HALF, HALF)
    return s, w, n, e
