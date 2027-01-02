import * as THREE from 'three';
import { initGames } from './games.js';
import { facades, grain, snow } from './facades.js';
import { removeBridgeHouses, makeDecks, buildBridges, buildStreets } from './world.js';
import { splitTeck, buildTeck, surface as surfaceOf } from './teck.js';
import { splitChurch, buildChurch } from './church.js';
import { createBoden } from './boden.js';
import { kindStyles, resolveStyles, buildLandmarks } from './landmarks.js';
import { buildDetails, mapTrees } from './details.js';
import { houseStyles, edgeShapes, buildStrassen, strassenDach } from './strassen.js';
import { splitHalle, buildTeckhalle, halleUmfeld } from './teckhalle.js';
import { buildDaecher } from './daecher.js';
import { buildStrom } from './strom.js';
import { buildNeubau } from './neubau.js';
import { createBake } from './bake.js';
import { buildRails, railcar } from './rails.js';
import { createGfx } from './gfx.js';
import { createAvatar } from './avatar.js';
import { createSky } from './sky.js';
import { createLife } from './life.js';
import { makeTrack } from './track.js';
import { RIDES, vehicle, step } from './ride.js';
const $ = id => document.getElementById(id);
let loaded = 0;
const get = async (f, type) => {
  const r = await fetch('data/' + f);
  if (!r.ok) throw new Error(f + ' fehlt');
  const d = type === 'json' ? await r.json() : new Float32Array(await r.arrayBuffer());
  $('go').textContent = `Owen lädt … ${++loaded}/6`;
  return d;
};
let meta, H, walls, roofs, trees, map;
try {
  [meta, H, walls, roofs, trees, map] = await Promise.all([get('meta.json', 'json'), get('terrain.bin'),
    get('walls.bin'), get('roofs.bin'), get('trees.bin'), get('map.json', 'json')]);
} catch (e) { $('go').textContent = $('title').textContent = 'Daten werden noch gebaut – später neu laden. (' + e.message + ')'; throw e; }
const S = meta.size;
let roofColors = null, arten = { art: [], mast: [] };
try { const r = await fetch('data/arten.json'); if (r.ok) arten = await r.json(); } catch { /* dann ohne */ }
map.kinds = [...(map.kinds || []), ...arten.art]; edgeShapes(map);
try { // Dachfarben aus dem Luftbild, je Dreieck drei Byte
  const r = await fetch('data/dachfarbe.bin'), b = r.ok && new Uint8Array(await r.arrayBuffer());
  if (b && b.length * 3 === roofs.length) {
    const id = (a, i) => `${Math.round((a[i] + a[i + 3] + a[i + 6]) * 9)},${Math.round((a[i + 2] + a[i + 5] + a[i + 8]) * 9)}`, m = new Map();
    for (let i = 0; i < roofs.length; i += 9) m.set(id(roofs, i), [b[i / 3], b[i / 3 + 1], b[i / 3 + 2]]);
    roofColors = (a, i) => m.get(id(a, i));
  }
} catch { /* dann eben gewürfelte Farben */ }
const fix = removeBridgeHouses({ map, walls, roofs }); ({ walls, roofs } = splitHalle(fix)); halleUmfeld(map);
{ // Orte aufräumen: Wichtiges zuerst, Arztpraxen & Co. raus
  const junk = /^Dr\.|DHL|PowerStation|P\+M|Sparkasse|Volksbank|bank\b|Kantine|Praxis|Apotheke|Brucken |Sybille|Dettingen|Parkplatz|Dr\. med/i;
  for (const p of map.places) if (p.n === 'Stadtverwaltung Owen') p.n = 'Rathaus';
  const top = ['Rathaus', 'Marienkirche', 'Bahnhof Owen', 'Burg Teck'];
  const c = map.places.find(p => p.n === 'Marienkirche')?.p || [2000, 1700];
  const rank = p => (top.indexOf(p.n) + 1 || 99) * 1e5 + Math.hypot(p.p[0] - c[0], p.p[1] - c[1]);
  map.places = map.places.filter(p => !junk.test(p.n)).sort((a, b) => rank(a) - rank(b));
}
const mobile = matchMedia('(pointer: coarse)').matches;
let N = meta.n, STEP = meta.step;
if (mobile && N > 600) { // Handy: Gelände halb so fein
  const n = ((N - 1) >> 1) + 1, h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = H[j * 2 * N + i * 2];
  H = h; N = n; STEP *= 2;
}
{ // Bäume ausdünnen, damit es flüssig bleibt

  const max = mobile ? 9000 : 40000, count = trees.length / 4;
  if (count > max) {
    const t = new Float32Array(max * 4);
    for (let i = 0; i < max; i++) { const k = Math.floor(i * count / max); t.set(trees.subarray(k * 4, k * 4 + 4), i * 4); }
    trees = t;
  }
}

const renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0, 600, 3500);
const camera = new THREE.PerspectiveCamera(70, 1, 0.3, 8000);
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 88 : 70; /* Hochformat: mehr Rundumblick */ camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
const sun = new THREE.DirectionalLight(0xffffff, 2), amb = new THREE.HemisphereLight(0xcfe4ff, 0x667755, 1.2);
scene.add(sun, amb);

// x = Ost, z = -Nord
let terrainMat;
function land(x, z) { // Gelände, genau wie die gezeichneten Dreiecke
  const c = THREE.MathUtils.clamp(x / STEP, 0, N - 1.001), r = THREE.MathUtils.clamp(-z / STEP, 0, N - 1.001);
  const i = c | 0, j = r | 0, u = c - i, v = r - j, h = (a, b) => H[b * N + a];
  return v > u ? h(i, j) + (h(i + 1, j + 1) - h(i, j + 1)) * u + (h(i, j + 1) - h(i, j)) * v
    : h(i, j) + (h(i + 1, j) - h(i, j)) * u + (h(i + 1, j + 1) - h(i + 1, j)) * v;
}
const deck = makeDecks(fix.bridges, land);
const ground = (x, z) => Math.max(land(x, z), deck(x, z)); // inklusive Brücken
{ // Gelände mit Luftbild
  const g = new THREE.PlaneGeometry(S, S, N - 1, N - 1);
  g.rotateX(-Math.PI / 2); g.translate(S / 2, 0, -S / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, land(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const tex = new THREE.TextureLoader().load('data/ortho.jpg');
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  grain(terrainMat = new THREE.MeshLambertMaterial({ map: tex }), 0.35);
  const T = 8, Q = (N - 1) / T, ix = g.index; // 8 x 8 Felder, damit nur sichtbares Gelände gezeichnet wird
  for (let a = 0; a < T; a++) for (let b = 0; b < T; b++) {
    const list = []; let lo = 1e9, hi = -1e9;
    for (let r = Math.round(a * Q); r < Math.round((a + 1) * Q); r++) for (let c = Math.round(b * Q); c < Math.round((b + 1) * Q); c++) {
      const k = (r * (N - 1) + c) * 6; for (let i = 0; i < 6; i++) { const v = ix.getX(k + i), y = p.getY(v); list.push(v); lo = Math.min(lo, y); hi = Math.max(hi, y); } }
    const t = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) t.setAttribute(n, g.attributes[n]); t.setIndex(list);
    const W = S / T, mid = new THREE.Vector3((b + .5) * W, (lo + hi) / 2, -S + (a + .5) * W);
    t.boundingBox = new THREE.Box3(new THREE.Vector3(b * W - 8, lo, -S + a * W - 8), new THREE.Vector3((b + 1) * W + 8, hi, -S + (a + 1) * W + 8)); t.boundingSphere = new THREE.Sphere(mid, Math.hypot(W * .75, (hi - lo) / 2 + 5));
    scene.add(new THREE.Mesh(t, terrainMat));
  }
}
function mesh(data, color, cover = 0.45) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, grain(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }), 0.3, cover)));
}
const glow = { value: 0 }; // abends leuchten die Fenster
const castle = splitTeck({ walls, roofs });
const minster = splitChurch({ walls: castle.walls, roofs: castle.roofs });
const styles = [...resolveStyles(map), ...houseStyles(), ...kindStyles(map)], faces = facades({ THREE, scene, walls: minster.walls, roofs: minster.roofs, glow, styles, roofColors });
let cloudMat, crownMat, crownFar, trunkMesh;
const bake = createBake({ THREE, scene, mobile });
cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.4 }); // Farbe und Dichte der Wolken, gezeichnet im Himmel (gfx.js)
function toLocal(lat, lon) { // Näherung um Owen, auf wenige Meter genau
  const e = 533188 + (lon - 9.45) * 73780, n = 5381650 + (lat - 48.5872) * 111200 + (lon - 9.45) * 780;
  return [e - 531000, n - 5380000];
}
const spot = (re, fallback) => map.places.find(p => re.test(p.n))?.p || fallback;
const key = (x, z) => Math.floor(x) * 10000 + Math.floor(-z);
// belegte Fläche (unter Dächern), damit niemand in einem Haus startet
const built = new Set();
for (let i = 0; i < roofs.length; i += 9) {
  const [ax, az, bx, bz, cx, cz] = [roofs[i], roofs[i + 2], roofs[i + 3], roofs[i + 5], roofs[i + 6], roofs[i + 8]];
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (!d) continue;
  for (let x = Math.floor(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++)
    for (let z = Math.floor(Math.min(az, bz, cz)); z <= Math.max(az, bz, cz); z++) {
      const u = ((bz - cz) * (x + .5 - cx) + (cx - bx) * (z + .5 - cz)) / d, v = ((cz - az) * (x + .5 - cx) + (ax - cx) * (z + .5 - cz)) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) built.add(key(x, z));
    }
}
const track = (() => { // Teck-Trail vom Gipfel Richtung Städtle
  const t = spot(/burg(ruine)? teck|^teck$/i, toLocal(48.5878, 9.4683)), r = spot(/rathaus/i, toLocal(48.5878, 9.4487));
  const l = Math.hypot(r[0] - t[0], r[1] - t[1]), ux = (r[0] - t[0]) / l, un = (r[1] - t[1]) / l;
  const from = [t[0] + ux * 45, -(t[1] + un * 45)], d = Math.min(l * .8, 1500);
  const blocked = (x, z) => { for (let a = -4; a <= 4; a += 2) for (let b = -4; b <= 4; b += 2) if (built.has(key(x + a, z + b))) return true; return false; };
  return makeTrack({ ground, from, to: [t[0] + ux * d, -(t[1] + un * d)], blocked });
})();
{ // keine Bäume auf der Strecke
  const keep = [];
  for (let i = 0; i < trees.length; i += 4) if (!track.near(trees[i], trees[i + 2])) keep.push(trees[i], trees[i + 1], trees[i + 2], trees[i + 3]);
  trees = mapTrees(map, new Float32Array(keep), land);
}
track.build(THREE, scene);
{ // Bäume
  const n = trees.length / 4, crown = crownFar = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), crownMat = new THREE.MeshLambertMaterial({ color: 0x4d7a38 }), n);
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const [x, y, z, h] = trees.subarray(i * 4, i * 4 + 4);
    o.position.set(x, y + h * 0.6, z); o.scale.set(h * 0.28, h * 0.42, h * 0.28); o.updateMatrix(); crown.setMatrixAt(i, o.matrix);
  }
  const trunk = trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.7, 1, 8), surfaceOf(THREE, 0x7a6450, 'stone', 'rinde', 1.4), n);
  for (let i = 0; i < n; i++) {
    const [x, y, z, h] = trees.subarray(i * 4, i * 4 + 4);
    o.position.set(x, y + h * 0.2, z); o.scale.set(h * 0.07, h * 0.4, h * 0.07); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
  }
  scene.add(crown, trunk);
}
function ribbons(list, width, color, lift, height = ground, level = false) {
  const pos = [];
  for (const way of list) for (let k = 1; k < way.p.length; k++) {
    const [ax, an] = way.p[k - 1], [bx, bn] = way.p[k], len = Math.hypot(bx - ax, bn - an);
    if (!len) continue;
    const w = width(way.t) / 2, ox = -(bn - an) / len * w, on = (bx - ax) / len * w, parts = Math.ceil(len / 4);
    for (let s = 0; s < parts; s++) {
      const mid = t => height(ax + (bx - ax) * t, -(an + (bn - an) * t)); // Wasser liegt quer waagrecht
      const q = [s / parts, (s + 1) / parts].flatMap(t => [1, -1].map(side => {
        const x = ax + (bx - ax) * t + ox * side, z = -(an + (bn - an) * t + on * side);
        return [x, (level ? mid(t) : height(x, z)) + lift, z];
      }));
      for (const i of [0, 1, 2, 1, 3, 2]) pos.push(...q[i]);
    }
  }
  mesh(new Float32Array(pos), color);
}
ribbons(map.water, t => t === 'river' ? 3.5 : 1.2, 0x3d6272, 0.25, land, true);

const roadCells = new Set(); // Asphalt rollt besser als Wiese
for (const way of map.roads) for (let k = 1; k < way.p.length; k++) {
  const [ax, an] = way.p[k - 1], [bx, bn] = way.p[k], n = Math.ceil(Math.hypot(bx - ax, bn - an) / 2) + 1;
  for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, y = an + (bn - an) * i / n;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) roadCells.add((Math.floor(x / 3) + a) * 10000 + Math.floor(y / 3) + b); }
}
map.onRoad = (x, z) => roadCells.has(Math.floor(x / 3) * 10000 + Math.floor(-z / 3));

// Wo Belag liegt (1-m-Raster, ein Bit je Feld), damit Füße und Räder auf der Straße stehen statt darin
const pavedBits = new Uint8Array(S * S / 8 + 1);
{ const W = { primary: 3.5, secondary: 3.3, tertiary: 2.9, residential: 2.5, unclassified: 2.3, service: 1.6, track: 1.2, footway: .9, path: .55, steps: .9 }, walk = /primary|secondary|tertiary|residential|unclassified/;
  for (const w of map.roads) { const h = (W[w.t] || 1) + (walk.test(w.t) ? 1.5 : 0);
    for (let i = 1; i < w.p.length; i++) { const [a, c] = w.p[i - 1], [e, f] = w.p[i], l = Math.hypot(e - a, f - c) || 1, m = Math.ceil(l / .8);
      for (let k = 0; k <= m; k++) for (let o = -h; o <= h; o += .7) { const x = a + (e - a) * k / m - (f - c) / l * o | 0, n = c + (f - c) * k / m + (e - a) / l * o | 0; if (x >= 0 && n >= 0 && x < S && n < S) { const b = n * S + x; pavedBits[b >> 3] |= 1 << (b & 7); } } } } }
const paved = (x, z) => { const b = (-z | 0) * S + (x | 0); return (pavedBits[b >> 3] >> (b & 7)) & 1 ? .19 : 0; };
let footLift = 0;

// Teckbahn: Gleise aneinanderhängen und einen Zug darauf pendeln lassen
let train = null;
{ const rails = (map.rails || []).filter(r => !r.siding), len = p => p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
  const bahn = bake.build(() => buildRails({ THREE, scene, map, ground, grain }));
  let line = [];
  for (const r of rails) { // längste zusammenhängende Strecke suchen
    let path = r.p.slice(); const used = new Set([r]);
    for (let end = 0; end < 2; end++, path.reverse()) for (;;) {
      const a = path[path.length - 1], next = rails.find(q => !used.has(q) && [q.p[0], q.p[q.p.length - 1]].some(e => Math.hypot(e[0] - a[0], e[1] - a[1]) < 3));
      if (!next) break; used.add(next);
      const pts = Math.hypot(next.p[0][0] - a[0], next.p[0][1] - a[1]) < 3 ? next.p : next.p.slice().reverse(); path.push(...pts.slice(1));
    }
    if (len(path) > len(line)) line = path;
  }
  if (len(line) > 200) {
    const total = len(line), cars = [[-1], [1]].map(cab => railcar(THREE, scene, cab));
    const at = s => { s = THREE.MathUtils.clamp(s, 0, total);
      for (let i = 1; i < line.length; i++) { const [ax, an] = line[i - 1], [bx, bn] = line[i], d = Math.hypot(bx - ax, bn - an);
        if (s <= d || i === line.length - 1) { const t = d ? s / d : 0; return [ax + (bx - ax) * t, -(an + (bn - an) * t), Math.atan2(bx - ax, -(bn - an))]; } s -= d; } };
    let s = 60, dir = 1, wait = 0;
    const station = map.places.find(p => p.n === 'Bahnhof Owen')?.p;
    let stop = -1, near = 1e9;
    if (station) for (let q = 0; q < total; q += 10) { const [x, z] = at(q), d = Math.hypot(x - station[0], -z - station[1]); if (d < near) { near = d; stop = q; } }
    if (stop >= 0 && near < 80) s = THREE.MathUtils.clamp(stop - 60, 30, total - 30); // Start kurz vor dem Bahnhof
    train = dt => {
      if (wait > 0) wait -= dt; else {
        const before = s; s += dir * 16 * dt;
        if (stop >= 0 && near < 80 && (before - stop) * (s - stop) < 0) wait = 6;
        if (s > total - 30 || s < 30) { dir = -dir; wait = 4; s = THREE.MathUtils.clamp(s, 30, total - 30); }
      }
      cars.forEach((c, i) => { const [x, z] = at(s + (i - .5) * 15.9), [x0, z0] = at(s + (i - .5) * 15.9 - 5), [x1, z1] = at(s + (i - .5) * 15.9 + 5), y = bahn.top(x, -z) ?? ground(x, z) + .5, y0 = bahn.top(x0, -z0) ?? y, y1 = bahn.top(x1, -z1) ?? y;
        c.position.set((x0 + x1) / 2, c.userData.y = c.userData.y === undefined || Math.abs(c.userData.y - y) > 3 ? y : c.userData.y + (y - c.userData.y) * .1, (z0 + z1) / 2); c.rotation.set(Math.atan2(y0 - y1, 10) * -1, Math.atan2(x0 - x1, z0 - z1) + Math.PI, 0, 'YXZ'); });
    };
  }
}

// Kollision: Wandkanten in ein 1-m-Raster
const solid = new Set();
for (let i = 0; i < walls.length; i += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
  const x = walls[i + a], z = walls[i + a + 2], dx = walls[i + b] - x, dz = walls[i + b + 2] - z;
  const n = Math.ceil(Math.hypot(dx, dz) * 2) + 1;
  for (let s = 0; s <= n; s++) solid.add(key(x + dx * s / n, z + dz * s / n));
}

bake.build(() => buildStreets({ THREE, scene, map, ground, built, key, grain }));
bake.build(() => buildBridges({ THREE, scene, map, bridges: fix.bridges, deck, land, solid, key, grain }));

const teck = bake.build(() => buildTeck({ THREE, scene, map, ground, castleW: castle.castleW, castleR: castle.castleR, solid, key, glow }));

const church = bake.build(() => buildChurch({ THREE, scene, ground, churchW: minster.churchW, churchR: minster.churchR, solid, key, glow }));

const pos = new THREE.Vector3(S / 2, 0, -S / 2);
let yaw = 0, pitch = 0, flying = false, alt = 120;
let ride = null, lean = 0, pedal = 0, frozen = false;
const st = { v: 0, y: 0, vy: 0, air: 0, crash: 0 };
const surface = (x, z) => ground(x, z) + track.bump(x, z);
const halt = () => { st.v = st.vy = st.air = st.crash = 0; st.y = surface(pos.x, pos.z); };
const player = {
  y: 0,
  get bike() { return !!ride; }, set bike(b) { setRide(b ? 'mtb' : null); },
  get ride() { return ride; }, get speed() { return st.v; }, get air() { return st.air; }, get crashed() { return st.crash > 0; },
  set frozen(b) { frozen = b; },
  get yaw() { return yaw; },
  get x() { return pos.x; }, get z() { return pos.z; },
  set([x, n], { flying: f = false, alt: a = 120, face, bike = false } = {}) {
    goto(...free([x, n], f ? 0 : 4)); if (f !== flying) toggleFly(); alt = a; pitch = 0; setRide(bike ? 'mtb' : null);
    if (face) yaw = Math.atan2(face[0] - x, face[1] - n);
    halt();
  },
};
function free([x, n], r = 2) { // nächster freier Platz mit Radius r (Koordinaten: Ost, Nord)
  const ok = (a, b) => { for (let i = -r; i <= r; i += 2) for (let j = -r; j <= r; j += 2) if (built.has(key(a + i, -(b + j))) || solid.has(key(a + i, -(b + j)))) return false; return true; };
  for (let d = 0; d < 150; d += 3) for (let k = 0; k < (d ? 16 : 1); k++) {
    const a = x + Math.cos(k / 16 * Math.PI * 2) * d, b = n + Math.sin(k / 16 * Math.PI * 2) * d;
    if (ok(a, b)) return [a, b];
  }
  return [x, n];
}
function goto(x, n) {
  [x, n] = free([x, n]);
  pos.set(x, 0, -n);
  halt();
}
const roadPts = map.roads.flatMap(w => w.p);
function visit(target) { // auf eine Straße in der Nähe stellen, mit Blick auf das Ziel
  let best = null, score = 1e9;
  for (const [x, n] of roadPts) {
    const d = Math.hypot(x - target[0], n - target[1]);
    if (d < 10 || d > 70 || built.has(key(x, -n))) continue;
    let clear = 0; // freie Sicht Richtung Ziel
    while (clear < d && !solid.has(key(x + (target[0] - x) * clear / d, -(n + (target[1] - n) * clear / d)))) clear++;
    const s = Math.abs(d - 30) - Math.min(clear, 30) * 2;
    if (s < score) { score = s; best = [x, n]; }
  }
  player.set(best || target, { face: target });
}
for (const [i, p] of map.places.entries()) if (p.n !== 'Burg Teck') $('places').add(new Option(p.n, i)); // die Burg hat einen eigenen Eintrag
const start = map.places.find(p => /^rathaus/i.test(p.n)) || map.places.find(p => /marienkirche/i.test(p.n)) || map.places[0];
if (start) { goto(...free(start.p, 6)); yaw = Math.atan2(3700 - pos.x, 1856 + pos.z); }
$('places').onchange = e => { const p = map.places[e.target.value]; if (p) goto(...p.p); e.target.blur(); };
const toggleFly = () => { flying = !flying; document.body.classList.toggle('flying', flying); $('fly').firstChild.textContent = flying ? 'Laufen' : 'Fliegen'; };
const closeMenu = () => document.body.classList.remove('menu', 'onlyplaces');
const openMenu = onlyPlaces => { for (const box of document.querySelectorAll('.tiles')) { // Kacheln aus den Auswahllisten
    const sel = $(box.dataset.for); box.replaceChildren(...[...sel.options].slice(1).map(o => { const b = document.createElement('button'); b.textContent = o.text;
      b.onclick = () => { closeMenu(); sel.value = o.value; sel.dispatchEvent(new Event('change')); }; return b; })); }
  document.body.classList.add('menu'); document.body.classList.toggle('onlyplaces', onlyPlaces); $('hud').scrollTop = 0; };
$('menu').onclick = () => openMenu(false);
$('jumpto').onclick = () => openMenu(true);
$('close').onclick = closeMenu;
$('help').onclick = () => {
  closeMenu();
  const rows = games.games.map(g => { let t = 0; try { t = +localStorage.getItem('owen3d.' + g.id) || 0; } catch {} return t ? `<li>${g.name}: ${t} s</li>` : ''; }).join('');
  $('best').innerHTML = rows ? `<b>Deine Bestzeiten</b><ul>${rows}</ul>` : '';
  $('go').textContent = 'Weiter'; $('intro').style.display = 'flex';
};
$('fly').onclick = e => { setRide(null); toggleFly(); e.target.blur(); };

// Töne (iOS braucht dafür einen Fingertipp, daher erst beim Start)
let audio;
function sound(...freqs) {
  try { audio ||= new AudioContext(); audio.resume();
    freqs.forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .12; o.frequency.value = f;
      g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .45); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .45); });
  } catch {}
}

// Taler sammeln
const spread = []; // 10 Taler mit Abstand zueinander
for (const p of map.places) if (spread.length < 10 && spread.every(q => Math.hypot(q.p[0] - p.p[0], q.p[1] - p.p[1]) > 140)) spread.push(p);
const coins = spread.map(p => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.25, 24), new THREE.MeshLambertMaterial({ color: 0xffc31f, emissive: 0x664400 }));
  m.rotation.x = Math.PI / 2;
  const [x, n] = free([p.p[0] + 4, p.p[1]], 2), z = -n;
  m.position.set(x, ground(x, z) + 1.6, z); scene.add(m); return m;
});
let got = 0;
const showCoins = () => $('coins').textContent = got === coins.length ? '🏆 Alle Taler!' : `${got}/${coins.length} Taler`;
showCoins();

// Fortbewegung: zu Fuß, Mountainbike oder E-Scooter
const vehicles = {};
function setRide(kind) {
  if (kind && flying) toggleFly();
  ride = kind; st.v = st.crash = 0; st.vy = st.air = 0; st.y = surface(pos.x, pos.z);
  document.body.classList.toggle('riding', !!kind);
  for (const b of $('modes').children) b.classList.toggle('on', (b.dataset.ride || null) === kind);
}
for (const b of $('modes').children) b.onclick = () => { if (flying) toggleFly(); setRide(b.dataset.ride || null); if (ride) { third = true; $('view').firstChild.textContent = '👁 Ich-Ansicht'; } b.blur(); };
function crash(why) {
  if (window.owen) (window.crashes ||= []).push([why, +st.v.toFixed(1), Math.round(pos.x), Math.round(pos.z)]);
  st.crash = 1.8; st.v = 0; st.vy = 0; st.air = 0; sound(160, 110, 80); $('flash').textContent = '💥 Sturz!';
  navigator.vibrate?.(200);
}
const jump = () => { if (ride && !flying && !st.air && !st.crash && !frozen) { st.vy = Math.max(st.vy, 0) + RIDES[ride].hop; st.y += .02; st.air = 1e-3; sound(520); } };
$('jump').onpointerdown = e => { e.preventDefault(); jump(); };
addEventListener('keydown', e => { if (e.code === 'Space' && ride && !e.repeat) { e.preventDefault(); jump(); } });

const keys = {};
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'KeyF') toggleFly(); });
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let drag = null;
renderer.domElement.onpointerdown = e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  yaw += (e.clientX - drag.x) * 0.005; pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * 0.004, -1.4, 1.4);
  drag.x = e.clientX; drag.y = e.clientY;
});
addEventListener('pointerup', e => { if (drag?.id === e.pointerId) drag = null; });
for (const [id, code] of [['up', 'Space'], ['down', 'KeyC']]) {
  const b = $(id);
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); keys[code] = true; };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => keys[code] = false;
  b.oncontextmenu = e => e.preventDefault();
}
const joy = { x: 0, y: 0 }, stick = $('stick'), knob = $('knob');
const move = e => {
  const r = stick.getBoundingClientRect();
  let x = (e.clientX - r.left - 55) / 45, y = (e.clientY - r.top - 55) / 45;
  const l = Math.max(1, Math.hypot(x, y)); joy.x = x / l; joy.y = y / l;
  knob.style.transform = `translate(${joy.x * 35}px,${joy.y * 35}px)`;
};
stick.onpointerdown = e => { stick.setPointerCapture(e.pointerId); move(e); };
stick.onpointermove = e => { if (stick.hasPointerCapture(e.pointerId)) move(e); };
stick.onpointerup = stick.onpointercancel = () => { joy.x = joy.y = 0; knob.style.transform = ''; };

// Jahreszeit: Farben von Bäumen und Wiesen, Schneedecke
function season(name) {
  const [crown, land] = { fruehling: [0x74ab48, 0xf4fff0], sommer: [0x4d7a38, 0xffffff], herbst: [0xb8742a, 0xffe2b8], winter: [0x6e6454, 0xc9c4b6] }[name];
  crownMat.color.set(crown); terrainMat.color.set(land);
}
const sky = createSky({ THREE, scene, camera, sun, amb, glow, clouds: cloudMat, info: $('clock'), snow, season });
for (const b of $('weather').children) b.onclick = () => { sky.weather(b.dataset.w); for (const o of $('weather').children) o.classList.toggle('on', o === b); };
$('season').onchange = e => { sky.season(e.target.value || null); e.target.blur(); };
$('time').oninput = e => sky.set(+e.target.value);
$('now').onclick = e => { sky.set(null); sky.season(null); sky.weather(null); $('season').value = ''; for (const o of $('weather').children) o.classList.remove('on'); e.target.blur(); };

const life = createLife({ THREE, scene, map, ground, mobile });
$('mute').onclick = e => { e.target.textContent = life.toggle() ? '🔇 Ton aus' : '🔊 Ton an'; e.target.blur(); };
// Spielfigur: Aussehen und Name aus dem Startbildschirm, nichts wird gespeichert
const avatar = createAvatar({ THREE, scene, check: true });
let third = true, heading = 0, camTilt = 0, flashFor = 0;
const dress = () => avatar.style({ shirt: $('c-shirt').value, pants: $('c-pants').value, hair: $('c-hair').value, skin: $('c-skin').value });
for (const id of ['c-shirt', 'c-pants', 'c-hair', 'c-skin']) $(id).oninput = dress;
$('random').onclick = () => { const pick = l => l[Math.random() * l.length | 0];
  $('c-shirt').value = pick(['#6a3df0', '#d62828', '#1d7874', '#f4a300', '#111111', '#f2f2f2']); $('c-pants').value = pick(['#2b3a55', '#222222', '#7a6a4f', '#4a4a4a']);
  $('c-hair').value = pick(['#5a3a22', '#1a1412', '#d8b26a', '#a8461f', '#999999']); $('c-skin').value = pick(['#f1c7a5', '#e8b998', '#c68c63', '#8d5a3b']); dress(); };
dress();
$('view').onclick = e => { third = !third; e.target.firstChild.textContent = third ? '👁 Ich-Ansicht' : '🧍 Verfolger'; e.target.blur(); };

const mm = $('map').getContext('2d'), base = document.createElement('canvas');
base.width = base.height = 1360;
{ const c = base.getContext('2d'), k = 340 / S; c.scale(4, 4); c.fillStyle = '#dfe8d5'; c.fillRect(0, 0, 340, 340);
  c.fillStyle = '#9a8f86';
  for (let i = 0; i < roofs.length; i += 9) c.fillRect(roofs[i] * k - .5, 340 + roofs[i + 2] * k - .5, 1.6, 1.6);
  for (const [list, col] of [[map.roads, '#888'], [map.water, '#4a86b8']]) { c.strokeStyle = col;
    for (const w of list) { c.beginPath(); w.p.forEach(([x, n], i) => c[i ? 'lineTo' : 'moveTo'](x * k, 340 - n * k)); c.stroke(); } } }
$('map').onclick = e => {
  const big = $('map').classList;
  if (!big.contains('big')) return big.add('big'); // erst vergrößern, dann Ziel wählen
  big.remove('big');
  const r = e.target.getBoundingClientRect(); if (games.mapClick((e.clientX - r.left) / r.width * S, (1 - (e.clientY - r.top) / r.height) * S)) return;
  goto((e.clientX - r.left) / r.width * S, (1 - (e.clientY - r.top) / r.height) * S); };

const games = initGames({ THREE, scene, map, ground, player, goto, size: S, toLocal, free, sound, daylight: t => sky.set(t), track });
{ // Sprungziele
  $('places').add(new Option('🏰 Burg Teck', 'teck'), 1);
  $('places').add(new Option('🎬 Rundflug', 'tour'), 1);
}
// Segelflieger kreisen über der Teck
const gliders = [0, 1, 2].map(i => {
  const g = new THREE.Group(), white = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x333333 });
  for (const [w, h, d, z, y] of [[18, .25, 1.4, 0, 0], [.9, .9, 8, 1, 0], [5, .2, .9, 5, 0], [.2, 1.8, .9, 5, .9]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), white); m.position.set(0, y, z); g.add(m); }
  scene.add(g); return { g, r: 150 + i * 90, h: 110 + i * 45, a: i * 2.1 };
});
function glide(dt) {
  const [x, n] = games.teck, y = ground(x, -n);
  for (const o of gliders) { o.a += dt * 30 / o.r; o.g.position.set(x + Math.cos(o.a) * o.r, y + o.h + Math.sin(o.a * 2) * 8, -n + Math.sin(o.a) * o.r); o.g.rotation.set(0, Math.PI - o.a, -.3, 'YXZ'); }
}
// Rundflug: Kamera fliegt von allein, jede Eingabe beendet ihn
let tour = null;
function startTour() {
  const [tx, tn] = games.teck, r = map.places.find(p => p.n === 'Rathaus')?.p || [2000, 1700];
  const pts = [[r[0] - 450, r[1] - 250, 130], [r[0], r[1] - 180, 90], [r[0] + 200, r[1] + 250, 100], [(r[0] + tx) / 2, (r[1] + tn) / 2 + 150, 170], [tx - 200, tn + 120, 90], [tx + 60, tn + 220, 80], [tx + 230, tn - 40, 90], [tx - 80, tn - 200, 110], [r[0] + 300, r[1] - 300, 160], [r[0] - 450, r[1] - 250, 130]];
  const path = new THREE.CatmullRomCurve3(pts.map(([x, n, h]) => new THREE.Vector3(x, ground(x, -n) + h, -n)));
  if (!flying) toggleFly();
  tour = { t: 0, path };
}
function tourStep(dt) {
  tour.t += dt / 75;
  if (tour.t >= 1) return endTour();
  const p = tour.path.getPointAt(tour.t), [tx, tn] = games.teck, r = map.places.find(q => q.n === 'Rathaus')?.p || [2000, 1700];
  const w = THREE.MathUtils.smoothstep(tour.t, .2, .38) * (1 - THREE.MathUtils.smoothstep(tour.t, .78, .92)); // erst Städtle, dann Teck, dann zurück
  const x = r[0] + (tx - r[0]) * w, z = -(r[1] + (tn - r[1]) * w);
  pos.set(p.x, 0, p.z); alt = p.y - ground(p.x, p.z);
  yaw = Math.atan2(x - p.x, -(z - p.z)); pitch = Math.atan2(p.y - ground(x, z) - 15, Math.hypot(x - p.x, z - p.z));
}
function endTour() { tour = null; alt = Math.max(alt, 40); }
for (const ev of ['keydown', 'pointerdown']) addEventListener(ev, () => { if (tour) endTour(); });
$('places').onchange = e => { if (tour) endTour(); if (e.target.value === 'tour') startTour(); else if (e.target.value === 'teck') { // Luftansicht auf die Burg
    const from = [3625, 1902]; player.set(from, { flying: true, alt: 446 - ground(from[0], -from[1]), face: [3688, 1862] }); pitch = 0.06; // Blick auf die Talseite der Burg
  } else { const p = map.places[e.target.value]; if (p) visit(p.p); } e.target.value = ''; e.target.blur(); };
if (start) { // Start: Überblick über das Städtle mit Blick zur Teck
  const [x, n] = start.p; player.set([x - 220, n - 60], { flying: true, alt: 90, face: games.teck }); pitch = 0.3;
}
$('title').textContent = 'Owen in 3D';
$('go').disabled = false; $('go').textContent = 'Los geht’s';
$('go').onclick = () => { $('intro').style.display = 'none'; document.body.classList.add('playing'); avatar.setName($('name').value.trim()); sound(523, 784); life.audio();
  if ($('go').dataset.started) return; $('go').dataset.started = 1;
  if (start) { goto(...free(start.p, 6)); if (flying) toggleFly(); pitch = 0.08; visit(map.places.find(p => p.n === 'Marienkirche')?.p || start.p); heading = yaw; } };
if (new URLSearchParams(location.search).has('test')) window.owen = { fix, life, track, st, player, games, pos, sound, solid, coins, scene, sky, avatar, camera };
let last = performance.now();
const neubau = bake.build(() => buildNeubau({ THREE, scene, ground, solid, built, key, glow }));
const details = bake.build(() => buildDetails({ THREE, scene, map, ground, solid, built, key, mobile }));
if (window.owen) Object.assign(window.owen, { details, renderer });
const landmarks = bake.build(() => buildLandmarks({ THREE, scene, map, ground, styles, faces, glow, built, key, mobile }));
const daecher = buildDaecher({ THREE, scene, roofs: minster.roofs, colors: faces.roofCol, material: faces.roofMat, styles, skip: strassenDach(styles), mobile });
const halle = bake.build(() => buildTeckhalle({ THREE, scene, map, ground, solid, built, key, glow }));
const strassen = bake.build(() => buildStrassen({ THREE, scene, map, ground, roofs: minster.roofs, styles, solid, built, key, glow }));
bake.build(() => buildStrom({ THREE, scene, ground, solid, key, masts: arten.mast }));
if (window.owen) window.owen.daecher = daecher;
const boden = createBoden({ THREE, scene, material: terrainMat, map, ground, built, key, mobile });
const gfx = createGfx({ THREE, scene, renderer, sun, mobile, trees, crown: crownFar, crownMat, terrainMat, cloudMat });
bake.finish([trunkMesh]);
gfx.flags();
const focus = { x: 0, y: 0, z: 0 };
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y;
  let s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + joy.x;
  const riding = ride && !flying;
  if (!flying && !riding && third) { yaw += s * dt * 2.2; s = 0; } // Steuerkreis lenkt
  yaw += ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * dt * 2;
  let v = (flying ? 60 : keys.ShiftLeft || Math.hypot(joy.x, joy.y) > 0.97 ? 14 : 5) * dt; // Joystick ganz durchdrücken = rennen
  let dx, dz, fw = f;
  if (riding) {
    const k = RIDES[ride], steer = st.crash || frozen ? 0 : THREE.MathUtils.clamp(s, -1, 1);
    yaw += steer * dt * k.turn / (1 + Math.abs(st.v) / 11) * (st.air ? .5 : 1) * (st.v < 0 ? -1 : 1);
    const ax = Math.sin(yaw), az = -Math.cos(yaw);
    const slope = THREE.MathUtils.clamp((ground(pos.x, pos.z) - ground(pos.x + ax * 3, pos.z + az * 3)) / 3, -.5, .5);
    if (st.crash > 0) { st.crash -= dt; if (st.crash <= 0) { st.crash = 0; $('flash').textContent = ''; const r = games.respawn(); if (r) player.set(r.at, { face: r.face, bike: true }); } }
    else if (!frozen) {
      const dist = st.v * dt;
      dx = ax * dist; dz = az * dist; pedal += dt * (f > .15 ? 4 + st.v * .5 : 0);
      vehicles[ride]?.spin(dist);
    }
    lean += (-steer * Math.min(1, Math.abs(st.v) / 8) * .45 - lean) * Math.min(1, dt * 8);
    dx ||= 0; dz ||= 0; s = 0; fw = st.v < 0 ? -1 : 1;
  } else {
    dx = (Math.sin(yaw) * f + Math.cos(yaw) * s) * v; dz = (-Math.cos(yaw) * f + Math.sin(yaw) * s) * v; lean = 0;
  }
  const nx = THREE.MathUtils.clamp(pos.x + dx, 1, S - 1), nz = THREE.MathUtils.clamp(pos.z + dz, 1 - S, -1);
  const ox = pos.x, oz = pos.z;
  let hit = false;
  if (flying || !solid.has(key(nx, pos.z))) pos.x = nx; else hit = true;
  if (flying || !solid.has(key(pos.x, nz))) pos.z = nz; else hit = true;
  if (riding && !st.crash) {
    if (hit) { if (st.v > 8) crash('wand'); else st.v *= .6; }
    for (const o of track.rocks) if (Math.hypot(o.x - pos.x, o.z - pos.z) < o.r && st.y - ground(o.x, o.z) < o.h) { if (st.v > 4) crash(o.log ? 'stamm' : 'stein'); else { st.v = 0; pos.x = ox; pos.z = oz; } break; }
    const ax = Math.sin(yaw), az = -Math.cos(yaw);
    const slope = THREE.MathUtils.clamp((ground(pos.x, pos.z) - ground(pos.x + ax * 3, pos.z + az * 3)) / 3, -.5, .5);
    if (!st.crash && !frozen) {
      const before = st.air;
      const impact = step(st, RIDES[ride], dt, { throttle: f, slope, ground: surface(pos.x, pos.z), offroad: !track.onTrail(pos.x, pos.z) && !map.onRoad(pos.x, pos.z) });
      if (impact > 5 && impact <= 11) { st.v *= .72; navigator.vibrate?.(60); } // harte Landung kostet Tempo
      if (impact > 11) crash('landung ' + impact.toFixed(1)); else if (before > .5 && !st.air) { $('flash').textContent = `Sprung! ${before.toFixed(1)} s`; flashFor = 1.2; sound(660, 990); }
    } else st.y = surface(pos.x, pos.z);
  }
  alt = THREE.MathUtils.clamp(alt + ((keys.Space ? 1 : 0) - (keys.KeyC ? 1 : 0)) * 50 * dt, 10, 600);
  const feet = riding ? st.y : ground(pos.x, pos.z);
  camera.position.set(pos.x, feet + (flying ? alt : 1.7), pos.z);
  camera.rotation.set(flying && !pitch ? -0.35 : -pitch, -yaw, 0, 'YXZ');
  player.y = camera.position.y;
  const mx = pos.x - ox, mz = pos.z - oz, moved = Math.hypot(mx, mz);
  if (riding) heading = yaw;
  else if (moved > 0.001) heading = fw < 0 ? yaw : Math.atan2(mx, -mz); else if (!f) heading += Math.atan2(Math.sin(yaw - heading), Math.cos(yaw - heading)) * Math.min(1, dt * 3);
  avatar.root.visible = third && !flying && !tour;
  footLift += (paved(pos.x, pos.z) - footLift) * Math.min(1, dt * 14);
  avatar.root.position.set(pos.x, feet + footLift, pos.z);
  avatar.update(dt, riding ? 0 : moved / Math.max(dt, 1e-3), heading);
  for (const k in vehicles) vehicles[k].group.visible = riding && k === ride;
  if (riding && !vehicles[ride]) { vehicles[ride] = vehicle(THREE, ride); avatar.root.add(vehicles[ride].group); }
  avatar.ride(riding ? ride : null, pedal, st.air > .15);
  avatar.root.rotation.order = 'YXZ';
  if (riding) {
    const ax = Math.sin(yaw), az = -Math.cos(yaw), tip = st.air ? Math.atan2(st.vy, Math.max(4, st.v)) * .6 : Math.atan2(surface(pos.x + ax * .6, pos.z + az * .6) - surface(pos.x - ax * .6, pos.z - az * .6), 1.2);
    avatar.root.rotation.y = -yaw;
    avatar.root.rotation.x = st.crash ? -Math.min(1.5, (1.8 - st.crash) * 5) : tip;
    avatar.root.rotation.z = st.crash ? Math.min(1.2, (1.8 - st.crash) * 3) : lean;
  } else avatar.root.rotation.x = avatar.root.rotation.z = 0;
  if (avatar.root.visible) { // Kamera hinter der Figur, vor Wänden näher ran
    const fx = Math.sin(yaw), fz = -Math.cos(yaw), want = riding ? 5.4 + Math.abs(st.v) * .06 : 4.8;
    let d = 0.6; while (d < want && !solid.has(key(pos.x - fx * (d + 0.4), pos.z - fz * (d + 0.4)))) d += 0.2;
    const cx = pos.x - fx * d, cz = pos.z - fz * d;
    camera.position.set(cx, Math.max(ground(cx, cz) + 0.9, feet + 2.1 + d * 0.16 + pitch * 2.5), cz);
    const tilt = riding ? THREE.MathUtils.clamp((ground(pos.x + fx * 8, pos.z + fz * 8) - ground(pos.x, pos.z)) / 8, -.4, .25) * .7 : 0;
    camTilt += (tilt - camTilt) * Math.min(1, dt * 4);
    camera.rotation.set(-0.12 + camTilt - pitch * 0.7, -yaw, 0, 'YXZ');
  }
  const fov = (camera.aspect < 1 ? 88 : 70) + (riding ? Math.max(0, st.v - 7) * .9 : 0);
  if (Math.abs(camera.fov - fov) > .1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
  $('speedo').innerHTML = riding ? `${Math.round(Math.abs(st.v) * 3.6)}<small>km/h</small>` : '';
  if (flashFor > 0 && (flashFor -= dt) <= 0 && !st.crash) $('flash').textContent = '';
  if (tour) { tourStep(dt); camera.position.set(pos.x, ground(pos.x, pos.z) + alt, pos.z); camera.rotation.set(-pitch, -yaw, 0, 'YXZ'); }
  train?.(dt); glide(dt); sky.update(dt); focus.x = pos.x; focus.z = pos.z; focus.y = ground(pos.x, pos.z); gfx.update(focus); bake.update(pos.x, pos.z); landmarks.update(); neubau.update(); strassen.update(); halle.update(); boden.update(focus, pos.y - focus.y, snow.value < .3, dt);
  const hour = sky.hour;
  life.update(dt, { x: pos.x, z: pos.z, hour, night: glow.value > .6, moving: moved / Math.max(dt, 1e-3) > .5 ? (moved / dt > 8 ? 4 : 2.6) : 0, riding, speed: Math.abs(st.v), air: st.air, wet: sky.wet, flying });
  if (riding && !st.crash && !frozen && !games.racing) for (const c of life.cars) if (c.g.visible && Math.hypot(c.g.position.x - pos.x, c.g.position.z - pos.z) < 1.7 && st.y - ground(pos.x, pos.z) < 1.4) { if (st.v + c.v > 5) crash(); else st.v = 0; }
  let goal; try { goal = games.update(dt); } catch (e) { console.error(e); } // ein Spielfehler soll nie das Bild einfrieren
  if (goal?.alt != null && flying && !keys.Space && !keys.KeyC) { // Flughilfe: Höhe sanft zum nächsten Ring
    alt += THREE.MathUtils.clamp(goal.alt - (ground(pos.x, pos.z) + alt), -40 * dt, 40 * dt);
    alt = Math.max(10, alt);
  }
  for (const c of coins) {
    c.rotation.z += dt * 2;
    if (c.visible && Math.hypot(c.position.x - pos.x, c.position.z - pos.z) < 3 && !flying) { c.visible = false; got++; sound(988, 1319); showCoins(); }
  }
  // Karte: klein = Ausschnitt um die Figur, groß = ganzer Ort
  const big = $('map').classList.contains('big'), k = 340 / S, zoom = big ? 1 : 6, px = pos.x * k, py = 340 + pos.z * k;
  mm.save(); mm.fillStyle = '#b9cfa8'; mm.fillRect(0, 0, 340, 340);
  if (!big) { mm.translate(170, 170); mm.scale(zoom, zoom); mm.translate(-px, -py); }
  mm.drawImage(base, 0, 0, 340, 340); mm.fillStyle = '#e59a00';
  for (const c of coins) if (c.visible) { mm.beginPath(); mm.arc(c.position.x * k, 340 + c.position.z * k, 4.5 / zoom * (big ? 1 : 1.8), 0, 7); mm.fill(); }
  mm.translate(px, py); mm.rotate(yaw); mm.scale(1.4 / zoom, 1.4 / zoom); mm.globalAlpha = games.hideMe ? 0 : 1; mm.fillStyle = '#7c4dff'; mm.strokeStyle = '#fff'; mm.lineWidth = 2.5;
  mm.beginPath(); mm.moveTo(0, -13); mm.lineTo(9, 10); mm.lineTo(0, 5); mm.lineTo(-9, 10); mm.closePath(); mm.stroke(); mm.fill(); mm.restore();
  teck.update(); church.update();
  if (!window.norender) renderer.render(scene, camera);
});
