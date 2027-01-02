// Straßen Haus für Haus: Farben, Gauben, Kamine, Balkone, Zäune. Vorlage: freie Straßenfotos auf Mapillary (nur angeschaut, nicht eingebettet).
// at = Lage [Ost, Nord]; an = Anbauten [Art, Himmelsrichtung, Abstand zur Hausmitte (+ = Nord bzw. Ost), ...Maße]
//   gaube: Breite, Farbe, Fenster | quer (Quergiebel): Breite | luke (Dachfenster): Lage am Hang 0..1 | pv: Breite, Reihen | tuer: Farbe, Vordachbreite
//   balkon: Breite, Höhe, Farbe, Tiefe | tor: Breite, Farbe, Tiefe der Garage | kamin: Farbe (Abstand auf dem First)
import { surface } from './teck.js';
const WOOD = 0x4b3527, GREY = 0x8d9296;
export const HOUSES = [
  // Mörikeweg, Westseite von Süd nach Nord
  { at: [2053, 2064], wall: 0xe9e5da, roof: 0x9a5238, an: [['gaube', 'o', .6, 5.6, WOOD, 2], ['pv', 'o', -2.4, 4.4, 1], ['tuer', 'o', 2.6, 0x6b4a30, 2.6], ['kamin', 1.5, 0x8a5a48]] },
  { at: [2055, 2082], wall: 0xefe3bf, low: [0x8c7a68, .8], roof: 0x6e4636, an: [['gaube', 'o', 0, 6, WOOD, 3], ['tuer', 'o', 2, 0x6b4a30, 2.4], ['kamin', -2, 0x7a5548], ['kamin', 2.2, 0x7a5548]] },
  { at: [2052, 2096], roofAt: [2055, 2098], wall: 0xf1ede2, roof: 0x5e382b, an: [['luke', 'o', -1.5, .55], ['tuer', 'o', 1.6, 0x3b2a22, 1.8], ['kamin', -1, 0x7a5548], ['schuessel', 'o', 3]] },
  { at: [2055, 2115], wall: 0xeee8d8, roof: 0x6a4436, an: [['gaube', 'o', 0, 6.4, 0x3d2c24, 4], ['tuer', 'o', -2.2, 0x6b4a30, 1.8], ['kamin', -1.8, 0x7a5548], ['kamin', 2, 0x7a5548]] },
  { at: [2052, 2130], roofAt: [2054, 2130], wall: 0xe6e5e0, roof: 0x543a30, an: [['gaube', 'o', -2.2, 1.7, 0x5a4034, 1], ['gaube', 'o', 2.1, 1.7, 0x5a4034, 1], ['tuer', 'o', 0, 0x6b4a30, 1.8], ['kamin', .8, 0x7a5548]] },
  { at: [2052, 2146], wall: 0xcfc07e, low: [0x7c6250, .9], roof: 0x573c32, an: [['gaube', 'o', .4, 5.2, 0x5b3d3c, 3], ['luke', 'o', -3.4, .5], ['balkon', 's', 0, 4.6, 2.75, 0x2f4a38, 1.4], ['tuer', 'o', 2.6, 0xe9e7e0, 1.8], ['kamin', -1.6, 0x7a5548], ['kamin', 2, 0x7a5548]] },
  { at: [2050, 2161], wall: 0xf0ece3, roof: 0x6b4536, an: [['gaube', 'o', .3, 4.8, WOOD, 3], ['balkon', 's', 0, 5.4, 2.8, 0x5d432f, 1.3], ['kamin', 1.2, 0x7a5548]] },
  { at: [2047, 2177], wall: 0xeae4d4, roof: 0x6b4537, an: [['gaube', 'o', 0, 4.6, WOOD, 3], ['kamin', -2, 0x7a5548], ['kamin', 2, 0x7a5548]] },
  // Lauterweg Ost und Ecke Auweg
  { at: [2006, 2171], teilX: [1990, 2005.88], wall: 0xe6d494, roof: 0x6b3a32, an: [['gaube', 'n', 0, 5, 0x3b3330, 3], ['tuer', 'n', 2, 0xe9e7e0, 2], ['kamin', -2.4, 0x8a8379], ['kamin', 2, 0x8a8379]] },
  { at: [2006, 2171], teilX: [2005.88, 2020], wall: 0xe6d494, roof: 0x6b3a32, an: [['gaube', 'n', 0, 4.4, 0x3b3330, 3], ['tuer', 'n', -2, 0xe9e7e0, 2], ['kamin', 2, 0x8a8379]] },
  { at: [2013, 2151], wall: 0xf1efe8, roof: 0xa9603f, an: [['kamin', -3, 0x7a5548], ['kamin', 3, 0x7a5548]] },
  { at: [2029, 2114], wall: 0xf0ecdf, low: [0x8a6f58, .8], roof: 0x8a4a38, an: [['balkon', 'w', 0, 5.4, 2.8, 0xefece4, 1.6], ['kamin', 2, 0x7a5548]] },
  { at: [2030, 2097], wall: 0xe3dcc6, low: [0x8a5a44, .7], shutter: 0x2b2c27, roof: 0x6b4030, an: [['gaube', 'n', -2.6, 1.6, 0xe3dcc6, 1], ['gaube', 'n', 1.2, 1.6, 0xe3dcc6, 1], ['luke', 'n', -4.3, .55], ['kamin', -2, 0x6a5a50], ['kamin', 2.4, 0x6a5a50]] },
  { at: [2035, 2081], wall: 0xe8d27c, low: [0x8f99a3, .8], roof: 0x6e2f2a, an: [['gaube', 'n', .4, 5, 0x4a2a24, 3], ['kamin', -1.6, 0x5a4a44], ['kamin', 2, 0x5a4a44]] },
  { at: [1989, 2116], wall: 0xf3f1ec, roof: 0x7a3a30, an: [], glatt: 1 },
  { at: [1982, 2139], wall: 0xe9ebee, an: [], glatt: 1 },
  // nördlich vom Auweg
  { at: [2047, 2212], wall: 0xe3d8b8, roof: 0x6a4a3c, an: [['luke', 'o', -2, .5], ['tuer', 'o', 1, 0x6e5a48, 2], ['kamin', -2.6, 0x8a8379], ['kamin', 2.6, 0x8a8379], ['schuessel', 'o', 4]] },
  { at: [2044, 2234], teil: [2220, 2234], wall: 0xdcd0a2, roof: 0x54402f, an: [['luke', 'o', -1.5, .5], ['luke', 'o', 2, .5], ['tuer', 'o', 2.2, 0x6e4f3c, 2], ['kamin', 0, 0x6c6a66]] },
  { at: [2044, 2234], teil: [2234, 2245], wall: 0xdcd0a2, roof: 0x54402f, an: [['luke', 'o', 1, .5], ['tuer', 'o', -2, 0x6e4f3c, 2], ['kamin', 0, 0x6c6a66]] },
  { at: [2041, 2259], roofAt: [2042, 2259], wall: 0xebe6d2, roof: 0xa5613a, an: [['quer', 'o', 2.6, 4.2], ['kamin', -1.4, 0x55524e], ['balkon', 's', -2, 3.6, 3.1, 0xe4e1d6, 1.2]] },
  { at: [2038, 2280], wall: 0xefeadb, roof: 0xa5613a, an: [['quer', 'o', -3.4, 4.2], ['tuer', 'o', 2.6, 0x4a2a22, 4.6, 0xa5613a], ['kamin', 2, 0x55524e], ['kamin', -5, 0x55524e]] },
  // Biegung und Westteil
  { at: [2036, 2314], wall: 0xdfe3e4, low: [0xc9d3da, 2.8], roof: 0xb4633a, an: [['pv', 's', 2, 5, 3], ['gaube', 's', -2.6, 1.7, 0xe8e8e4, 1]] },
  { at: [2018, 2312], wall: 0xf1f0ec, roof: 0x9c5a3c, an: [['balkon', 's', 2, 4.6, 5.5, GREY, 1.4]], glatt: 1 },
  { at: [2000, 2307], wall: 0xe9e4d6, roof: 0x4e4038, an: [['luke', 's', -2, .5], ['luke', 's', 2, .5], ['balkon', 'o', 0, 5, 2.8, WOOD, 1.3], ['kamin', -2, 0x4a4744]] },
  { at: [1987, 2283], wall: 0xf2f0ea, roof: 0x3a3d42, an: [['luke', 'o', -4, .5], ['luke', 'o', -.6, .6], ['luke', 'o', 2.8, .5], ['tor', 'o', 2.4, 5, 0x4a4d52, .1], ['tuer', 'o', -3.4, 0x4a4d52, 2.4], ['kamin', -2.6, 0x3a3836]] },
  { at: [2020, 2264], wall: 0xf1efe8, roof: 0x4a3b35, an: [['gaube', 'w', .5, 5, 0x3f322c, 3], ['kamin', -1, 0x4a4744]] },
  { at: [1993, 2259], wall: 0xe6dca6, roof: 0x4d4038, an: [['luke', 'o', -2.2, .5], ['luke', 'o', 1.6, .5], ['tuer', 'o', -3.4, 0x6e4f3c, 1.8], ['kamin', 3, 0x4a4744]] },
  { at: [2024, 2243], wall: 0xf2f0ea, roof: 0x3d3a3a, an: [['balkon', 'w', 0, 6.4, 2.7, 0x4c3226, 1.3], ['pv', 's', 0, 9, 2]] },
  { at: [2006, 2229], wall: 0xf0eee8, roof: 0x5a352c, an: [['luke', 'n', -4, .5], ['luke', 'n', 0, .35], ['luke', 'n', 3.6, .5], ['kamin', -5, 0x4a4744], ['kamin', 4, 0x4a4744]] },
  { at: [1986, 2220], wall: 0xf3f2ee, roof: 0x7a4230, an: [], glatt: 1 },
  { at: [1971, 2255], wall: 0xe8dca8, low: [0xe2d08a, 2.8], roof: 0xa04f38, an: [], glatt: 1 },
];
export const strassenDach = styles => { const own = new Set(HOUSES.filter(h => !h.glatt).map(h => h.at)), b = styles.filter(s => own.has(s.p) && s.box).map(s => s.box); return (x, n) => b.some(q => x > q.x0 && x < q.x1 && -n > q.z0 && -n < q.z1); };
export const houseStyles = () => { const seen = new Set(); return HOUSES.filter(h => !seen.has(h.at.join()) && seen.add(h.at.join())).map(h => ({ p: h.at, wall: h.wall, low: h.low, roof: h.roof, axis: h.axis || 3, shutter: h.shutter, glatt: h.glatt, kind: h.an.some(a => a[0] === 'tuer') ? 'haus' : undefined })); };

// Straßenrand: Abschnitte entlang einer Straße, [Art, von, bis, Abstand zur Mitte]
const EDGES = [{ road: 'Mörikeweg', side: -1, parts: [['hedge', 2050, 2059, 4.4], ['jaeger', 2060, 2068.5, 4.2], ['jaeger', 2077, 2088, 4.2], ['jaeger', 2092, 2103.5, 4.2], ['jaeger', 2109, 2119.5, 4.2], ['jaeger', 2126, 2136, 4.2], ['draht', 2141, 2152, 4.2], ['jaeger', 2156, 2165.5, 4.2], ['thuja', 2166, 2171.5, 4.8], ['jaeger', 2172, 2188, 4.2], ['hedge', 2172, 2187, 5], ['hedge', 2201, 2216, 4.9], ['hedge', 2226, 2238, 4.9], ['hedge', 2268.5, 2274, 4.6]] },
  { road: 'Lauterweg', side: 1, parts: [['thuja', 2150, 2171, 5], ['jaeger', 2149, 2172, 4.2]] }];
// am Mörikeweg gibt es entlang der Bahn keinen Gehweg, südlich vom Auweg auch nicht vor den Häusern
const ohneGehweg = (name, side, x, n) => name === 'Mörikeweg' && x > 2045 && (side < 0 ? n < 2292 : n < 2200);
const BAEUME = [[1990.5, 2146], [1996.8, 2112], [2031, 2290.2], [2022, 2288.2], [2013, 2286.4], [2056.6, 2290]];
const AUTOS = [[2057.6, 2222.5, .08], [2054.9, 2246, .08], [2053.2, 2264.5, .08], [2063.3, 2105.8, 0], [2063.6, 2139.5, 0], [2027, 2289.4, 1.78], [2017.5, 2287.4, 1.78]];
export function edgeShapes(map) { map.autos = AUTOS; map.ohneGehweg = ohneGehweg; (map.props ||= []).push(...BAEUME.map(([x, n]) => [x, n, 'tree'])); // Hecken laufen über die Kartenausstattung mit
  for (const e of EDGES) for (const [t, a, b, off] of e.parts) if (t === 'hedge') map.shapes.push({ t, p: along(map, e, a, b, off, 3) });
}
function along(map, e, n0, n1, off, step) { // Punkte neben der Straße, nach Nordwert
  const way = map.roads.find(w => w.n === e.road).p, out = [], k = Math.max(1, Math.round((n1 - n0) / step));
  for (let i = 0; i <= k; i++) { const n = n0 + (n1 - n0) * i / k; for (let j = 1; j < way.length; j++) { const [a, c] = way[j - 1], [x, f] = way[j]; if ((n - c) * (n - f) <= 0 && f !== c) { out.push([a + (x - a) * (n - c) / (f - c) + off * e.side, n]); break; } } }
  return out;
}

export function buildStrassen({ THREE, scene, map, ground, roofs, styles, solid, built, key, glow }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), C = new THREE.Color();
  const bags = { farbe: [], holz: [], ziegel: [], glas: [] };
  const add = (bag, geo, hex, m) => { const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m); g.computeVertexNormals(); bags[bag].push([g, hex]); };
  const box = (bag, hex, m, w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); add(bag, g.translate(x, y, z), hex, m); };
  const poly = (bag, hex, m, pts, tris) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flatMap(i => pts[i]), 3)); add(bag, g, hex, m); };
  const window_ = (m, x, y, z, w, h, frame = 0xeeece6) => { box('farbe', frame, m, w + .16, h + .16, .08, x, y, z); box('glas', 0xffffff, m, w, h, .1, x, y, z + .01); box('farbe', frame, m, .06, h, .13, x, y, z); box('farbe', 0x8f8a80, m, w + .3, .05, .2, x, y - h / 2 - .11, z + .03); };
  const COMPASS = { o: [1, 0], w: [-1, 0], n: [0, 1], s: [0, -1] }, made = [];
  for (const h of HOUSES) {
    const box0 = styles.find(s => s.box && s.p.join() === h.at.join())?.box; if (!box0) continue;
    const T = []; for (let i = 0; i < roofs.length; i += 9) { const x = (roofs[i] + roofs[i + 3] + roofs[i + 6]) / 3, z = (roofs[i + 2] + roofs[i + 5] + roofs[i + 8]) / 3;
      if (x < box0.x0 - .2 || x > box0.x1 + .2 || z < box0.z0 - .2 || z > box0.z1 + .2 || (h.teil && (-z < h.teil[0] || -z > h.teil[1])) || (h.teilX && (x < h.teilX[0] || x > h.teilX[1]))) continue;
      const a = V(roofs[i], roofs[i + 1], roofs[i + 2]), b = V(roofs[i + 3], roofs[i + 4], roofs[i + 5]), c = V(roofs[i + 6], roofs[i + 7], roofs[i + 8]), nn = b.clone().sub(a).cross(c.clone().sub(a)), area = nn.length() / 2; if (area < .3) continue; nn.normalize(); if (nn.y < 0) nn.negate(); T.push({ p: [a, b, c], nn, area }); }
    if (!T.length) continue;
    const top = Math.max(...T.flatMap(t => t.p.map(p => p.y))), tops = T.flatMap(t => t.p).filter(p => p.y > top - .2); let A = tops[0], B = tops[0];
    for (const p of tops) for (const q of tops) if (p.distanceTo(q) > A.distanceTo(B)) { A = p; B = q; }
    if (A.distanceTo(B) < 3) continue;
    const mid = A.clone().add(B).multiplyScalar(.5), r = B.clone().sub(A).setY(0).normalize(), half = A.distanceTo(B) / 2, floor = ground(mid.x, mid.z), info = {};
    const side = c => { // Dachseite oder Giebel in dieser Himmelsrichtung
      const want = V(COMPASS[c][0], 0, -COMPASS[c][1]), p = V(r.z, 0, -r.x); let out = null, best = -1; for (const [d, g] of [[r, 1], [r.clone().negate(), 1], [p, 0], [p.clone().negate(), 0]]) if (d.dot(want) > best) { best = d.dot(want); out = { dir: d, gable: g }; }
      if (info[out.dir.toArray().map(v => v.toFixed(2))]) return info[out.dir.toArray().map(v => v.toFixed(2))];
      const tx = V(out.dir.z, 0, -out.dir.x), sign = (Math.abs(out.dir.x) > Math.abs(out.dir.z) ? -tx.z : tx.x) >= 0 ? 1 : -1, s = { ...out, m: new THREE.Matrix4().makeBasis(tx, UP, out.dir).setPosition(mid.x, 0, mid.z), sign };
      if (out.gable) s.reach = half; else { // steilste große Fläche dieser Seite
        const own = T.filter(t => t.nn.dot(out.dir) > .2); if (!own.length) return null; const t = own.reduce((a, b) => b.area * (b.nn.dot(out.dir)) > a.area * a.nn.dot(out.dir) ? b : a); s.k = t.nn.dot(out.dir) / t.nn.y; s.reach = 0;
        for (const q of own) for (const v of q.p) { const d = v.clone().sub(mid).dot(out.dir); if (Math.abs(v.y - (top - s.k * d)) < .35) s.reach = Math.max(s.reach, d); } s.eave = top - s.k * s.reach; }
      return info[out.dir.toArray().map(v => v.toFixed(2))] = s; };
    if (!h.glatt) for (const c of Math.abs(r.x) > Math.abs(r.z) ? ['n', 's'] : ['o', 'w']) { // Dachhaut mit Überstand und Ortgang
      const s = side(c); if (!s || s.reach < 2) continue; const L = half + (h.teil ? .05 : h.teilX ? .2 : .45), e = s.reach + .5, y = d => top - s.k * d + .07;
      for (const [lift, bag, col] of [[0, 'ziegel', h.roof], [-.16, 'farbe', 0x5b4636]]) poly(bag, col, s.m, [[-L, y(0) + lift, 0], [L, y(0) + lift, 0], [L, y(e) + lift, e], [-L, y(e) + lift, e]], [0, 3, 2, 0, 2, 1]);
      const face = (a, b) => poly('farbe', 0x6b5442, s.m, [[...a], [...b], [b[0], b[1] - .2, b[2]], [a[0], a[1] - .2, a[2]]], [0, 3, 2, 0, 2, 1]); face([-L, y(0), 0], [-L, y(e), e]); face([L, y(e), e], [L, y(0), 0]); face([-L, y(e), e], [L, y(e), e]);
      const gut = new THREE.CylinderGeometry(.07, .07, 2 * L, 8).rotateZ(Math.PI / 2).translate(0, y(e) - .1, e + .06); add('farbe', gut, 0x8a7a6c, s.m);
    }
    for (const [art, c, ...a] of h.an) {
      if (art === 'kamin') { const g = new THREE.Matrix4().makeBasis(r, UP, V(-r.z, 0, r.x)).setPosition(mid.x, 0, mid.z), u = c * ((Math.abs(r.x) > Math.abs(r.z) ? r.x : -r.z) >= 0 ? 1 : -1); box('farbe', a[0], g, .62, 1.9, .5, u, top + .05, .25); box('farbe', 0x6e6a64, g, .76, .08, .64, u, top + 1.04, .25); box('farbe', 0x2a2826, g, .4, .12, .28, u, top + 1.1, .25); continue; }
      const s = side(c); if (!s) continue; const u = a[0] * s.sign, yAt = d => top - (s.k || 0) * d, m = s.m, wallY = f => ground(mid.x + s.dir.x * f, mid.z + s.dir.z * f);
      if (art === 'gaube') { const [, w, col, n] = a, f = s.reach - .55, lo = yAt(f) - .1, hi = Math.min(lo + 2.25, top - .55), q = .16, b = Math.max(.2, (top - hi) / (s.k + 0) > 0 ? (hi + q * f - top) / (q - s.k) : .2), back = Math.min(f - .5, Math.max(.15, b)), yb = hi + q * (f - back);
        poly('holz', col, m, [[u - w / 2, lo, f], [u + w / 2, lo, f], [u + w / 2, hi, f], [u - w / 2, hi, f], [u - w / 2, yb, back], [u + w / 2, yb, back], [u - w / 2, yAt(back) - .3, back], [u + w / 2, yAt(back) - .3, back]], [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 6, 1, 5, 2, 1, 7, 5]);
        const o = .28; for (const [l, bag, cc] of [[.06, 'ziegel', h.roof], [-.06, 'farbe', 0x4a382c]]) poly(bag, cc, m, [[u - w / 2 - o, hi + l - q * o, f + o], [u + w / 2 + o, hi + l - q * o, f + o], [u + w / 2 + o, yb + l, back], [u - w / 2 - o, yb + l, back]], [0, 1, 2, 0, 2, 3]);
        box('farbe', 0x6b5442, m, w + 2 * o, .2, .05, u, hi - q * o, f + o); const ww = Math.min(1.15, w / n - .35), wh = Math.min(1.15, hi - lo - .9); if (wh > .4) for (let i = 0; i < n; i++) window_(m, u + ((i + .5) / n - .5) * w, hi - .25 - wh / 2, f + .03, ww, wh); }
      if (art === 'quer') { const [, w] = a, f = s.reach + .12, base = wallY(f) - .2, kk = Math.max(.75, s.k), peak = Math.min(top - .4, yAt(f) + 2 + kk * w / 2), ev = peak - kk * w / 2, back = Math.max(0, (top - peak) / s.k), be = Math.max(0, (top - ev) / s.k), o = .35;
        poly('farbe', h.wall, m, [[u - w / 2, base, f], [u + w / 2, base, f], [u + w / 2, ev, f], [u, peak, f], [u - w / 2, ev, f], [u - w / 2, ev, be], [u + w / 2, ev, be], [u - w / 2, base, f - .3], [u + w / 2, base, f - .3], [u - w / 2, yAt(f) - .2, f], [u + w / 2, yAt(f) - .2, f]], [0, 1, 2, 0, 2, 4, 4, 2, 3, 9, 4, 5, 10, 6, 2, 0, 4, 7, 1, 8, 2]);
        for (const e of [-1, 1]) for (const [l, bag, cc] of [[.08, 'ziegel', h.roof], [-.08, 'farbe', 0x5b4636]]) { const p = [[u, peak + l, f + o], [u + e * (w / 2 + o), ev - kk * o + l, f + o], [u + e * (w / 2 + o), ev - kk * o + l, be + o * kk / s.k], [u, peak + l, back]]; poly(bag, cc, m, p, e > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); }
        for (const y of [base + 1.75, base + 4.55, ev + .35]) if (y + .8 < peak - .3) window_(m, u, y, f + .03, 1.5, 1.2, 0x6b4a34); }
      if (art === 'luke') { const d = s.reach * (1 - a[1]), al = Math.atan(s.k); box('farbe', 0x3a3c40, m, 1, .12, 1.35, u, yAt(d) + .12, d, al); box('glas', 0xffffff, m, .82, .14, 1.15, u, yAt(d) + .13, d, al); }
      if (art === 'pv') { const [, w, n] = a, al = Math.atan(s.k), cs = Math.cos(al); for (let i = 0; i < n; i++) for (let j = 0; j < Math.round(w / 1.1); j++) { const d = s.reach - .5 - (i + .5) * 1.74 * cs; if (d < .9) continue; const x = u + (j + .5 - Math.round(w / 1.1) / 2) * 1.1; box('farbe', 0xb9bcc0, m, 1.06, .05, 1.7, x, yAt(d) + .2, d, al); box('farbe', 0x141d2b, m, 1, .06, 1.64, x, yAt(d) + .21, d, al); } }
      if (art === 'schuessel') { const g = new THREE.SphereGeometry(.42, 14, 6, 0, 7, 0, .8).rotateX(Math.PI / 2 - .5).translate(u, yAt(s.reach - 1) + .75, s.reach - .8); add('farbe', g, 0xd5d6d4, m); box('farbe', 0x777777, m, .05, .9, .05, u, yAt(s.reach - 1) + .4, s.reach - 1); }
      const f = s.reach, y0 = wallY(f);
      if (art === 'tuer') { const [, col, w, dach] = a; box('farbe', 0xdedbd2, m, 1.25, 2.3, .1, u, y0 + 1.25, f + .03); box('holz', col, m, 1.02, 2.1, .14, u, y0 + 1.2, f + .03); box('glas', 0xffffff, m, .3, 1.1, .17, u, y0 + 1.5, f + .03); box('farbe', 0x9a958c, m, 1.9, .3, 1.1, u, y0 + .02, f + .55);
        poly(dach ? 'ziegel' : 'holz', dach || 0x6b4b34, m, [[u - w / 2, y0 + 3, f], [u + w / 2, y0 + 3, f], [u + w / 2, y0 + 2.55, f + 1.4], [u - w / 2, y0 + 2.55, f + 1.4]], [0, 3, 2, 0, 2, 1]); for (const e of [-1, 1]) { box('holz', 0x6b4b34, m, .12, 2.6, .12, u + e * (w / 2 - .12), y0 + 1.25, f + 1.25); } }
      if (art === 'balkon') { const [, w, y, col, t] = a; box('farbe', 0xc9c5bb, m, w, .16, t, u, y0 + y, f + t / 2); const holz = col === WOOD || col === 0x5d432f || col === 0x4c3226;
        if (holz) { for (let x = -w / 2 + .09; x < w / 2; x += .18) box('holz', col, m, .15, .95, .03, u + x, y0 + y + .58, f + t); for (const e of [-1, 1]) box('holz', col, m, .04, .95, t, u + e * w / 2, y0 + y + .58, f + t / 2); } else { box('farbe', col, m, w, .9, .04, u, y0 + y + .56, f + t); for (const e of [-1, 1]) box('farbe', col, m, .04, .9, t, u + e * w / 2, y0 + y + .56, f + t / 2); }
        box(holz ? 'holz' : 'farbe', col, m, w + .1, .07, .1, u, y0 + y + 1.08, f + t); for (const e of [-1, 1]) box('farbe', 0x7a6a5c, m, .12, y, .12, u + e * (w / 2 - .1), y0 + y / 2, f + t - .1); box('farbe', 0xe9e7e0, m, 1.7, 2.1, .06, u, y0 + y + 1.15, f + .02); box('glas', 0xffffff, m, 1.5, 1.9, .08, u, y0 + y + 1.15, f + .03); }
      if (art === 'tor') { const [, w, col] = a; box('farbe', 0xe3e1da, m, w + .3, 2.5, .08, u, y0 + 1.2, f + .03); for (let i = 0; i < 5; i++) box('farbe', col, m, w, .44, .12, u, y0 + .25 + i * .46, f + .03); }
    }
    made.push(h.at);
  }
  // Zäune, Lebensbäume
  const latten = [], lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...o }), O = new THREE.Object3D();
  const inst = (geo, mat, list) => { if (!list.length) return; const q = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, n, turn, s = 1, h = 1], i) => { O.position.set(x, ground(x, -n), -n); O.rotation.set(0, turn, 0); O.scale.set(s, h, h === 1 ? 1 : s); O.updateMatrix(); q.setMatrixAt(i, O.matrix); }); q.userData.cast = true; scene.add(q); };
  const merge = list => { const pos = [], nor = [], col = []; for (const [g, hex] of list) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); C.set(hex); for (let i = 0; i < g.attributes.position.count; i++) col.push(C.r, C.g, C.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; };
  const feld = { jaeger: [], draht: [], thuja: [] };
  for (const e of EDGES) for (const [t, a, b, off] of e.parts) { if (!feld[t]) continue; const p = along(map, e, a, b, off, t === 'thuja' ? .9 : 2);
    for (let i = 1; i < p.length; i++) { const [x0, n0] = p[i - 1], [x1, n1] = p[i], L = Math.hypot(x1 - x0, n1 - n0); feld[t].push([(x0 + x1) / 2, (n0 + n1) / 2, Math.atan2(n1 - n0, x1 - x0), t === 'thuja' ? 1 : L / 2, t === 'thuja' ? .85 + (i * 37 % 10) / 30 : 1]); for (let d = 0; d <= L; d += .5) solid.add(key(x0 + (x1 - x0) * d / L, -(n0 + (n1 - n0) * d / L))); } }
  const P = (w, h, d, x, y, z, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };
  const jz = [[P(2.02, .28, .16, 0, .1, 0), 0xa8a49b], [P(.1, .95, .1, -1, .65, 0), 0x6a5038], [P(2, .05, .05, 0, .45, .03), 0x7a5c40], [P(2, .05, .05, 0, .95, .03), 0x7a5c40]];
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) jz.push([P(.045, 1.02, .025, -.875 + i * .25, .72, .05 + s * .02, s * .5), s > 0 ? 0x8a6a4a : 0x7c5e42]);
  inst(merge(jz), lam(0xffffff, { vertexColors: true }), feld.jaeger);
  const dz = [[P(.06, 1.2, .06, -1, .6, 0), 0x55705c], [P(2, .03, .03, 0, 1.12, 0), 0x55705c]]; for (let i = 0; i < 9; i++) dz.push([P(.012, 1.05, .012, -.9 + i * .22, .58, 0), 0x6d8774]); for (let i = 0; i < 4; i++) dz.push([P(2, .012, .012, 0, .2 + i * .25, 0), 0x6d8774]);
  inst(merge(dz), lam(0xffffff, { vertexColors: true }), feld.draht);
  const th = new THREE.ConeGeometry(.6, 4.2, 9, 5).toNonIndexed(), tp = th.attributes.position; for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i), q = 1 + .25 * Math.sin(x * 31 + y * 17 + z * 23); tp.setXYZ(i, x * q, y + 2.1, z * q); } th.computeVertexNormals(); inst(th, lam(0x2f4a2b), feld.thuja);

  const glas = lam(0x2c3a46, { emissive: 0xffb95a, emissiveIntensity: 0 });
  const mats = { farbe: lam(0xffffff, { vertexColors: true }), holz: surface(THREE, 0xffffff, 'tile', 'holz', 1.1), ziegel: surface(THREE, 0xffffff, 'tile', 'ziegel', 2.2), glas }; mats.holz.vertexColors = mats.ziegel.vertexColors = true;
  for (const [k, list] of Object.entries(bags)) if (list.length) scene.add(new THREE.Mesh(merge(list), mats[k]));
  return { haeuser: made.length, update() { glas.emissiveIntensity = glow.value * .45; } };
}
