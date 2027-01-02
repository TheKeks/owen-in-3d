// Teckhalle nach der Sanierung 2020, eigens gebaut. Vorlage: Fotos der Stadt Owen und des Planungsbüros (nur angeschaut, nicht eingebettet), Maße aus Gebäudemodell und Luftbild
import { surface } from './teck.js';
const own = (x, n) => x > 2117 && x < 2177 && n > 2132.5 && n < 2223;
export function splitHalle({ walls, roofs }) {
  const cut = a => { const r = []; for (let i = 0; i < a.length; i += 9) if (!own((a[i] + a[i + 3] + a[i + 6]) / 3, -(a[i + 2] + a[i + 5] + a[i + 8]) / 3)) for (let k = 0; k < 9; k++) r.push(a[i + k]); return new Float32Array(r); };
  return { walls: cut(walls), roofs: cut(roofs) };
}
const ROOF = [[2131.6, 2133.4], [2161.6, 2133.4], [2164.4, 2135.6], [2164.4, 2148.8], [2172.4, 2148.8], [2181, 2156], [2175.2, 2166.2], [2171, 2175.4], [2162.5, 2175.4], [2162.5, 2162.8], [2136.5, 2162.8], [2136.5, 2154], [2131.6, 2154]]; // Flachdach Foyer und Saal
const INNER = [[2132.2, 2134], [2160, 2134], [2160, 2149.6], [2166.6, 2151.4], [2172.2, 2158.6], [2166.4, 2172.6], [2166.4, 2174.8], [2162.5, 2174.8]]; // Wandlinie darunter
export function buildTeckhalle({ THREE, scene, map, ground, solid, built, key, glow }) {
  const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...o });
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  // Fassadenplatten 2,6 x 0,62 m mit offenen Fugen und Nieten
  const panelTex = canvas(512, 256, g => { for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) { const v = 118 + ((r * 2 + k) * 7 % 5) * 2; g.fillStyle = `rgb(${v - 4},${v + 1},${v + 9})`; g.fillRect(k * 256, r * 128, 256, 128); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},.03)`; g.fillRect(Math.random() * 512, Math.random() * 256, 3, 2); }
    g.fillStyle = '#33373d'; for (const y of [0, 128]) g.fillRect(0, y, 512, 4); for (const x of [0, 256]) g.fillRect(x, 0, 3, 256); g.fillStyle = '#a2a9b1'; for (const y of [14, 120, 142, 248]) for (const x of [12, 130, 248, 268, 386, 504]) g.fillRect(x, y, 2, 2); });
  const glassTex = canvas(64, 256, g => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#7f99ad'); q.addColorStop(.4, '#52687a'); q.addColorStop(.55, '#2a3a36'); q.addColorStop(.75, '#22302a'); q.addColorStop(1, '#2f3a31'); g.fillStyle = q; g.fillRect(0, 0, 64, 256); g.fillStyle = 'rgba(255,255,255,.07)'; for (const [x, w] of [[8, 10], [30, 5], [48, 3]]) g.fillRect(x, 0, w, 256); });
  const seam = canvas(128, 16, g => { g.fillStyle = '#b9bfc2'; g.fillRect(0, 0, 128, 16); g.fillStyle = '#8f979b'; g.fillRect(0, 0, 5, 16); g.fillStyle = '#d4d9db'; g.fillRect(5, 0, 4, 16); });
  const panel = lam(0xffffff, { map: panelTex }), glass = lam(0xffffff, { map: glassTex, emissive: 0xfff0c8, emissiveIntensity: 0 }), metal = lam(0xffffff, { map: seam }), dark = lam(0x23272c), green = lam(0x93d62c, { emissive: 0x2c4a08 }), white = lam(0xf1f0ec, { emissive: 0x2e2c28 }), zinc = lam(0xa9b0b3), pillar = lam(0xdedcd5), gravel = surface(THREE, 0x8d958a, 'stone', 'kies', 2), oak = lam(0xa8713c);
  const add = (pos, uv, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, mat)); };
  const size = new Map([[panel, [5.2, 1.24]], [glass, [3, 0]], [metal, [.55, 1]]]);
  const wall = ([x0, n0], [x1, n1], y0, t0, mat, t1 = t0) => { const L = Math.hypot(x1 - x0, n1 - n0), [su, sv] = size.get(mat) || [1, 1], v = (y, t) => sv ? y / sv : y === y0 ? 0 : 1; // Blickseite: rechts der Laufrichtung
    add([x0, y0, -n0, x1, y0, -n1, x1, t1, -n1, x0, y0, -n0, x1, t1, -n1, x0, t0, -n0], [0, v(y0), L / su, v(y0), L / su, v(t1), 0, v(y0), L / su, v(t1), 0, v(t0)], mat); };
  const box = (w, h, d, m, x, y, n, turn = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, -n); o.rotation.y = turn; scene.add(o); return o; };
  const plate = (pts, y, mat, down) => { const s = new THREE.Shape(pts.map(([x, n]) => new THREE.Vector2(x, n))), g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); if (down) g.index.array.reverse(); g.computeVertexNormals(); g.translate(0, y, 0); scene.add(new THREE.Mesh(g, mat)); };
  const E = 40.5, R = 42.75, MID = 2150, B = 31.4; // Traufe, First, Firstlinie, Unterkante
  const roofY = x => x > MID ? R - (x - MID) * (R - E) / 12.9 : R - (MID - x) * .172;

  // Hallenkörper
  wall([2162.5, 2162.8], [2162.5, 2174.8], 36.4, E, panel);
  const gable = (n, xs, y0, flip) => { for (let i = 1; i < xs.length; i++) { const a = [xs[i - 1], n], b = [xs[i], n]; flip ? wall(b, a, y0, roofY(b[0]), panel, roofY(a[0])) : wall(a, b, y0, roofY(a[0]), panel, roofY(b[0])); } };
  gable(2162.8, [2136.5, MID, 2162.5], 36.3, 0); gable(2207, [2137.3, MID, 2162.5], B, 1); gable(2201.1, [2124, 2137.3], B, 1); gable(2152, [2124, 2136.5], B, 0);
  wall([2124, 2201.1], [2124, 2152], B, roofY(2124), panel); wall([2137.3, 2207], [2137.3, 2201.1], B, roofY(2137.3), panel); wall([2136.5, 2152], [2136.5, 2162.8], 36.3, roofY(2136.5), panel);
  const slab = (x0, x1, n0, n1) => { const y0 = roofY(x0) + .1, y1 = roofY(x1) + .1, L = n1 - n0; add([x0, y0, -n0, x1, y1, -n0, x1, y1, -n1, x0, y0, -n0, x1, y1, -n1, x0, y0, -n1], [0, 0, 0, 9, L / .55, 9, 0, 0, L / .55, 9, L / .55, 0], metal);
    for (const n of [n0, n1]) { const o = box(Math.hypot(x1 - x0, y1 - y0), .22, .1, dark, (x0 + x1) / 2, (y0 + y1) / 2 - .06, n); o.rotation.z = Math.atan2(y1 - y0, x1 - x0); } };
  slab(MID, 2162.8, 2162.6, 2207.2); slab(2137.1, MID, 2162.6, 2207.2); slab(2123.8, 2137.1, 2151.8, 2201.3); slab(2136.3, 2137.1, 2151.8, 2162.8);
  for (const [x, n0, n1] of [[2162.9, 2162.6, 2207.2], [2123.7, 2151.8, 2201.3]]) { const g = new THREE.CylinderGeometry(.11, .11, n1 - n0, 10).rotateX(Math.PI / 2); g.translate(x, roofY(x) + .02, -(n0 + n1) / 2); scene.add(new THREE.Mesh(g, zinc)); }
  for (const [x, n] of [[2157.9, 2202], [2157.6, 2183]]) { const y = roofY(x); box(3.6, 1.5, 3.4, zinc, x, y + .6, n); box(3.9, .12, 3.7, metal, x, y + 1.4, n); for (let i = 0; i < 5; i++) box(3.1, .07, .06, dark, x, y + .5 + i * .17, n - 1.72); } // Lüftungsaufbauten
  box(1.6, .5, 1.6, white, 2130.6, roofY(2130.6) + .2, 2186);
  // tiefer liegender Metallkasten vor der Giebelwand
  box(16, 1.9, 9.4, panel, 2144.6, 37.3, 2158); { const o = box(16.4, .12, 9.8, metal, 2144.6, 38.35, 2158); o.rotation.z = -.03; } for (const x of [2145.3, 2147.8]) box(1.9, .4, 1.9, white, x + .6, 38.6, 2157.6);

  // Ostseite: genau fünf Glasfelder, links je ein grünes Feld mit Lamellen und Tür
  const top = 38.3, base = 31.95, X = 2162.5, pitch = 6.42;
  wall([X, 2174.8], [X, 2207], top, E, panel);
  for (let i = 0; i <= 5; i++) { const n = 2174.8 + i * pitch, a = i ? n - .55 : n, b = i < 5 ? n + .55 : n + .1; wall([X, a], [X, b], B, top, panel); for (const e of [a, b]) wall([X - .4, e], [X, e], B, top, panel); }
  for (let i = 0; i < 5; i++) { const n0 = 2174.8 + i * pitch + .55, n1 = n0 + pitch - 1.1, x = X - .38;
    wall([x, n0], [x, n1], B, base + .25, dark); wall([x, n0 + 1.45], [x, n1], base + .25, 34.6, glass); wall([x, n0 + 1.45], [x, n1], 34.95, top, glass); box(.16, .36, n1 - n0, dark, x + .04, 34.78, (n0 + n1) / 2); box(.3, .12, n1 - n0, dark, x + .1, top - .05, (n0 + n1) / 2);
    box(.1, 2.55, 1.15, green, x + .02, 33.3, n0 + .75); box(.06, top - 34.95, 1.3, dark, x, (top + 34.95) / 2, n0 + .75); for (let k = 0; k < 9; k++) box(.1, .29, 1.15, green, x + .04, 35.15 + k * .365, n0 + .75); box(.05, .25, .05, zinc, x + .1, 33, n0 + 1.2);
    for (const k of [0, 1, 2, 3]) { const n = n0 + 1.45 + (n1 - n0 - 1.45) * k / 3; box(.14, top - base, .1, dark, x + .04, (top + base) / 2, n); } const r = n0 + 1.45 + (n1 - n0 - 1.45) * .6; box(.05, top - base - .3, .05, dark, x + .28, (top + base) / 2, r); box(.05, top - base - .3, .05, dark, x + .28, (top + base) / 2, r + .35); // Steigleiste außen
    for (let k = 0; k < 7; k++) box(.04, .04, .35, dark, x + .28, base + .7 + k * .85, r + .17); }
  for (const i of [1, 3, 5]) { const n = 2174.8 + i * pitch - (i === 5 ? .2 : 0), g = new THREE.CylinderGeometry(.07, .07, E - 32, 8); g.translate(X + .12, (E + 32) / 2, -n); scene.add(new THREE.Mesh(g, zinc)); }
  for (let i = 1; i < 5; i++) box(.22, .1, .3, white, X + .12, 34.9, 2174.8 + i * pitch + .3);
  for (const n of [2165.2, 2170.9]) { box(.12, 1.05, 5, dark, X + .01, 37.6, n); for (let k = 0; k < 3; k++) box(.14, .8, 1.45, glass, X + .03, 37.6, n - 1.6 + k * 1.6); } // die zwei schmalen Bänder über dem Foyer

  // Foyer und Saal: breites Dachband auf weißen Rundstützen, darunter zurückgesetzt Glas
  const T = 36.75, U = 35.05;
  plate(ROOF, T - .25, gravel); plate(ROOF, U, white, 1);
  for (let i = 0; i < 8; i++) { const a = ROOF[i], b = ROOF[i + 1]; wall(a, b, U, T, panel); const L = Math.hypot(b[0] - a[0], b[1] - a[1]); box(L + .1, .12, .35, dark, (a[0] + b[0]) / 2, T + .03, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0])); }
  wall(ROOF[12], ROOF[0], U, T, panel); box(.35, .12, 20.6, dark, 2131.6, T + .03, 2143.7);
  const front = (a, b, kind, frame = dark) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = Math.atan2(b[1] - a[1], b[0] - a[0]), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (kind === 'panel') return wall(a, b, B, U, panel);
    wall(a, b, B, 32.15, dark); wall(a, b, 32.15, U, glass); const m = Math.max(2, Math.round(L / 1.35)); for (let k = 0; k <= m; k++) { const [x, n] = at(k / m); box(.09, U - 32, .13, frame, x, (U + 32) / 2, n, turn); } for (const y of [32.3, 34.35, U - .08]) box(L, .1, .12, frame, ...[at(.5)[0], y, at(.5)[1]], turn);
    if (kind === 'tuer') for (const k of [-1.05, -.05, .95]) { const [x, n] = at(.5 + k / L); box(.05, .9, .22, zinc, x, 33.2, n, turn); } };
  const [p0, p1, p2, p3, p4, p5, p6, p7] = INNER, half = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  front(p0, p1, 'glas', oak); front(p1, half(p1, p2, .72), 'panel'); front(half(p1, p2, .72), p2, 'tuer'); front(p2, p3, 'glas'); front(p3, p4, 'tuer'); front(p4, half(p4, p5, .3), 'glas'); front(half(p4, p5, .3), p5, 'panel'); front(p5, p6, 'panel'); front(p6, p7, 'panel');
  front([2132.2, 2152], [2132.2, 2146], 'panel'); front([2132.2, 2146], [2132.2, 2134], 'glas', oak);
  for (const [x, n] of [[2163.7, 2136.4], [2163.7, 2142.4], [2163.7, 2148], [2171.6, 2149.6], [2179.4, 2156], [2176.2, 2161.2], [2174.2, 2166], [2172.3, 2170.3], [2170.3, 2174.6]]) { const y = ground(x, -n) - .3, g = new THREE.CylinderGeometry(.24, .24, U - y, 18); g.translate(x, (U + y) / 2, -n); scene.add(new THREE.Mesh(g, pillar)); solid.add(key(x, -n)); }
  for (const [x, n] of [[2141, 2149], [2147, 2149], [2141, 2139], [2147, 2139]]) box(1.3, .35, 1.3, white, x, T, n);
  const sign = canvas(1024, 192, g => { g.clearRect(0, 0, 1024, 192); g.font = '600 168px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1b1e22'; g.fillText('Teckhalle', 517, 103); g.fillStyle = '#fff'; g.fillText('Teckhalle', 510, 98); });
  { const o = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.61), new THREE.MeshLambertMaterial({ map: sign, transparent: true, emissive: 0xffffff, emissiveIntensity: .12 })); o.position.set(2157.2, 39.25, -2162.7); scene.add(o); }

  // Westseite und Gymnastikhalle (hier gibt es keine freien Fotos: schlichte Platten mit schmalem Lichtband)
  for (let n = 2160; n < 2198; n += 9.5) { box(.12, .9, 5.2, dark, 2123.98, 36.9, n); for (let k = 0; k < 3; k++) box(.14, .68, 1.5, glass, 2123.95, 36.9, n - 1.65 + k * 1.65); }
  for (const n of [2157, 2190]) { box(.1, 2.2, 1.2, dark, 2123.95, 33.1, n); }
  const gx0 = 2118.7, gx1 = 2133.9, gn0 = 2206.6, gn1 = 2221.8, gy = 36.9, ring = [[gx0, gn0], [gx1, gn0], [gx1, gn1], [gx0, gn1], [gx0, gn0]];
  for (let i = 1; i < 5; i++) { const a = ring[i - 1], b = ring[i], turn = Math.atan2(b[1] - a[1], b[0] - a[0]), mx = (a[0] + b[0]) / 2, mn = (a[1] + b[1]) / 2; wall(a, b, B, gy, panel); if (i !== 1) { box(11, 1.1, .12, dark, mx, 35.9, mn, turn); for (let k = 0; k < 6; k++) box(1.6, .9, .15, glass, mx + Math.cos(turn) * (k - 2.5) * 1.78, 35.9, mn + Math.sin(turn) * (k - 2.5) * 1.78, turn); }
    const o = .5, q = ([x, n]) => [x < 2126 ? x - o : x + o, n < 2214 ? n - o : n + o], [A, C] = [q(a), q(b)]; add([A[0], gy, -A[1], C[0], gy, -C[1], 2126.3, 38.5, -2214.2], [0, 0, 30, 0, 15, 8], metal); wall(A, C, gy - .3, gy, dark); }
  box(1.8, .9, 1.8, glass, 2126.3, 38.6, 2214.2); box(2.8, 3.1, 6, panel, 2126.2, 33.2, 2203.8); box(3, .12, 6.1, zinc, 2126.2, 34.8, 2203.8);

  // Vorplatz: helle Platten, Buchs in Cortenstahl-Trögen, Holzpodest mit Baum
  const plaza = [[2164.6, 2149], [2172.6, 2149], [2181, 2156], [2185, 2156], [2186, 2146], [2184.5, 2134], [2172, 2133], [2172, 2143]], pav = [], uvs = []; const sh = THREE.ShapeUtils.triangulateShape(plaza.map(p => new THREE.Vector2(...p)), []);
  const fine = (a, b, c, d) => { if (!d) { for (const [x, n] of [a, b, c]) { pav.push(x, ground(x, -n) + .09, -n); uvs.push(x, n); } return; } const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ab = m(a, b), bc = m(b, c), ca = m(c, a); fine(a, ab, ca, d - 1); fine(ab, b, bc, d - 1); fine(ca, bc, c, d - 1); fine(ab, bc, ca, d - 1); };
  for (const [a, b, c] of sh) fine(plaza[a], plaza[b], plaza[c], 3); add(pav, uvs, surface(THREE, 0xd2c8b6, 'stone', 'pflaster', 2.4));
  const corten = surface(THREE, 0x8a4a2c, 'stone', 'putz', 1.4), buchs = surface(THREE, 0x33502a, 'stone', 'laub', 1.1), deck = surface(THREE, 0x8b7f70, 'stone', 'holz', 1.1);
  for (const [x, n] of [[2176.6, 2145.8], [2180, 2146.2], [2174.4, 2139.4], [2174.4, 2136], [2183, 2151]]) { const y = ground(x, -n); box(1.9, .85, 1.5, corten, x, y + .4, n); box(1.7, .7, 1.3, buchs, x, y + 1.1, n); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) solid.add(key(x + a * .8, -n + b * .6)); }
  { const g = new THREE.CylinderGeometry(2.3, 2.4, .5, 6); g.translate(2180.4, ground(2180.4, -2141) + .25, -2141); scene.add(new THREE.Mesh(g, deck)); }
  for (const [x, n] of [[2168.2, 2184], [2168, 2200], [2176.4, 2166.8], [2184, 2160]]) { const y = ground(x, -n), g = new THREE.CylinderGeometry(.06, .08, 4, 8); g.translate(x, y + 2, -n); scene.add(new THREE.Mesh(g, zinc)); const d = new THREE.CylinderGeometry(.45, .45, .05, 20); d.translate(x, y + 4.5, -n); scene.add(new THREE.Mesh(d, zinc)); const l = new THREE.CylinderGeometry(.13, .13, .5, 10); l.translate(x, y + 4.2, -n); scene.add(new THREE.Mesh(l, glass)); solid.add(key(x, -n)); }

  // Kollision
  const block = (x0, x1, n0, n1) => { for (let x = x0; x <= x1; x += .8) for (let n = n0; n <= n1; n += .8) { solid.add(key(x, -n)); built.add(key(x, -n)); } };
  block(2124, 2162.5, 2154, 2201); block(2137.3, 2162.5, 2201, 2207); block(2132.2, 2160, 2134, 2154); block(gx0, gx1, gn0, gn1); block(2124.8, 2127.6, 2201, 2206.6);
  for (let i = 2; i < 7; i++) { const a = INNER[i], b = INNER[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d <= L; d += .4) solid.add(key(a[0] + (b[0] - a[0]) * d / L, -(a[1] + (b[1] - a[1]) * d / L))); }
  return { update() { glass.emissiveIntensity = glow.value * .55; } };
}
export function halleUmfeld(map) { // Hecke vor dem Saal, Baum im Holzpodest
  map.shapes.push({ t: 'hedge', p: [[2124.5, 2131.2], [2133, 2130.4], [2137.5, 2127.4], [2146, 2126.6], [2150.6, 2129.6], [2156, 2131.2]] }); (map.props ||= []).push([2179.9, 2141, 'tree']);
}
