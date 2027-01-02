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
            if e.code not in (429, 500, 502, 503, 504): raise
            time.sleep(min(120, int(e.headers.get('Retry-After') or 15 * (k + 1))))
    raise RuntimeError('Server ausgelastet')
tf = Transformer.from_crs(4326, 25832, always_xy=True)
pics = {}
os.makedirs('bilder', exist_ok=True)
def picture(p):
    f = 'bilder/' + p['id'] + '.jpg'
    if not os.path.exists(f): open(f, 'wb').write(get(p['sd']))
    return np.asarray(Image.open(f).convert('RGB'))
a = 9.425
while a < 9.475:
    b = 48.574
    while b < 48.61:
        j = json.loads(get(f'https://api.panoramax.xyz/api/search?bbox={a:.4f},{b:.4f},{a+.005:.4f},{b+.004:.4f}&limit=1000'))
        for f in j['features']:
            p = f['properties']; io_ = p.get('pers:interior_orientation') or {}
            x, y = tf.transform(*f['geometry']['coordinates'][:2])
            pics[f['id']] = dict(id=f['id'], seq=f['collection'], x=x - 531000, n=y - 5380000, az=p.get('view:azimuth'), fov=io_.get('field_of_view'), sd=f['assets']['sd']['href'], t=p['datetime'], roll=p.get('pers:roll') or 0, pitch=p.get('pers:pitch') or 0)
        b += .004
    a += .005
pics = sorted((p for p in pics.values() if p['az'] is not None and p['fov'] in (360, 100)), key=lambda p: (p['seq'], p['t']))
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
# --- Kameralage aus der Dachsilhouette ---
R = np.fromfile('web/data/roofs.bin', '<f4').reshape(-1, 3, 3).astype(float)
def edge_points(tris):
    out = []
    for a, b in ((0, 1), (1, 2), (2, 0)):
        d = tris[:, b] - tris[:, a]; L = np.linalg.norm(d, axis=1)
        for k in range(0, 16): m = L * 2 > k; out.append(tris[m, a] + d[m] * (k / np.maximum(1, np.ceil(L[m] * 2)))[:, None])
    return np.concatenate(out)
EP = edge_points(R); EP = EP[np.unique(np.round(EP * 3).astype(int), axis=0, return_index=True)[1]]
def rot(yaw, pitch, roll):
    a, b, c = np.radians([yaw, pitch, roll]); Ry = np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]])   # x rechts, y vorn, z oben
    Rx = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]]); Rz = np.array([[np.cos(c), 0, np.sin(c)], [0, 1, 0], [-np.sin(c), 0, np.cos(c)]])
    return Ry @ Rx @ Rz                                                                                                    # Kamera -> Welt
def skyline(im, fov):  # je Spalte: erste Zeile, ab der es dauerhaft kein Himmel mehr ist
    g = im.astype(np.float32).mean(2); h, w = g.shape; c = np.cumsum(np.vstack([np.zeros((1, w), np.float32), g]), 0); k = 7
    up = (c[k:-k] - c[:-2 * k]) / k; dn = (c[2 * k:] - c[k:-k]) / k; hit = np.abs(dn - up) > 26; hit[:6] = False
    lo = h // 2 + h // 12 if fov == 360 else h; row = np.where(hit[:lo].any(0), hit[:lo].argmax(0) + k, lo); return row
def rays(p, w, h, px, py):  # Bildpunkt -> Richtung in Kamerakoordinaten
    if p['fov'] == 360: az, el = (px / w - .5) * 2 * np.pi, (.5 - py / h) * np.pi; return np.stack([np.sin(az) * np.cos(el), np.cos(az) * np.cos(el), np.sin(el)], -1)
    f = w / 2 / math.tan(math.radians(50)); d = np.stack([(px - w / 2) / f, np.ones_like(px, float), (h / 2 - py) / f], -1); return d / np.linalg.norm(d, axis=-1, keepdims=True)
def observe(p):
    im = picture(p); h, w = im.shape[:2]; row = skyline(im, p['fov']); px = np.arange(4, w - 4, 4); return rays(p, w, h, px.astype(float), row[px].astype(float)), row[px] >= (h if p['fov'] != 360 else h // 2 + h // 12) - 1
def cost(p, obs, near, e, n, up, yaw, pitch, roll):
    D, bad = obs; q = near - np.array([p['x'] + e, p['g'] + 2.3 + up, -(p['n'] + n)]); r = np.hypot(q[:, 0], q[:, 2]); ok = (r > 3) & (r < 75)
    az = (np.degrees(np.arctan2(q[ok, 0], -q[ok, 2])) % 360).astype(int) % 360; el = np.degrees(np.arctan2(q[ok, 1], r[ok])); pr = np.full(360, -99.); np.maximum.at(pr, az, el)
    W_ = D @ rot(p['az'] + yaw, pitch, roll).T; a2 = (np.degrees(np.arctan2(W_[:, 0], W_[:, 1])) % 360).astype(int) % 360; e2 = np.degrees(np.arcsin(np.clip(W_[:, 2], -1, 1)))
    m = (pr[a2] > 3) & ~bad
    if m.sum() < 25: return 9.
    d = e2[m] - pr[a2][m]; return float(np.where(d > 0, np.minimum(d, 5), np.minimum(-d * 1.3, 6)).mean())   # Bäume dürfen höher sein
def nearby(p): return EP[(np.abs(EP[:, 0] - p['x']) < 85) & (np.abs(EP[:, 2] + p['n']) < 85)]
for p in pics: p['g'] = ground(p['x'], p['n'])
def way(i):  # Fahrtrichtung aus den Nachbarbildern
    a, b = pics[max(0, i - 2)], pics[min(len(pics) - 1, i + 2)]
    if a['seq'] != b['seq']: return None
    v = np.array([b['x'] - a['x'], b['n'] - a['n']]); L = np.hypot(*v); return v / L if L > 1 else None
MOUNT = {360: (0., 0., 0.), 100: (0., 0., 0.)}
def search(p, obs, near, v, start, steps, rounds=3):
    x = list(start); s = np.array([-v[1], v[0]]); f = lambda q: cost(p, obs, near, *(v * q[0] + s * q[1]), *q[2:]); best = f(x)
    for r in range(rounds):
        for k, (span, n) in enumerate(steps):
            if not span: continue
            base = x[k]
            for t in np.linspace(-span, span, n) / 2.2 ** r:
                q = list(x); q[k] = base + t; c = f(q)
                if c < best - 1e-6: best, x = c, q
    return best, x
def lage(i):
    p = pics[i]; v = way(i)
    if v is None: return None
    try: obs = observe(p)
    except Exception as e: return None
    near = nearby(p); mn = MOUNT[p['fov']]
    if len(near) < 200: return None
    res = [search(p, obs, near, v, [L, 0, 0, mn[0], mn[1], mn[2]], [(3, 7), (2.5, 7), (1, 5), (4, 9), (1.5, 5), (1.5, 5)]) for L in (-6, -3, 0, 3)]; return min(res)
def mount():  # feste Schräglage der Hauptstraßen-Kamera aus vielen Bildern gemeinsam
    idx = [i for i, p in enumerate(pics) if p['fov'] == 100 and way(i) is not None and len(nearby(p)) > 2500][::9][:45]; data = [(pics[i], observe(pics[i]), nearby(pics[i])) for i in idx]; print('Eichbilder', len(data))
    def f(q): c = sorted(cost(p, o, n, 0, 0, -.6, *q) for p, o, n in data); return float(np.mean(c[:len(c) * 2 // 3]))
    best = min((f(q), q) for q in itertools.product(range(-24, 25, 8), range(-10, 31, 8), range(-32, 33, 8)))
    for st in (4, 2, 1, .5): best = min([best] + [(f(q), q) for q in itertools.product(*[(c - st, c, c + st) for c in best[1]])])
    print('Halterung', best); return best[1]
if __name__ == '__main__':
    import itertools, multiprocessing; Pool = multiprocessing.get_context('fork').Pool
    # Welche Fotos sehen überhaupt Häuser?
    want = [i for i, p in enumerate(pics) if len(nearby(p)) > 900 and p['n'] > 350]; print('Fotos mit Haeusern', len(want))
    miss = [i for i in want if not os.path.exists('bilder/' + pics[i]['id'] + '.jpg')]; t0 = time.time()
    for i in miss:
        if time.time() - t0 > 100 * 60: print('Zeit um, Rest naechstes Mal', len(miss)); break
        try: picture(pics[i])
        except Exception as e: print('fehlt', e)
    want = [i for i in want if os.path.exists('bilder/' + pics[i]['id'] + '.jpg')]; print('geladen', len(want))
    g = [i for i in want if pics[i]['fov'] == 100]
    if g: MOUNT[100] = mount()
    sheet = Image.new('RGB', (1800, 1400))
    for k, i in enumerate(g[::max(1, len(g) // 9)][:9]):
        im = Image.fromarray(picture(pics[i])); d = ImageDraw.Draw(im); row = skyline(np.asarray(im), 100); d.line([(x, int(row[x])) for x in range(0, im.size[0], 4)], fill='#f0f', width=4); sheet.paste(im.resize((600, int(600 * im.size[1] / im.size[0]))), (k % 3 * 600, k // 3 * 460))
    sheet.save(OUT + '/roh.jpg', quality=80)
    for k, i in enumerate(g[::max(1, len(g) // 30)][:30]): Image.fromarray(picture(pics[i])).save(f'{OUT}/r{k:02d}.jpg', quality=85); json.dump({a: pics[i][a] for a in ('x', 'n', 'az', 'g', 't', 'seq')}, open(f'{OUT}/r{k:02d}.json', 'w'))
    with Pool() as pool: res = pool.map(lage, want, chunksize=4)
    raw = {i: r for i, r in zip(want, res) if r}
    for i, (c, q) in raw.items():  # Ausreißer glätten: Median der Nachbarn, gewichtet nach Güte
        nb = [raw[j] for j in range(i - 6, i + 7) if j in raw and pics[j]['seq'] == pics[i]['seq'] and raw[j][0] < 1.6]; med = np.median([r[1] for r in nb], 0) if len(nb) > 3 else np.array(q); q = np.array(q)
        use = q if c < 1.0 and np.abs(q - med)[:2].max() < 1.6 and abs(q[3] - med[3]) < 2.5 else med; v = way(i); s = np.array([-v[1], v[0]]); o = v * use[0] + s * use[1]
        pics[i].update(px=pics[i]['x'] + o[0], pn=pics[i]['n'] + o[1], py=pics[i]['g'] + 2.3 + use[2], rot=rot(pics[i]['az'] + use[3], use[4], use[5]).tolist(), c=c, L=float(use[0]))
    ok = [i for i in raw]; print('Lage bestimmt', len(ok), 'Guete', np.round(np.percentile([raw[i][0] for i in ok], [10, 50, 90]), 2)); 
    for fv in (360, 100): a = [raw[i][1] for i in ok if pics[i]['fov'] == fv and raw[i][0] < 1.2]; print(fv, len(a), 'laengs/quer/hoch/gier/nick/roll', np.round(np.median(a, 0), 2).tolist() if a else '')
    json.dump([dict(id=p['id'], x=round(p['px'], 2), n=round(p['pn'], 2), y=round(p['py'], 2), rot=np.round(p['rot'], 5).tolist(), fov=p['fov'], c=round(p['c'], 2), sd=p['sd']) for p in pics if 'px' in p], open(OUT + '/lage.json', 'w'))
    P = [p for p in pics if 'px' in p]; X = np.array([p['px'] for p in P]); N = np.array([p['pn'] for p in P]); RT = np.array([p['rot'] for p in P])
    def project(p, pts):  # Weltpunkte -> Bildpunkte
        w, h = (2048, 1024) if p['fov'] == 360 else p['size']; d = pts - np.array([p['px'], p['py'], -p['pn']]); q = np.stack([d[..., 0], -d[..., 2], d[..., 1]], -1) @ np.array(p['rot'])
        if p['fov'] == 360: r = np.hypot(q[..., 0], q[..., 1]); return (np.arctan2(q[..., 0], q[..., 1]) / 2 / np.pi + .5) * w, (.5 - np.arctan2(q[..., 2], r) / np.pi) * h, np.ones(q.shape[:-1], bool)
        f = w / 2 / math.tan(math.radians(50)); y = np.maximum(q[..., 1], 1e-3); u, v = w / 2 + q[..., 0] / y * f, h / 2 - q[..., 2] / y * f; return u, v, (q[..., 1] > .1) & (u > 0) & (u < w - 1) & (v > 0) & (v < h - 1)
    for p in P: p['size'] = Image.open('bilder/' + p['id'] + '.jpg').size if p['fov'] != 360 else (2048, 1024)
    cache = {}
    def image(i):
        if i not in cache:
            if len(cache) > 60: cache.pop(next(iter(cache)))
            cache[i] = picture(P[i])
        return cache[i]
    jobs = []
    for b, fs in houses.items():
        top = max(f['hi'] for f in fs); lo = min(f['lo'] for f in fs)
        if top - lo < 2.4: continue
        c = np.mean([f['n'] * f['d'] + f['t'] * (f['a'] + f['b']) / 2 for f in fs], axis=0)
        for f in fs:
            w = f['b'] - f['a']
            if w < 3 or f['hi'] - f['lo'] < 2.2: continue
            base = f['n'] * f['d']; m = base + f['t'] * (f['a'] + f['b']) / 2; out = f['n'] * (1 if (m - c) @ f['n'] > 0 else -1); dist = np.hypot(X - m[0], -N - m[2]); cand = []
            for i in np.argsort(dist)[:60]:
                if dist[i] > 38: break
                v = np.array([X[i] - m[0], 0, -N[i] - m[2]]); front = v @ out
                if front < 2.2 or front / dist[i] < .38: continue
                U = np.array([.06, .35, .65, .94]); pts = np.array([base + f['t'] * (f['a'] + w * s) + np.array([0, f['lo'] + (f['hi'] - f['lo']) * k, 0]) for s in U for k in (.15, .8)]); _, _, inside = project(P[i], pts)
                if inside.mean() < .8: continue
                q = np.mean([not blocked(X[i], -N[i], *(base + f['t'] * (f['a'] + w * s))[[0, 2]], ids[b]) for s in U])
                if q < .7: continue
                cand.append((q * front / dist[i] / max(7, dist[i]) / (1 + .3 * P[i]['c']), i, dist[i]))
            if cand: cand.sort(reverse=True); jobs.append((cand, f, out, (c[0], -c[2]), b))
    jobs.sort(key=lambda j: (round(j[3][1] / 30), j[3], -j[0][0][0])); print('Waende', len(jobs), 'Haeuser', len({j[4] for j in jobs}))
    font = ImageFont.load_default(18); tiles, meta = [], []; os.makedirs(OUT + '/w', exist_ok=True)
    for cand, f, out, c, b in jobs:
        right = f['t'] * (1 if np.cross(out, [0, 1, 0]) @ f['t'] < 0 else -1); sg = f['t'] @ right; u0, u1 = sorted((f['a'] * sg, f['b'] * sg)); M = 1.; y0, y1 = f['lo'] - .2, f['hi'] + 1.2; sc = min(26, 900 / (u1 - u0 + 2 * M)); gw, gh = int((u1 - u0 + 2 * M) * sc), int((y1 - y0) * sc)
        U, Y = np.meshgrid(u0 - M + np.arange(gw) / sc, y1 - np.arange(gh) / sc); base = f['n'] * f['d']; pts = base + right * U[..., None] + np.array([0, 1, 0]) * Y[..., None]; views = []
        for s, i, d in cand[:6]:
            if s < cand[0][0] * .45: break
            im = image(i); u, v, ok_ = project(P[i], pts); h, w = im.shape[:2]; u = u % w if P[i]['fov'] == 360 else np.clip(u, 0, w - 1.01); v = np.clip(v, 0, h - 1.01); a, b_ = u.astype(int), v.astype(int); fu, fv = (u - a)[..., None], (v - b_)[..., None]; a1 = (a + 1) % w
            z = (im[b_, a] * (1 - fu) + im[b_, a1] * fu) * (1 - fv) + (im[np.minimum(b_ + 1, h - 1), a] * (1 - fu) + im[np.minimum(b_ + 1, h - 1), a1] * fu) * fv; z[~ok_] = 20; views.append(z)
        n = len(meta); one = Image.fromarray(views[0].astype(np.uint8)); med = Image.fromarray(np.median(np.array(views), 0).astype(np.uint8)) if len(views) > 2 else None
        one.save(f'{OUT}/w/{n}.jpg', quality=88); 
        if med: med.save(f'{OUT}/w/{n}m.jpg', quality=88)
        meta.append(dict(i=n, c=[round(c[0], 1), round(c[1], 1)], out=[round(float(out[0]), 3), round(float(-out[2]), 3)], d=round(float(f['n'] @ out * f['d']), 2), u=[round(u0, 2), round(u1, 2)], y=[round(f['lo'], 2), round(f['hi'], 2)], M=M, top=1.2, sc=round(sc, 3), dist=round(float(cand[0][2]), 1), fov=P[cand[0][1]]['fov'], g=P[cand[0][1]]['c'], foto=P[cand[0][1]]['id'], n=len(views)))
        t = Image.new('RGB', (380, 300), '#111'); dr = ImageDraw.Draw(t); k = min(370 / gw, 262 / gh); im = one.resize((max(1, int(gw * k)), max(1, int(gh * k)))); t.paste(im, (5, 30)); k *= sc; dr.rectangle((5 + M * k, 30 + 1.2 * k, 5 + (M + u1 - u0) * k, 30 + (1.2 + f['hi'] - f['lo']) * k), outline='#ff0')
        dr.text((5, 4), f"{n}  {c[0]:.0f},{c[1]:.0f} {'NOSW'[round(math.degrees(math.atan2(out[0], -out[2])) / 90) % 4]} {u1-u0:.0f}x{f['hi']-f['lo']:.0f} d{cand[0][2]:.0f} {'R' if meta[-1]['fov'] == 360 else 'H'}{len(views)} g{meta[-1]['g']:.1f}", fill='#ff0', font=font); tiles.append(t)
    for k in range(0, len(tiles), 25):
        sh = Image.new('RGB', (1900, 1500))
        for q, t in enumerate(tiles[k:k + 25]): sh.paste(t, (q % 5 * 380, q // 5 * 300))
        sh.save(f'{OUT}/b{k // 25:02d}.jpg', quality=82)
    json.dump(meta, open(OUT + '/meta.json', 'w')); print('Boegen', -(-len(tiles) // 25))
