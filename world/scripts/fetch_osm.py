"""Stage 2: download OSM layers via Overpass, cache raw JSON, convert to local-metre GeoJSON."""
import json, time, requests
from common import *
S, W, N, E = bbox_latlon()
BB = f"{S:.6f},{W:.6f},{N:.6f},{E:.6f}"
LAYERS = {
 "buildings": f'(way["building"]({BB});way["building:part"]({BB});relation["building"]({BB}););',
 "roads": f'way["highway"]({BB});',
 "railways": f'way["railway"~"^(rail|subway|light_rail)$"]({BB});',
 "water": f'(way["natural"="water"]({BB});relation["natural"="water"]({BB});way["waterway"]({BB}););',
 "parks": f'(way["leisure"="park"]({BB});way["landuse"="grass"]({BB});way["natural"="wood"]({BB});relation["leisure"="park"]({BB}););',
 "trees": f'node["natural"="tree"]({BB});',
}
def query(name, body):
    f = RAW / f"{name}.overpass.json"
    if f.exists(): return json.load(open(f, encoding="utf-8"))
    q = f'[out:json][timeout:{CFG["overpass"]["timeout_s"]}];{body}out geom;'
    urls = [CFG["overpass"]["url"], CFG["overpass"]["fallback_url"]]
    for attempt in range(6):
        u = urls[attempt % 2]
        try:
            r = requests.post(u, data={"data": q}, headers={"User-Agent": CFG["overpass"]["user_agent"]}, timeout=CFG["overpass"]["timeout_s"] + 30)
            if r.status_code == 200:
                d = r.json(); json.dump(d, open(f, "w", encoding="utf-8")); return d
            print(name, u, r.status_code); 
        except Exception as e: print(name, "err", e)
        time.sleep(15 * (attempt + 1))
    raise SystemExit(f"failed {name}")
def ring(geom): return [list(to_local(p["lon"], p["lat"])) for p in geom]
def closed(r): return len(r) >= 4 and r[0] == r[-1]
def to_features(d, kind):
    feats = []
    for el in d["elements"]:
        tags = el.get("tags", {}); props = dict(tags); props["osm_id"] = f'{el["type"][0]}{el["id"]}'
        geom = None
        if el["type"] == "node":
            x, y = to_local(el["lon"], el["lat"]); geom = {"type": "Point", "coordinates": [x, y]}
        elif el["type"] == "way" and "geometry" in el:
            c = ring(el["geometry"])
            areal = kind in ("buildings", "parks", "water") and closed(c) and tags.get("waterway") is None
            geom = {"type": "Polygon", "coordinates": [c]} if areal else {"type": "LineString", "coordinates": c}
        elif el["type"] == "relation":
            outers, inners = [], []
            for m in el.get("members", []):
                if "geometry" not in m: continue
                (inners if m.get("role") == "inner" else outers).append(ring(m["geometry"]))
            # stitch outer ways
            def stitch(segs):
                segs = [s for s in segs if len(s) > 1]; out = []
                while segs:
                    cur = segs.pop(0)
                    while cur[0] != cur[-1]:
                        for i, s in enumerate(segs):
                            if s[0] == cur[-1]: cur += s[1:]; segs.pop(i); break
                            if s[-1] == cur[-1]: cur += s[::-1][1:]; segs.pop(i); break
                            if s[-1] == cur[0]: cur = s + cur[1:]; segs.pop(i); break
                            if s[0] == cur[0]: cur = s[::-1] + cur[1:]; segs.pop(i); break
                        else: break
                    if closed(cur): out.append(cur)
                return out
            o = stitch(outers); i = stitch(inners)
            if not o: continue
            from shapely.geometry import Polygon, mapping
            from shapely.ops import unary_union
            polys = []
            for r in o:
                p = Polygon(r)
                if not p.is_valid: p = p.buffer(0)
                holes = [Polygon(h) for h in i if p.contains(Polygon(h).representative_point())]
                for h in holes: p = p.difference(h)
                polys.append(p)
            geom = mapping(unary_union(polys))
        if geom: feats.append({"type": "Feature", "properties": props, "geometry": geom})
    return feats
if __name__ == "__main__":
    for name, body in LAYERS.items():
        d = query(name, body)
        feats = to_features(d, name)
        json.dump({"type": "FeatureCollection", "crs_note": "metres from anchor, x east y north", "features": feats}, open(RAW / f"{name}.geojson", "w"))
        print(name, len(d["elements"]), "->", len(feats))
        time.sleep(3)
