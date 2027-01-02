import * as THREE from 'three';
import { initGames } from './games.js';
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
function ground(x, z) {
  const c = THREE.MathUtils.clamp(x / STEP, 0, N - 1.001), r = THREE.MathUtils.clamp(-z / STEP, 0, N - 1.001);
  const i = c | 0, j = r | 0, u = c - i, v = r - j, h = (a, b) => H[b * N + a];
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}
{ // Gelände mit Luftbild
  const g = new THREE.PlaneGeometry(S, S, N - 1, N - 1);
  g.rotateX(-Math.PI / 2); g.translate(S / 2, 0, -S / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const tex = new THREE.TextureLoader().load('data/ortho.jpg');
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex })));
}
function mesh(data, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })));
}
function tinted(data, palette) { // Farbe je 30-m-Feld, damit nicht jedes Haus gleich aussieht
  const g = new THREE.BufferGeometry(), col = new Float32Array(data.length), c = new THREE.Color();
  for (let i = 0; i < data.length; i += 9) {
    const h = Math.abs(Math.sin(Math.round(data[i] / 14) * 12.9898 + Math.round(data[i + 2] / 14) * 78.233) * 43758.5453);
    c.setHex(palette[Math.floor((h % 1) * palette.length)]);
    for (let k = 0; k < 9; k += 3) c.toArray(col, i + k);
  }
  g.setAttribute('position', new THREE.BufferAttribute(data, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  scene.add(m); return m;
}
const houses = tinted(walls, [0xf1e9d8, 0xe8d9b5, 0xf6f3ec, 0xd9c3a5, 0xcfd6d4, 0xe6cfc0]);
const glow = { value: 0 }; // abends leuchten die Fenster
{ // Fenster: Raster im Shader, Höhe über Gelände je Eckpunkt
  const h = new Float32Array(walls.length / 3);
  for (let i = 0; i < h.length; i++) h[i] = walls[i * 3 + 1] - ground(walls[i * 3], walls[i * 3 + 2]);
  houses.geometry.setAttribute('up', new THREE.BufferAttribute(h, 1));
  houses.material.onBeforeCompile = s => {
    s.uniforms.glow = glow;
    s.vertexShader = 'attribute float up; varying float vUp; varying float vAlong;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvUp = up; vec2 tg = normalize(vec2(-normal.z, normal.x) + 1e-5); vAlong = dot(position.xz, tg);');
    s.fragmentShader = 'uniform float glow; varying float vUp; varying float vAlong;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 cell = vec2(vAlong / 2.3, (vUp - 0.35) / 2.8), f = fract(cell);
        float win = step(0.3, f.x) * step(f.x, 0.72) * step(0.3, f.y) * step(f.y, 0.78) * step(0.0, cell.y) * step(vUp, 13.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.12, 0.17), win);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.75, 0.3) * win * glow * step(0.45, fract(sin(dot(floor(cell), vec2(12.9898, 78.233))) * 43758.5453));`);
  };
}
tinted(roofs, [0xa8503c, 0x8f3f30, 0xb5654a, 0x7a4a3c, 0x5c5a5a]);
{ // Wolken
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, fog: false }), geo = new THREE.IcosahedronGeometry(1, 1);
  const clouds = new THREE.InstancedMesh(geo, m, 90), o = new THREE.Object3D();
  for (let i = 0; i < 90; i++) {
    const a = i / 3 | 0, r = n => Math.abs(Math.sin(n * 91.7) * 4375.85) % 1;
    o.position.set(r(a + 1) * S + (i % 3) * 55, 620 + r(a + 7) * 120, -r(a + 13) * S);
    o.scale.set(70 + r(i) * 50, 22 + r(i + 2) * 12, 45 + r(i + 5) * 30); o.updateMatrix(); clouds.setMatrixAt(i, o.matrix);
  }
  scene.add(clouds);
}
{ // Bäume
  const n = trees.length / 4, crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x4d7a38 }), n);
  const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const [x, y, z, h] = trees.subarray(i * 4, i * 4 + 4);
    o.position.set(x, y + h * 0.6, z); o.scale.set(h * 0.28, h * 0.42, h * 0.28); o.updateMatrix(); crown.setMatrixAt(i, o.matrix);
  }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.7, 1, 5), new THREE.MeshLambertMaterial({ color: 0x6b4a2f }), n);
  for (let i = 0; i < n; i++) {
    const [x, y, z, h] = trees.subarray(i * 4, i * 4 + 4);
    o.position.set(x, y + h * 0.2, z); o.scale.set(h * 0.07, h * 0.4, h * 0.07); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
  }
  scene.add(crown, trunk);
}
function ribbons(list, width, color, lift) {
  const pos = [];
  for (const way of list) for (let k = 1; k < way.p.length; k++) {
    const [ax, an] = way.p[k - 1], [bx, bn] = way.p[k], len = Math.hypot(bx - ax, bn - an);
    if (!len) continue;
    const w = width(way.t) / 2, ox = -(bn - an) / len * w, on = (bx - ax) / len * w, parts = Math.ceil(len / 4);
    for (let s = 0; s < parts; s++) {
      const q = [s / parts, (s + 1) / parts].flatMap(t => [1, -1].map(side => {
        const x = ax + (bx - ax) * t + ox * side, z = -(an + (bn - an) * t + on * side);
        return [x, ground(x, z) + lift, z];
      }));
      for (const i of [0, 1, 2, 1, 3, 2]) pos.push(...q[i]);
    }
  }
  mesh(new Float32Array(pos), color);
}
ribbons(map.roads, t => ({ primary: 8, secondary: 7, tertiary: 6, residential: 5 })[t] || 2.2, 0x777777, 0.35);
ribbons(map.water, t => t === 'river' ? 7 : 2, 0x4a86b8, 0.25);

// Teckbahn: Gleise aneinanderhängen und einen Zug darauf pendeln lassen
let train = null;
{ const rails = (map.rails || []).filter(r => !r.siding), len = p => p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
  ribbons((map.rails || []).map(r => ({ p: r.p })), () => 2.6, 0x4a3f38, 0.45);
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
    const total = len(line), cars = [0, 1, 2].map(() => {
      const g = new THREE.Group(); g.name = 'zug'; const box = (w, h, d, c, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .15 })); m.position.y = y; g.add(m); };
      box(3, 2.6, 16, 0xc8102e, 2); box(3.05, 0.8, 14.5, 0x1b2430, 2.5); box(2.6, 0.4, 15.5, 0xdddddd, 3.5); scene.add(g); return g; });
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
      cars.forEach((c, i) => { const [x, z, a] = at(s + (i - 1) * 16.6); c.position.set(x, ground(x, z) + .3, z); c.rotation.y = a; });
    };
  }
}

// Kollision: Wandkanten in ein 1-m-Raster
const solid = new Set(), key = (x, z) => Math.floor(x) * 10000 + Math.floor(-z);
for (let i = 0; i < walls.length; i += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
  const x = walls[i + a], z = walls[i + a + 2], dx = walls[i + b] - x, dz = walls[i + b + 2] - z;
  const n = Math.ceil(Math.hypot(dx, dz) * 2) + 1;
  for (let s = 0; s <= n; s++) solid.add(key(x + dx * s / n, z + dz * s / n));
}

const pos = new THREE.Vector3(S / 2, 0, -S / 2);
let yaw = 0, pitch = 0, flying = false, alt = 120, speed = 0;
function toLocal(lat, lon) { // Näherung um Owen, auf wenige Meter genau
  const e = 533188 + (lon - 9.45) * 73780, n = 5381650 + (lat - 48.5872) * 111200 + (lon - 9.45) * 780;
  return [e - 531000, n - 5380000];
}
const player = {
  bike: false, y: 0,
  get yaw() { return yaw; },
  get x() { return pos.x; }, get z() { return pos.z; },
  set([x, n], { flying: f = false, alt: a = 120, face, bike = false } = {}) {
    goto(...free([x, n], f ? 0 : 4)); if (f !== flying) toggleFly(); alt = a; pitch = 0; speed = 0; this.bike = bike;
    if (face) yaw = Math.atan2(face[0] - x, face[1] - n);
  },
};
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
for (const [i, p] of map.places.entries()) $('places').add(new Option(p.n, i));
const start = map.places.find(p => /^rathaus/i.test(p.n)) || map.places.find(p => /marienkirche/i.test(p.n)) || map.places[0];
if (start) { goto(...free(start.p, 6)); yaw = Math.atan2(3700 - pos.x, 1856 + pos.z); }
$('places').onchange = e => { const p = map.places[e.target.value]; if (p) goto(...p.p); e.target.blur(); };
const toggleFly = () => { flying = !flying; document.body.classList.toggle('flying', flying); $('fly').firstChild.textContent = flying ? 'Laufen' : 'Fliegen'; };
$('menu').onclick = () => $('hud').classList.toggle('open');
$('help').onclick = () => {
  const rows = games.games.map(g => { let t = 0; try { t = +localStorage.getItem('owen3d.' + g.id) || 0; } catch {} return t ? `<li>${g.name}: ${t} s</li>` : ''; }).join('');
  $('best').innerHTML = rows ? `<b>Deine Bestzeiten</b><ul>${rows}</ul>` : '';
  $('go').textContent = 'Weiter'; $('intro').style.display = 'flex';
};
$('fly').onclick = e => { toggleFly(); e.target.blur(); };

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
const showCoins = () => $('coins').textContent = got === coins.length ? '🏆 Alle Taler gefunden!' : `Teck-Taler: ${got}/${coins.length}`;
showCoins();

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

function daylight(t) {
  const a = (t - 6) / 14 * Math.PI, up = Math.max(0, Math.sin(a));
  glow.value = THREE.MathUtils.clamp((0.35 - up) * 3, 0, 1);
  sun.position.set(Math.cos(a), up + 0.1, 0.5); sun.intensity = up * 2.2; amb.intensity = 0.35 + up;
  scene.background.setHSL(0.58, 0.55, 0.08 + up * 0.65); scene.fog.color.copy(scene.background);
}
$('time').oninput = e => daylight(+e.target.value); daylight(14);

const mm = $('map').getContext('2d'), base = document.createElement('canvas');
base.width = base.height = 340;
{ const c = base.getContext('2d'), k = 340 / S; c.fillStyle = '#dfe8d5'; c.fillRect(0, 0, 340, 340);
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

const games = initGames({ THREE, scene, map, ground, player, goto, size: S, toLocal, free, sound, daylight: t => { $('time').value = t; daylight(t); } });
{ // Burg Teck: Fahne und Sprungziel
  const [x, n] = games.teck, y = ground(x, -n);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, 40), new THREE.MeshLambertMaterial({ color: 0x555555 }));
  pole.position.set(x, y + 20, -n);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshBasicMaterial({ color: 0xffd21f, side: THREE.DoubleSide }));
  flag.position.set(x + 7, y + 36, -n); scene.add(pole, flag);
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
    const [x, n] = games.teck; const from = [x - 190, n - 110]; player.set(from, { flying: true, alt: ground(x, -n) - ground(from[0], -from[1]) + 75, face: games.teck }); pitch = 0.28;
  } else { const p = map.places[e.target.value]; if (p) visit(p.p); } e.target.value = ''; e.target.blur(); };
if (start) { // Start: Überblick über das Städtle mit Blick zur Teck
  const [x, n] = start.p; player.set([x - 220, n - 60], { flying: true, alt: 90, face: games.teck }); pitch = 0.3;
}
$('title').textContent = 'Owen in 3D';
$('go').disabled = false; $('go').textContent = 'Los geht’s';
$('go').onclick = () => { $('intro').style.display = 'none'; sound(523, 784); };
if (new URLSearchParams(location.search).has('test')) window.owen = { player, games, pos, sound, solid, coins, scene };
let last = performance.now();
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y;
  let s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + joy.x;
  if (player.bike && !flying) { yaw += s * dt * 1.8; s = 0; } // auf dem Rad lenkt der Steuerkreis
  yaw += ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * dt * 2;
  let v = (flying ? 60 : keys.ShiftLeft || Math.hypot(joy.x, joy.y) > 0.97 ? 14 : 5) * dt; // Joystick ganz durchdrücken = rennen
  if (player.bike && !flying) { // Rad: bergab schneller
    const slope = ground(pos.x, pos.z) - ground(pos.x + Math.sin(yaw) * 4, pos.z - Math.cos(yaw) * 4);
    speed = THREE.MathUtils.clamp(speed + (f > 0 ? 4 : -6) * dt + slope * 3 * dt, 0, 28);
    v = speed * dt;
  }
  const fw = player.bike && !flying ? (speed > 0 ? 1 : 0) : f;
  const dx = (Math.sin(yaw) * fw + Math.cos(yaw) * s) * v, dz = (-Math.cos(yaw) * fw + Math.sin(yaw) * s) * v;
  const nx = THREE.MathUtils.clamp(pos.x + dx, 1, S - 1), nz = THREE.MathUtils.clamp(pos.z + dz, 1 - S, -1);
  if (flying || !solid.has(key(nx, pos.z))) pos.x = nx;
  if (flying || !solid.has(key(pos.x, nz))) pos.z = nz;
  alt = THREE.MathUtils.clamp(alt + ((keys.Space ? 1 : 0) - (keys.KeyC ? 1 : 0)) * 50 * dt, 10, 600);
  camera.position.set(pos.x, ground(pos.x, pos.z) + (flying ? alt : 1.7), pos.z);
  camera.rotation.set(flying && !pitch ? -0.35 : -pitch, -yaw, 0, 'YXZ');
  player.y = camera.position.y;
  if (tour) { tourStep(dt); camera.position.set(pos.x, ground(pos.x, pos.z) + alt, pos.z); camera.rotation.set(-pitch, -yaw, 0, 'YXZ'); }
  train?.(dt); glide(dt);
  let goal; try { goal = games.update(dt); } catch (e) { console.error(e); } // ein Spielfehler soll nie das Bild einfrieren
  if (goal?.alt != null && flying && !keys.Space && !keys.KeyC) { // Flughilfe: Höhe sanft zum nächsten Ring
    alt += THREE.MathUtils.clamp(goal.alt - (ground(pos.x, pos.z) + alt), -40 * dt, 40 * dt);
    alt = Math.max(10, alt);
  }
  for (const c of coins) {
    c.rotation.z += dt * 2;
    if (c.visible && Math.hypot(c.position.x - pos.x, c.position.z - pos.z) < 3 && !flying) { c.visible = false; got++; sound(988, 1319); showCoins(); }
  }
  const k = 340 / S, px = pos.x * k, py = 340 + pos.z * k;
  mm.drawImage(base, 0, 0); mm.fillStyle = '#ffc31f';
  for (const c of coins) if (c.visible) mm.fillRect(c.position.x * k - 3, 340 + c.position.z * k - 3, 6, 6);
  mm.save(); mm.translate(px, py); mm.rotate(yaw); mm.globalAlpha = games.hideMe ? 0 : 1; mm.fillStyle = '#d22';
  mm.beginPath(); mm.moveTo(0, -10); mm.lineTo(6, 7); mm.lineTo(-6, 7); mm.fill(); mm.restore();
  renderer.render(scene, camera);
});
