"""Schneidet zu jedem Haus die besten Fassadenansichten aus freien 360-Grad-Strassenfotos (Panoramax, CC-BY-SA 4.0) entzerrt aus.
Dient nur als Arbeitsvorlage zum Nachbauen, die Bilder werden nicht Teil des Spiels."""
import collections, io, json, math, os, time, urllib.error, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from pyproj import Transformer
OUT = 'fassaden'; os.makedirs(OUT, exist_ok=True)
UA = {'User-Agent': 'owen-in-3d (github.com/TheKeks/owen-in-3d)'}
def get(u):
    for k in range(7):  # langsam laden und bei 429 so lange warten, wie der Server es will
        time.sleep(1.2)
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(min(120, int(e.headers.get('Retry-After') or 15 * (k + 1))))
    raise RuntimeError('Server ausgelastet')
tf = Transformer.from_crs(4326, 25832, always_xy=True)
pics = {}
a = 9.425
while a < 9.475:
    b = 48.574
    while b < 48.61:
        j = json.loads(get(f'https://api.panoramax.xyz/api/search?bbox={a:.4f},{b:.4f},{a+.005:.4f},{b+.004:.4f}&limit=1000'))
        for f in j['features']:
            p = f['properties']; io_ = p.get('pers:interior_orientation') or {}
            x, y = tf.transform(*f['geometry']['coordinates'][:2])
            pics[f['id']] = dict(x=x - 531000, n=y - 5380000, az=p.get('view:azimuth'), fov=io_.get('field_of_view'), sd=f['assets']['sd']['href'], t=p['datetime'], roll=p.get('pers:roll') or 0, pitch=p.get('pers:pitch') or 0)
        b += .004
    a += .005
pics = [p for p in pics.values() if p['az'] is not None and p['fov'] in (360, 100)]
print('Bilder', collections.Counter(p['fov'] for p in pics))
W = np.fromfile('web/data/walls.bin', '<f4').reshape(-1, 3, 3).astype(float)
H = np.fromfile('web/data/terrain.bin', '<f4').reshape(1001, 1001)
ground = lambda x, n: float(H[min(1000, max(0, round(n / 4))), min(1000, max(0, round(x / 4)))])
par = {}
def find(k):
    while par[k] != k: par[k] = par[par[k]]; k = par[k]
    return k
K = np.round(W * 5).astype(int)
for t in K:
    q = [tuple(v) for v in t]
    for v in q: par.setdefault(v, v)
    par[find(q[1])] = find(q[0]); par[find(q[2])] = find(q[0])
faces = {}
for t, k in zip(W, K):
    nn = np.cross(t[1] - t[0], t[2] - t[0]); nn[1] = 0; l = np.hypot(nn[0], nn[2])
    if l < 1e-6: continue
    nn /= l
    if nn[0] < -1e-3 or (abs(nn[0]) <= 1e-3 and nn[2] < 0): nn = -nn
    key = (find(tuple(k[0])), round(math.atan2(nn[2], nn[0]) * 20), round(t[0] @ nn * 2)); faces.setdefault(key, [nn, []])[1].append(t)
houses = collections.defaultdict(list); segs = []
for (b, *_), (nn, ts) in faces.items():
    P = np.array(ts).reshape(-1, 3); tx = np.array([-nn[2], 0, nn[0]]); u = P @ tx; d = P[0] @ nn
    f = dict(n=nn, t=tx, d=d, a=u.min(), b=u.max(), lo=P[:, 1].min(), hi=P[:, 1].max()); houses[b].append(f)
    p0, p1 = nn * d + tx * f['a'], nn * d + tx * f['b']; segs.append((p0[0], p0[2], p1[0], p1[2], b, f['hi'] - f['lo']))
S = np.array([s[:4] for s in segs]); SB = [s[4] for s in segs]; SH = np.array([s[5] for s in segs]); ids = {b: i for i, b in enumerate(houses)}; SI = np.array([ids[b] for b in SB])
def blocked(px, pz, qx, qz, own):
    near = (np.minimum(S[:, 0], S[:, 2]) < max(px, qx)) & (np.maximum(S[:, 0], S[:, 2]) > min(px, qx)) & (np.minimum(S[:, 1], S[:, 3]) < max(pz, qz)) & (np.maximum(S[:, 1], S[:, 3]) > min(pz, qz)) & (SI != own) & (SH > 2)
    s = S[near]; rx, rz = qx - px, qz - pz; sx, sz = s[:, 2] - s[:, 0], s[:, 3] - s[:, 1]; den = rx * sz - rz * sx; den[np.abs(den) < 1e-9] = 1e-9
    t = ((s[:, 0] - px) * sz - (s[:, 1] - pz) * sx) / den; u = ((s[:, 0] - px) * rz - (s[:, 1] - pz) * rx) / den
    return bool(((t > .02) & (t < .97) & (u > 0) & (u < 1)).any())
X = np.array([p['x'] for p in pics]); N = np.array([p['n'] for p in pics]); jobs = []
for b, fs in houses.items():
    top = max(f['hi'] for f in fs); lo = min(f['lo'] for f in fs)
    if top - lo < 3.6: continue
    c = np.mean([f['n'] * f['d'] + f['t'] * (f['a'] + f['b']) / 2 for f in fs], axis=0); cand = []
    for f in fs:
        w = f['b'] - f['a']
        if w < 4.5 or f['hi'] - f['lo'] < 3: continue
        m = f['n'] * f['d'] + f['t'] * (f['a'] + f['b']) / 2; out = f['n'] * (1 if (m - c) @ f['n'] > 0 else -1)
        dist = np.hypot(X - m[0], -N - m[2]); best = None
        for i in np.argsort(dist)[:40]:
            if dist[i] > 42: break
            v = np.array([X[i] - m[0], 0, -N[i] - m[2]]); front = v @ out
            if front < 2.5 or front / dist[i] < .35: continue
            if pics[i]['fov'] == 100:
                az = math.degrees(math.atan2(m[0] - X[i], -(m[2] + N[i]))); dd = (az - pics[i]['az'] + 540) % 360 - 180
                if abs(dd) > 36: continue
            q = sum(not blocked(X[i], -N[i], *(f['n'] * f['d'] + f['t'] * (f['a'] + w * s))[[0, 2]], ids[b]) for s in (.15, .5, .85)) / 3
            if q < .6: continue
            s = q * (front / dist[i]) / max(8, dist[i]) * min(w, 14) * (1 if pics[i]['fov'] == 360 else .6)
            if best is None or s > best[0]: best = (s, i)
        if best: cand.append((best[0], best[1], f, out))
    cand.sort(key=lambda c: -c[0]); jobs += [(c_[0], c_[1], c_[2], c_[3], (c[0], -c[2])) for c_ in cand[:2]]
print('Ansichten', len(jobs), 'Haeuser', len({j[4] for j in jobs}))
jobs.sort(key=lambda j: (round(pics[j[1]]['n'] / 40), j[4], -j[0]))
cache, font, tiles, meta = {}, ImageFont.load_default(18), [], []
def image(i):
    if i not in cache:
        if len(cache) > 120: cache.pop(next(iter(cache)))
        cache[i] = np.asarray(Image.open(io.BytesIO(get(pics[i]['sd']))).convert('RGB'))
    return cache[i]
wanted = len({j[1] for j in jobs}); print('Fotos', wanted)
for s, i, f, out, c in jobs:
    try: im = image(i)
    except Exception as e: print('fehlt', e); continue
    p = pics[i]; h, w = im.shape[:2]; cam = np.array([p['x'], ground(p['x'], p['n']) + 2.4, -p['n']]); right = f['t'] * (1 if np.cross(out, [0, 1, 0]) @ f['t'] < 0 else -1)
    u0, u1 = sorted((f['a'] * (f['t'] @ right), f['b'] * (f['t'] @ right))); M = 1.8; y0, y1 = f['lo'] - .4, f['hi'] + 3.2
    sc = min(500 / (u1 - u0 + 2 * M), 360 / (y1 - y0)); gw, gh = int((u1 - u0 + 2 * M) * sc), int((y1 - y0) * sc)
    U, Y = np.meshgrid(u0 - M + np.arange(gw) / sc, y1 - np.arange(gh) / sc); base = f['n'] * f['d']
    D = [base[k] + right[k] * U - cam[k] for k in (0, 2)]; dy = Y - cam[1]; az = np.degrees(np.arctan2(D[0], -D[1])) - p['az']; az = (az + 540) % 360 - 180; r = np.hypot(*D); el = np.degrees(np.arctan2(dy, r))
    if p['fov'] == 360: px, py = (az / 360 + .5) * w, (.5 - el / 180) * h
    else: k = w / 2 / math.tan(math.radians(50)); px, py = w / 2 + np.tan(np.radians(az)) * k, h / 2 - np.tan(np.radians(el)) / np.cos(np.radians(az)) * k
    crop = im[np.clip(py, 0, h - 1).astype(int), np.clip(px, 0, w - 1).astype(int) if p['fov'] != 360 else px.astype(int) % w]
    t = Image.new('RGB', (510, 395), '#111'); t.paste(Image.fromarray(crop), (5, 30)); d = ImageDraw.Draw(t)
    d.rectangle((5 + M * sc, 30 + 3.2 * sc, 5 + gw - M * sc, 30 + gh - .4 * sc), outline='#ff0', width=1)
    d.text((5, 4), f"{len(tiles)}  {c[0]:.0f},{c[1]:.0f}  {'NOSW'[round(math.degrees(math.atan2(out[0], -out[2])) / 90) % 4]}  {u1-u0:.0f}x{f['hi']-f['lo']:.0f}m  d{math.hypot(*(cam - base - f['t'] * (f['a'] + f['b']) / 2)[[0, 2]]):.0f} {p['fov']}", fill='#ff0', font=font)
    meta.append([len(tiles), round(c[0], 1), round(c[1], 1), round(float(out[0]), 2), round(float(-out[2]), 2), round(u1 - u0, 1), round(f['hi'] - f['lo'], 1)]); tiles.append(t)
for k in range(0, len(tiles), 12):
    sh = Image.new('RGB', (1530, 1580))
    for q, t in enumerate(tiles[k:k + 12]): sh.paste(t, (q % 3 * 510, q // 3 * 395))
    sh.save(f'{OUT}/{k // 12:02d}.jpg', quality=82)
json.dump(meta, open(f'{OUT}/meta.json', 'w')); print('Boegen', -(-len(tiles) // 12))
