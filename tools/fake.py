"""Kleine Testdaten im LGL-Format (kein echtes Owen!)."""
import io, json, sys, zipfile, random, math
from pathlib import Path
import numpy as np
from PIL import Image
raw = Path(sys.argv[1]); raw.mkdir(parents=True, exist_ok=True)
random.seed(1)
hf = lambda x, y: 380 + 250*math.exp(-((x-534500)**2+(y-5382000)**2)/6e5) + abs(x-532600)*0.02
for e in (531, 533):
    for n in (5380, 5382):
        xs, ys = np.meshgrid(np.arange(e*1000, e*1000+2000, 4), np.arange(n*1000, n*1000+2000, 4))
        a = np.c_[xs.ravel(), ys.ravel(), [hf(x, y) for x, y in zip(xs.ravel(), ys.ravel())]]
        with zipfile.ZipFile(raw/f"dgm_{e}_{n}.zip", "w") as z:
            b = io.StringIO(); np.savetxt(b, a, fmt="%.2f"); z.writestr("t.xyz", b.getvalue())
        with zipfile.ZipFile(raw/f"dop_{e}_{n}.zip", "w") as z:
            im = np.random.randint(0, 30, (500, 500, 3), np.uint8) + np.array([80, 120, 60], np.uint8)
            b = io.BytesIO(); Image.fromarray(im).save(b, "TIFF"); z.writestr("o.tif", b.getvalue())
            z.writestr("o.tfw", f"4\n0\n0\n-4\n{e*1000+2}\n{(n+2)*1000-2}\n")
def poly(kind, pts):
    s = " ".join(f"{v:.2f}" for p in pts+[pts[0]] for v in p)
    return f"<b:{kind}><g:Polygon><g:exterior><g:LinearRing><g:posList>{s}</g:posList></g:LinearRing></g:exterior></g:Polygon></b:{kind}>"
body = []
for _ in range(250):
    x, y = 532600+random.gauss(0, 220), 5382000+random.gauss(0, 220); w, d = 10, 8; z = hf(x, y); t = z+6; r = z+9
    c = [(x, y), (x+w, y), (x+w, y+d), (x, y+d)]
    s = "".join(poly("WallSurface", [(*c[i], z), (*c[(i+1)%4], z), (*c[(i+1)%4], t), (*c[i], t)]) for i in range(4))
    m = y+d/2
    s += poly("RoofSurface", [(x, y, t), (x+w, y, t), (x+w, m, r), (x, m, r)])
    s += poly("RoofSurface", [(x, m, r), (x+w, m, r), (x+w, y+d, t), (x, y+d, t)])
    body.append(f"<c:cityObjectMember>{s}</c:cityObjectMember>")
with zipfile.ZipFile(raw/"lod2_531_5382.zip", "w") as z:
    z.writestr("a.gml", '<c:CityModel xmlns:c="urn:c" xmlns:b="urn:b" xmlns:g="http://www.opengis.net/gml">'+"".join(body)+"</c:CityModel>")
def way(tags, pts): return {"type": "way", "tags": tags, "geometry": [{"lat": a, "lon": b} for a, b in pts]}
(raw/"osm4.json").write_text(json.dumps({"elements": [
    way({"highway": "primary", "name": "Teststraße"}, [(48.575, 9.44), (48.59, 9.446), (48.605, 9.45)]),
    way({"railway": "rail"}, [(48.575, 9.442), (48.588, 9.443)]),
    way({"railway": "rail"}, [(48.588, 9.443), (48.605, 9.444)]),
    way({"waterway": "river"}, [(48.57, 9.45), (48.60, 9.452)]),
    {"type": "node", "lat": 48.587, "lon": 9.448, "tags": {"name": "Testplatz", "amenity": "townhall"}}]}))
