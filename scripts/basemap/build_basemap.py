"""Builds public/map/bc.json, the keyless base map: water, rivers, highways, borders, places, peaks and regions
around BC, clipped and simplified from Natural Earth 1:10m (public domain, https://www.naturalearthdata.com). South
of BC, down to northern California, only the main features: a tall phone screen shows that much below the meadows.
The map can’t be moved past this box (maxBounds in src/map/MeadowMap.tsx), so change both together.

  git clone --depth 1 --filter=blob:none --sparse https://github.com/nvkelso/natural-earth-vector.git
  (cd natural-earth-vector && git sparse-checkout set --no-cone '/geojson/ne_10m_*')
  python3 scripts/basemap/build_basemap.py path/to/natural-earth-vector/geojson public/map/bc.json

Needs shapely 2. The output is one FeatureCollection; each feature's `kind` says which map layer draws it."""
import json, sys
from shapely.geometry import shape, mapping, box
from shapely import set_precision

src, out = sys.argv[1], sys.argv[2]
# The whole map. BC's own box gets every detail; the strip south of it (Washington, Oregon, Idaho, to northern
# California), which a tall phone screen shows below the meadows, gets the main features only.
BBOX = box(-140.0, 39.5, -109.5, 61.0)
DETAIL = box(-140.0, 46.5, -109.5, 61.0)


def load(name):
    with open(f"{src}/{name}.geojson", encoding="utf-8") as f:
        return [x for x in json.load(f)["features"] if x.get("geometry")]


def clip(geom, tol):
    g = geom.intersection(BBOX)
    if g.is_empty:
        return None
    g = g.simplify(tol, preserve_topology=True)
    g = set_precision(g, 0.0001)
    return None if g.is_empty else g


feats = []


def add(kind, geom, **props):
    feats.append({"type": "Feature", "properties": {"kind": kind, **{k: v for k, v in props.items() if v is not None}}, "geometry": mapping(geom)})


for f in load("ne_10m_ocean"):
    g = clip(shape(f["geometry"]), 0.004)
    if g:
        add("ocean", g)

seen_lakes = set()
for name in ("ne_10m_lakes", "ne_10m_lakes_north_america"):
    for f in load(name):
        p = f["properties"]
        g = clip(shape(f["geometry"]), 0.002)
        if not g or g.area < (0.0004 if g.intersects(DETAIL) else 0.004):
            continue
        key = (p.get("name") or "", round(g.centroid.x, 2), round(g.centroid.y, 2))
        if key in seen_lakes:
            continue
        seen_lakes.add(key)
        add("lake", g, name=p.get("name") or None, rank=p.get("scalerank"))

for name in ("ne_10m_rivers_lake_centerlines", "ne_10m_rivers_north_america"):
    for f in load(name):
        p = f["properties"]
        g = clip(shape(f["geometry"]), 0.003)
        if g and (g.intersects(DETAIL) or (p.get("scalerank") or 99) <= 6):
            add("river", g, name=p.get("name") or None, rank=p.get("scalerank"))

for f in load("ne_10m_roads"):
    p = f["properties"]
    if p.get("type") not in ("Major Highway", "Secondary Highway", "Road"):
        continue
    g = clip(shape(f["geometry"]), 0.003)
    if g and (g.intersects(DETAIL) or p.get("type") == "Major Highway"):
        add("road", g, major=1 if p.get("type") == "Major Highway" else 0)

for f in load("ne_10m_admin_0_boundary_lines_land"):
    g = clip(shape(f["geometry"]), 0.003)
    if g:
        add("border", g, level=0)
for f in load("ne_10m_admin_1_states_provinces_lines"):
    p = f["properties"]
    if p.get("adm0_a3") not in ("CAN", "USA"):
        continue
    g = clip(shape(f["geometry"]), 0.003)
    if g:
        add("border", g, level=1)

for f in load("ne_10m_populated_places_simple"):
    p = f["properties"]
    g = shape(f["geometry"])
    if not BBOX.contains(g) or p.get("adm0_a3") not in ("CAN", "USA"):
        continue
    if not DETAIL.contains(g) and (p.get("scalerank") or 99) > 3:
        continue
    add("place", g, name=p.get("name"), rank=p.get("scalerank"), pop=p.get("pop_max"))

for f in load("ne_10m_geography_regions_elevation_points"):
    p = f["properties"]
    g = shape(f["geometry"])
    if BBOX.contains(g) and p.get("elevation") and (DETAIL.contains(g) or (p.get("scalerank") or 99) <= 3):
        add("peak", g, name=p.get("name"), elevation=int(p["elevation"]), rank=p.get("scalerank"))

for f in load("ne_10m_geography_regions_points"):
    p = f["properties"]
    g = shape(f["geometry"])
    if BBOX.contains(g) and (DETAIL.contains(g) or (p.get("scalerank") or 99) <= 3):
        add("region", g, name=p.get("name"), rank=p.get("scalerank"))

with open(out, "w", encoding="utf-8") as f:
    json.dump({"type": "FeatureCollection", "about": "Natural Earth 1:10m, public domain, clipped to BC and the main features south to northern California, simplified by scripts/basemap/build_basemap.py.", "features": feats}, f, separators=(",", ":"), ensure_ascii=False)

counts = {}
for x in feats:
    counts[x["properties"]["kind"]] = counts.get(x["properties"]["kind"], 0) + 1
print(counts)
