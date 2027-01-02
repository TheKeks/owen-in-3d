#!/usr/bin/env python3
"""Lädt offene Geodaten für Owen und erzeugt die Dateien in web/data/."""
import argparse, io, json, math, re, sys, zipfile
from pathlib import Path
import numpy as np
import requests
import mapbox_earcut as earcut
from lxml import etree
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parent.parent
# 2-km-Kacheln (Südwest-Ecke in km, UTM32): E ungerade, N gerade
TILES = [(e, n) for e in (531, 533) for n in (5380, 5382)]
E0, N0, SIZE = 531000, 5380000, 4000
STEP = 4  # Rasterweite Gelände in m
N = SIZE // STEP + 1
BASE = "https://opengeodata.lgl-bw.de/data"
URLS = {
    "dgm": BASE + "/dgm/dgm1_32_{e}_{n}_2_bw.zip",
    "lod2": BASE + "/lod2/LoD2_32_{e}_{n}_2_bw.zip",
    "dop": BASE + "/dop20/dop20rgb_32_{e}_{n}_2_bw.zip",
    "ndom": BASE + "/ndom1/ndom1_32_{e}_{n}_2_bw.zip",
}
OPTIONAL = {"ndom"}

def download(raw):
    for kind, url in URLS.items():
        for e, n in TILES:
            out = raw / f"{kind}_{e}_{n}.zip"
            if out.exists():
                continue
            u = url.format(e=e, n=n)
            print("lade", u, flush=True)
            try:
                with requests.get(u, stream=True, timeout=600) as r:
                    r.raise_for_status()
                    tmp = out.with_suffix(".part")
                    with open(tmp, "wb") as f:
                        for chunk in r.iter_content(1 << 20):
                            f.write(chunk)
                    tmp.rename(out)
            except requests.RequestException as ex:
                if kind not in OPTIONAL:
                    sys.exit(f"Download fehlgeschlagen: {u}: {ex}")
                print("  übersprungen:", ex)

def members(raw, kind, suffixes):
    for z in sorted(raw.glob(f"{kind}_*.zip")):
        with zipfile.ZipFile(z) as zf:
            for name in zf.namelist():
                if name.lower().endswith(suffixes):
                    yield zf, name

def terrain(raw):
    acc = np.zeros((N, N)); cnt = np.zeros((N, N))
    for zf, name in members(raw, "dgm", (".xyz",)):
        a = np.fromstring(zf.read(name).decode(), sep=" ").reshape(-1, 3)
        col = np.rint((a[:, 0] - E0) / STEP).astype(int)
        row = np.rint((a[:, 1] - N0) / STEP).astype(int)
        m = (col >= 0) & (col < N) & (row >= 0) & (row < N)
        np.add.at(acc, (row[m], col[m]), a[m, 2]); np.add.at(cnt, (row[m], col[m]), 1)
    if not cnt.any():
        sys.exit("keine Geländedaten gefunden")
    h = acc / np.maximum(cnt, 1)
    if (cnt == 0).any():  # Lücken mit nächstem Wert füllen
        idx = ndimage.distance_transform_edt(cnt == 0, return_distances=False, return_indices=True)
        h = h[tuple(idx)]
    return h  # [row = Nord, col = Ost]

def georef_images(raw, kind):
    for zf, name in members(raw, kind, (".tif",)):
        tfw = re.sub(r"\.tif$", ".tfw", name, flags=re.I)
        img = Image.open(io.BytesIO(zf.read(name)))
        if tfw in zf.namelist():
            v = [float(x) for x in zf.read(tfw).split()]
            px, left, top = v[0], v[4] - v[0] / 2, v[5] - v[3] / 2
        else:  # GeoTIFF-Tags
            px = img.tag_v2[33550][0]
            tie = img.tag_v2[33922]
            left, top = tie[3], tie[4]
        yield img, left, top, px

def ortho(raw, out, res=4096):
    canvas = Image.new("RGB", (res, res), (96, 120, 72))
    s = res / SIZE
    for img, left, top, px in georef_images(raw, "dop"):
        w, h = max(1, round(img.width * px * s)), max(1, round(img.height * px * s))
        canvas.paste(img.convert("RGB").resize((w, h), Image.LANCZOS),
                     (round((left - E0) * s), round((N0 + SIZE - top) * s)))
    canvas.save(out, quality=82)

def ortho_tiles(raw, out, tile=256, px_per_tile=1024):
    """Scharfe Bodenkacheln (25 cm) für Ortskern und Teck; das Spiel lädt nur die vier um die Figur."""
    boxes = [(1536, 2816, 768, 2560), (2816, 4000, 1280, 2304)]  # Ost von/bis, Nord von/bis
    want = {(i, j) for x0, x1, n0, n1 in boxes for i in range(x0 // tile, -(-x1 // tile)) for j in range(n0 // tile, -(-n1 // tile))}
    want = {(i, j) for i, j in want if (i + 1) * tile <= SIZE and (j + 1) * tile <= SIZE}
    out.mkdir(parents=True, exist_ok=True)
    s = px_per_tile / tile
    canvas = {k: Image.new("RGB", (px_per_tile, px_per_tile), (96, 120, 72)) for k in want}
    for img, left, top, px in georef_images(raw, "dop"):
        e, n = left - E0, top - N0  # linke obere Ecke, örtlich
        for (i, j), c in canvas.items():
            x0, n1 = i * tile, (j + 1) * tile
            if x0 + tile <= e or x0 >= e + img.width * px or n1 <= n - img.height * px or n1 - tile >= n:
                continue
            ax, bx = max(x0, e), min(x0 + tile, e + img.width * px)
            an, bn = min(n1, n), max(n1 - tile, n - img.height * px)
            part = img.crop((round((ax - e) / px), round((n - an) / px), round((bx - e) / px), round((n - bn) / px))).convert("RGB")
            w, h = round((bx - ax) * s), round((an - bn) * s)
            if w > 0 and h > 0:
                c.paste(part.resize((w, h), Image.LANCZOS), (round((ax - x0) * s), round((n1 - an) * s)))
    for (i, j), c in canvas.items():
        c.save(out / f"{i}_{j}.jpg", quality=78)
    (out / "index.json").write_text(json.dumps(sorted(f"{i}_{j}" for i, j in want)))

def tri_polygon(rings):
    """3D-Polygon (Außenring + Löcher) in Dreiecke zerlegen."""
    rings = [r[:-1] if np.allclose(r[0], r[-1]) else r for r in rings]
    rings = [r for r in rings if len(r) >= 3]
    if not rings:
        return []
    o = rings[0]
    nrm = np.sum(np.cross(o - o[0], np.roll(o, -1, axis=0) - o[0]), axis=0)
    drop = int(np.argmax(np.abs(nrm)))
    keep = [i for i in range(3) if i != drop]
    pts = np.vstack(rings)
    ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
    idx = earcut.triangulate_float64(pts[:, keep].astype(np.float64), ends)
    return [pts[i] for i in idx]

PARTS = []  # je Gebäude: Wand von/bis, Dach von/bis, amtliche Funktion
mark = [0, 0]
def buildings(raw, hmin):
    roof, wall = [], []
    gml = "{http://www.opengis.net/gml}"
    seen = set()
    for zf, name in members(raw, "lod2", (".gml", ".xml")):
        with zf.open(name) as f:
            for _, el in etree.iterparse(f, huge_tree=True, resolve_entities=False):
                tag = el.tag.rsplit("}", 1)[-1] if isinstance(el.tag, str) else ""
                if tag in ("RoofSurface", "WallSurface"):
                    target = roof if tag == "RoofSurface" else wall
                    for poly in el.iter(gml + "Polygon"):
                        rings = []
                        for pl in poly.iter(gml + "posList"):
                            a = np.fromstring(pl.text, sep=" ").reshape(-1, 3)
                            rings.append(a)
                        if not rings:
                            continue
                        key = rings[0].round(2).tobytes()
                        c = rings[0].mean(axis=0)
                        if key in seen or not (E0 <= c[0] <= E0 + SIZE and N0 <= c[1] <= N0 + SIZE):
                            continue
                        seen.add(key)
                        for p in tri_polygon(rings):
                            target.append((p[0] - E0, p[2] - hmin, -(p[1] - N0)))
                elif tag == "Building":
                    fn = next((c.text for c in el if isinstance(c.tag, str) and c.tag.endswith("}function")), "") or ""
                    if len(roof) > mark[1]:
                        PARTS.append((mark[0], len(wall), mark[1], len(roof), fn))
                    mark[:] = [len(wall), len(roof)]
                elif tag in ("cityObjectMember",):
                    el.clear()
    return np.array(wall, np.float32).reshape(-1, 3), np.array(roof, np.float32).reshape(-1, 3)

def vanished(raw, wall, roof, photo, tiles, out):
    """Häuser aussortieren, die Luftbild oder Höhenmodell nicht mehr zeigen; Masten merken."""
    dom = [(np.array(i, np.float32), l - E0, t - N0, px) for i, l, t, px in georef_images(raw, "ndom")]
    def height(x, n):
        v = [a[int((t - n) / px), int((x - l) / px)] for a, l, t, px in dom if 0 <= (t - n) / px < a.shape[0] and 0 <= (x - l) / px < a.shape[1]]
        return float(v[0]) if v else np.nan
    O = np.asarray(Image.open(photo).convert("RGB")).astype(np.float32); s = O.shape[0] / SIZE; cache = {}
    def color(x, n):
        k = (int(x // 256), int(n // 256))
        if k not in cache:
            f = tiles / f"{k[0]}_{k[1]}.jpg"; cache[k] = np.asarray(Image.open(f).convert("RGB")).astype(np.float32) if f.exists() else None
        t = cache[k]
        return O[min(len(O) - 1, int((SIZE - n) * s)), min(len(O) - 1, int(x * s))] if t is None else t[min(1023, int(((k[1] + 1) * 256 - n) * 4)), min(1023, int((x - k[0] * 256) * 4))]
    w = np.array([[i, j, 8 - i - j] for i in range(1, 7) for j in range(1, 8 - i)]) / 8
    kw, kr, rows = np.ones(len(wall), bool), np.ones(len(roof), bool), []
    for w0, w1, r0, r1, fn in PARTS:
        t = roof[r0:r1].reshape(-1, 3, 3)
        ab, ac = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]; area = np.abs(ab[:, 0] * ac[:, 2] - ac[:, 0] * ab[:, 2]) / 2
        p = np.einsum("kv,tvc->tkc", w, t[area > .2]).reshape(-1, 3)
        if not len(p):
            continue
        p = p[:: max(1, len(p) // 200)]
        h = np.array([height(a[0], -a[2]) for a in p]); c = np.array([color(a[0], -a[2]) for a in p])
        green = float(((c[:, 1] > c[:, 0] * 1.03) & (c[:, 1] > c[:, 2] * 1.03)).mean()); med = float(np.nanmedian(h)) if np.isfinite(h).any() else -1
        x, n = p[:, 0].mean(), -p[:, 2].mean(); body = float(roof[r0:r1, 1].max() - wall[w0:w1, 1].min()) if w1 > w0 else 0
        rough = float(c.mean(1).std())
        rows.append([round(float(x), 1), round(float(n), 1), round(float(area.sum())), round(body, 1), round(med, 1), round(green, 2), round(rough, 1), fn])
        mast = area.sum() < 30 and len(t) > 14 and body > 12
        flat = fn.endswith(("_2463", "_2740", "_2729"))  # Hang- und Tiefgaragen liegen auf Geländehöhe
        if mast or (0 <= med < 1.5 and area.sum() > 3 and (not flat or green > .7 or abs(x - 2274) + abs(n - 1411) < 6)):
            kw[w0:w1] = False; kr[r0:r1] = False; rows[-1].append("mast" if mast else "weg")
    (out / "pruefung.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
    print("entfernt:", sum(len(r) > 8 for r in rows), "von", len(rows))
    kinds = {"2463": "garage", "2723": "shed", "2721": "scheune", "2140": "warehouse", "2112": "workshop", "1123": "farm", "2729": "shed", "2724": "shed"}
    (out / "arten.json").write_text(json.dumps({"art": [[r[0], r[1], kinds[r[7][-4:]]] for r in rows if len(r) == 8 and r[7][-4:] in kinds],
        "mast": [[r[0], r[1], r[3]] for r in rows if r[-1] == "mast"]}, separators=(",", ":")))
    return wall[kw], roof[kr]

def trees(raw, hmin, h, blocked):
    out = []
    for img, left, top, px in georef_images(raw, "ndom"):
        a = np.array(img, dtype=np.float32)
        peak = (a == ndimage.maximum_filter(a, size=max(3, int(6 / px)))) & (a > 4) & (a < 45)
        for r, c in zip(*np.nonzero(peak)):
            x, north = left + (c + .5) * px - E0, top - (r + .5) * px - N0
            if 0 <= x < SIZE and 0 <= north < SIZE and not blocked[int(north), int(x)]:
                y = h[round(north / STEP), round(x / STEP)] - hmin
                out.append((x, y, -north, a[r, c]))
    return np.array(out, np.float32).reshape(-1, 4)

def footprint_mask(*meshes):
    m = np.zeros((SIZE + 1, SIZE + 1), bool)
    for mesh in meshes:
        for t in mesh.reshape(-1, 3, 3):
            xs, zs = t[:, 0], -t[:, 2]
            m[max(0, int(zs.min())):int(zs.max()) + 2, max(0, int(xs.min())):int(xs.max()) + 2] = True
    return ndimage.binary_dilation(m, iterations=2)

def to_utm(lat, lon):
    a, f = 6378137.0, 1 / 298.257223563
    k0, e2 = 0.9996, f * (2 - f); ep2 = e2 / (1 - e2)
    p, l = math.radians(lat), math.radians(lon) - math.radians(9)
    nu = a / math.sqrt(1 - e2 * math.sin(p) ** 2)
    T, C, A = math.tan(p) ** 2, ep2 * math.cos(p) ** 2, math.cos(p) * l
    M = a * ((1 - e2/4 - 3*e2**2/64 - 5*e2**3/256) * p - (3*e2/8 + 3*e2**2/32 + 45*e2**3/1024) * math.sin(2*p)
             + (15*e2**2/256 + 45*e2**3/1024) * math.sin(4*p) - (35*e2**3/3072) * math.sin(6*p))
    x = 500000 + k0 * nu * (A + (1-T+C)*A**3/6 + (5-18*T+T*T+72*C-58*ep2)*A**5/120)
    y = k0 * (M + nu * math.tan(p) * (A*A/2 + (5-T+9*C+4*C*C)*A**4/24 + (61-58*T+T*T+600*C-330*ep2)*A**6/720))
    return x, y

PBF = "https://download.geofabrik.de/europe/germany/baden-wuerttemberg/stuttgart-regbez-latest.osm.pbf"
BBOX = (48.55, 9.40, 48.63, 9.50)  # Süd, West, Nord, Ost

# nur Baudenkmäler und öffentliche Häuser, deren Fassade von Hand nachgebaut ist
LANDMARKS = {("teckstrasse", n) for n in ("11", "15", "17", "19")} | {("kirchheimerstrasse", "51"), ("kirchheimerstrasse", "53"),
    ("marktstrasse", "4"), ("marktstrasse", "6"), ("marktstrasse", "12"), ("steigstrasse", "3"), ("kirchstrasse", "3"),
    ("bahnhofstrasse", "16"), ("eisenbahnstrasse", "1"), ("rathausstrasse", "8"), ("beurenerstrasse", "20"),
    ("wehrbachstrasse", "6"), ("wehrbachstrasse", "8"), ("wehrbachstrasse", "6-8")}
def landmark(t):
    s = re.sub(r"str\.?$", "strasse", t.get("addr:street", "").lower().replace("ß", "ss").replace("-", "").replace(" ", ""))
    return (s, t.get("addr:housenumber", "").lower()) in LANDMARKS and t.get("addr:city", "Owen").startswith("Owen")

# Ausstattung: Mauern, Zäune, Hecken, Bänke, Brunnen, Spiel- und Sportflächen, Gebäudeart
POINTS = {"amenity": {"bench", "fountain", "waste_basket", "drinking_water", "post_box", "recycling"}, "highway": {"bus_stop", "street_lamp"},
          "historic": {"wayside_cross", "memorial"}, "natural": {"tree"}, "playground": None, "man_made": {"water_well"}}
AREAS = {"leisure": {"pitch", "playground", "garden", "track"}, "landuse": {"cemetery", "vineyard", "orchard"}, "amenity": {"parking", "fountain", "grave_yard"}, "natural": {"water"}}
def detail(o):
    t = {x.k: x.v for x in o.tags}
    hit = lambda table: next((f"{k}={t[k]}" for k, v in table.items() if k in t and (v is None or t[k] in v)), None)
    if o.is_node():
        return hit(POINTS)
    if "barrier" in t and t["barrier"] in ("wall", "fence", "hedge", "city_wall", "retaining_wall", "guard_rail"):
        return "barrier=" + t["barrier"]
    if "building" in t:
        return "building=" + t["building"]
    return hit(AREAS)

def read_osm(path):
    """Straßen, Gewässer und benannte Orte aus einem OSM-Auszug, im Overpass-Format."""
    import osmium
    inbox = lambda g: BBOX[0] <= g["lat"] <= BBOX[2] and BBOX[1] <= g["lon"] <= BBOX[3]
    out = []
    for o in osmium.FileProcessor(str(path)).with_locations():
        if not (o.is_node() or o.is_way()) or not len(o.tags):
            continue
        way_line = o.is_way() and ("highway" in o.tags or "waterway" in o.tags or o.tags.get("railway") == "rail")
        poi = "name" in o.tags and (any(k in o.tags for k in ("amenity", "historic", "leisure"))
                                    or o.tags.get("railway") == "station" or o.tags.get("natural") == "peak")
        house = "addr:housenumber" in o.tags and landmark({t.k: t.v for t in o.tags})
        extra = detail(o)
        if not (way_line or poi or house or extra):
            continue
        tags = {t.k: t.v for t in o.tags}
        if extra:
            tags["detail"] = extra
        if house:
            tags["landmark"] = "yes"
        if o.is_node():
            g = {"lat": o.location.lat, "lon": o.location.lon}
            if (poi or house or extra) and inbox(g):
                out.append({"tags": tags, **g})
            continue
        pts = [{"lat": n.location.lat, "lon": n.location.lon} for n in o.nodes if n.location.valid()]
        if not any(map(inbox, pts)):
            continue
        if extra and not way_line:
            out.append({"tags": {k: v for k, v in tags.items() if k in ("detail", "height", "sport", "surface", "building:levels", "building:colour", "building:material", "roof:colour", "roof:material")}, "line": pts})
            if not (poi or house):
                continue
        if way_line:
            out.append({"tags": tags, "geometry": pts})
        else:
            out.append({"tags": tags, "center": {k: sum(p[k] for p in pts) / len(pts) for k in ("lat", "lon")}})
    return out

def osm(raw):
    cache = raw / "osm6.json"
    if not cache.exists():
        pbf = raw / "region.osm.pbf"
        try:
            if not pbf.exists():
                print("lade", PBF, flush=True)
                with requests.get(PBF, stream=True, timeout=600, headers={"User-Agent": "owen-3d hobby project"}) as r:
                    r.raise_for_status()
                    tmp = raw / "region.part"
                    with open(tmp, "wb") as f:
                        for chunk in r.iter_content(1 << 20):
                            f.write(chunk)
                    tmp.rename(pbf)
            cache.write_text(json.dumps({"elements": read_osm(pbf)}))
            pbf.unlink()  # nur den kleinen Ausschnitt im Cache behalten
        except (requests.RequestException, RuntimeError) as ex:
            print("Karte: Download fehlgeschlagen:", ex, flush=True)
    roads, water, places, rails, houses, kinds, shapes, props = [], [], [], [], {}, [], [], []
    def local(lat, lon):
        x, y = to_utm(lat, lon)
        return [round(x - E0, 1), round(y - N0, 1)]
    inside = lambda p: 0 <= p[0] <= SIZE and 0 <= p[1] <= SIZE
    if cache.exists():
        elements = json.loads(cache.read_text())["elements"]
    else:  # ohne Karte weiterbauen, mit ein paar festen Orten
        print("WARNUNG: keine Straßenkarte, nutze Ersatzorte")
        elements = [{"type": "node", "lat": a, "lon": o, "tags": {"name": n, "historic": "yes"}} for n, a, o in
                    [("Rathaus", 48.5878, 9.4487), ("Marienkirche", 48.5870, 9.4470), ("Bahnhof", 48.5880, 9.4430), ("Burg Teck", 48.5878, 9.4683)]]
    for el in elements:
        t = el.get("tags", {})
        if "=" in t.get("detail", ""):  # fremde OSM-Tags namens detail ignorieren
            k, v = t["detail"].split("=", 1)
            if "line" in el:
                pts = [local(g["lat"], g["lon"]) for g in el["line"]]
                if any(map(inside, pts)):
                    if k == "building":
                        keep = {a: b for a, b in t.items() if a != "detail"}
                        if v != "yes" or keep:
                            kinds.append([round(sum(p[0] for p in pts) / len(pts), 1), round(sum(p[1] for p in pts) / len(pts), 1), v, keep] if keep else
                                         [round(sum(p[0] for p in pts) / len(pts), 1), round(sum(p[1] for p in pts) / len(pts), 1), v])
                    else:
                        shapes.append({"t": v, "p": pts, **({"s": t["sport"]} if "sport" in t else {}), **({"h": t["height"]} if "height" in t else {})})
                continue
            if "lat" in el and "geometry" not in el:
                p = local(el["lat"], el["lon"])
                if inside(p):
                    props.append([p[0], p[1], v])
        if t.get("landmark"):
            c = el.get("center") or el
            p = local(c["lat"], c["lon"])
            if inside(p):
                houses[f'{t["addr:street"]} {t["addr:housenumber"]}'] = p
        if "geometry" in el and ("highway" in t or "waterway" in t):
            pts = [local(g["lat"], g["lon"]) for g in el["geometry"]]
            if any(map(inside, pts)):
                (water if "waterway" in t else roads).append({"p": pts, "t": t.get("highway") or t.get("waterway"), "n": t.get("name")})
        elif "geometry" in el and t.get("railway") == "rail":
            pts = [local(g["lat"], g["lon"]) for g in el["geometry"]]
            if any(map(inside, pts)):
                rails.append({"p": pts, "siding": "service" in t})
        elif "name" in t:
            c = el.get("center") or el
            if "lat" in c:
                p = local(c["lat"], c["lon"])
                if inside(p) and t["name"] not in [q["n"] for q in places]:
                    rank = 0 if ("historic" in t or t.get("railway") or t.get("natural") or t.get("amenity") in ("townhall", "place_of_worship", "school")) else 1
                    places.append({"n": t["name"], "p": p, "r": rank})
    key = re.compile(r"teck|rathaus|marienkirche|bahnhof|^owen$", re.I)
    places.sort(key=lambda q: (not key.search(q["n"]), q["r"], q["n"]))
    return {"roads": roads, "water": water, "rails": rails, "places": places[:40], "houses": houses, "kinds": kinds, "shapes": shapes, "props": props}

def roof_colors(roof, photo, out):
    """Je Gebäude die Dachfarbe aus dem Luftbild (sonnige Seite), als 3 Byte je Dachdreieck."""
    img = np.asarray(Image.open(photo).convert("RGB")).astype(np.float32); s = img.shape[0] / SIZE
    t = roof.reshape(-1, 3, 3)
    # Dreiecke mit gemeinsamen Eckpunkten gehören zu einem Gebäude
    _, ids = np.unique(np.round(t.reshape(-1, 3) * 5).astype(int), axis=0, return_inverse=True)
    ids = ids.reshape(-1, 3)
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    a = np.concatenate([ids[:, 0], ids[:, 0]]); b = np.concatenate([ids[:, 1], ids[:, 2]]); n = ids.max() + 1
    lab = connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(n, n)), directed=False)[1][ids[:, 0]]
    w = np.array([[i, j, 6 - i - j] for i in range(1, 5) for j in range(1, 6 - i)]) / 6
    p = np.einsum("kv,tvc->tkc", w, t)
    px = img[np.clip((-p[..., 2] * -1 + SIZE) * s, 0, img.shape[0] - 1).astype(int), np.clip(p[..., 0] * s, 0, img.shape[1] - 1).astype(int)]
    res = np.zeros((len(t), 3), np.uint8)
    order = np.argsort(lab, kind="stable"); cuts = np.flatnonzero(np.diff(lab[order])) + 1
    for g in np.split(order, cuts):
        c = px[g].reshape(-1, 3); lum = c.sum(1)
        res[g] = np.median(c[lum >= np.median(lum)], axis=0)
    res.tofile(out)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default=ROOT / "raw", type=Path)
    ap.add_argument("--out", default=ROOT / "web" / "data", type=Path)
    ap.add_argument("--no-download", action="store_true")
    args = ap.parse_args()
    args.raw.mkdir(exist_ok=True); args.out.mkdir(parents=True, exist_ok=True)
    if not args.no_download:
        download(args.raw)
    h = terrain(args.raw); hmin = float(h.min())
    (h - hmin).astype(np.float32).tofile(args.out / "terrain.bin")
    ortho(args.raw, args.out / "ortho.jpg")
    ortho_tiles(args.raw, args.out / "boden")
    wall, roof = buildings(args.raw, hmin)
    if not len(roof):
        sys.exit("keine Gebäude gefunden")
    wall, roof = vanished(args.raw, wall, roof, args.out / "ortho.jpg", args.out / "boden", args.out)
    wall.tofile(args.out / "walls.bin"); roof.tofile(args.out / "roofs.bin")
    roof_colors(roof, args.out / "ortho.jpg", args.out / "dachfarbe.bin")
    tr = trees(args.raw, hmin, h, footprint_mask(wall, roof))
    tr.tofile(args.out / "trees.bin")
    (args.out / "map.json").write_text(json.dumps(osm(args.raw), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (args.out / "meta.json").write_text(json.dumps({"size": SIZE, "step": STEP, "n": N, "hmin": hmin}))
    print(f"fertig: {len(wall)//3} Wand-, {len(roof)//3} Dach-Dreiecke, {len(tr)} Bäume")

if __name__ == "__main__":
    main()
