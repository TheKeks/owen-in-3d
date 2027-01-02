// Häuser mit nachgebauter Fassade. Vorlage: freie Fotos von Wikimedia Commons (nur angeschaut, nicht eingebettet).
// at = Adresse aus map.houses oder [Ost, Nord]; low = [Farbe, bis Höhe]; timber = [Balkenfarbe, ab Höhe]; axis = Fensterabstand
export const STYLES = [
  { at: [2327, 1698], wall: 0xdc9f3a, shutter: 0x3c4636, axis: 2.75, roof: 0x8a4a3a, floor: 3.7, top: 7.9 },                                       // Rathaus
  { at: 'Kirchheimer Straße 51', wall: 0xf1eadb, low: [0xe2d6c0, 3], timber: [0x6b211b, 3], shutter: 0x59622f, axis: 2.9, roof: 0xb4593c }, // Alte Herberge
  { at: 'Kirchheimer Straße 53', wall: 0xe8dcb9, shutter: 0xdcdad6, axis: 2.9, roof: 0x59382d },
  { at: 'Teckstraße 11', wall: 0xf3f1ec, shutter: 0x59251e, axis: 3.6, roof: 0x7d4a3b, sign: 'Backhaus' },
  { at: 'Teckstraße 15', wall: 0xdccdaa, timber: [0x352a22, 5.8], shutter: 0x6b9150, axis: 2.8, roof: 0xb0603f },
  { at: 'Teckstraße 17', wall: 0xdfe8dc, axis: 2.8, roof: 0x9a4a38 },
  { at: 'Teckstraße 19', wall: 0xcbb795, low: [0xb98a61, 3.6], axis: 2.6, roof: 0x9c5038 },
  { at: 'Steigstraße 3', wall: 0xf4f2ec, shutter: 0x8f979c, axis: 2.9, roof: 0x94472f, sign: 'Gastwirtschaft' },
  { at: 'Marktstraße 4', wall: 0xd3cabb, low: [0x74231d, 1.2], axis: 2.8, roof: 0x6b4638 },
  { at: 'Marktstraße 6', wall: 0xd3cabb, low: [0x74231d, 1.2], axis: 2.8, roof: 0x6b4638 },
  { at: 'Marktstraße 12', wall: 0xefe7d6, low: [0xb59d77, 3.4], axis: 4.2, roof: 0x6e3c31, sign: 'Bernhardskapelle' },
  { at: 'Kirchstraße 3', wall: 0xeadfb8, timber: [0x2c2520, 6], shutter: 0x2d2d2a, axis: 2.7, roof: 0x7a5647 },             // Pfarrhaus
  { at: 'Eisenbahnstraße 1', wall: 0x9aa6b0, low: [0xf0e6c6, 6.6], shutter: 0x98a2aa, axis: 3, roof: 0x8d2a26, sign: 'Owen (Teck)' }, // Bahnhof
  { at: 'Wehrbachstraße 6', wall: 0xf5f3ee, shutter: 0x2f4034, axis: 3.1, roof: 0xa04a38 },                                // Schlössle
  { at: 'Wehrbachstraße 8', wall: 0xf5f3ee, shutter: 0x2f4034, axis: 3.1, roof: 0xa04a38 },
  // Häuser an der Hauptstraße, Farben nach Mapillary-Straßenfotos (2018/2025)
  { at: [2268, 1701], wall: 0xe9e3d6, axis: 2.6, roof: 0x6e3f37, floor: 3.4 },                                               // Schule
  { at: [2224, 1724], wall: 0xbfae8c, low: [0xa59c8c, 2.9], shutter: 0x6a5a48, axis: 3, roof: 0x6b4a3c, sign: 'Gaststätte Brücke' },
  { at: [2255, 1671], wall: 0x955350, low: [0xe6dfcc, 3], axis: 2.9 },
  { at: [2256, 1652], wall: 0xbab4ad, axis: 2.9 },
  { at: [2226, 1668], wall: 0xdccdb3, axis: 3, roof: 0x5d4439 },
  { at: [2262, 1592], wall: 0x7d8796, axis: 3.2, roof: 0x5a4a45 },
  { at: [2258, 1581], wall: 0xc4b08a, axis: 3.2, roof: 0x54443d },
  { at: [2233, 1576], wall: 0xcdbd72, low: [0x76767c, 3], axis: 3, roof: 0x5c4038 },
  { at: [2229, 1564], wall: 0xbfb1a8, shutter: 0xcfc8bd, axis: 2.7, roof: 0x55443f },
  { at: [2300, 1653], wall: 0xcdc1aa, axis: 2.9 },
  { at: [2328, 1645], wall: 0xe4dac6, low: [0x8f8b83, 3], axis: 3.1 },
  { at: [2310, 1635], wall: 0xbfb3a3, axis: 2.8 },
  { at: [2324, 1670], wall: 0xe8dfc6, axis: 2.8 },
];
export function resolveStyles(map) {
  const norm = s => s.toLowerCase().replace(/ß/g, 'ss').replace(/str\.?(?= )/, 'strasse').replace(/[\s-]/g, '');
  const houses = new Map(Object.entries(map.houses || {}).map(([k, p]) => [norm(k), p]));
  return STYLES.map(s => ({ ...s, p: Array.isArray(s.at) ? s.at : houses.get(norm(s.at)) })).filter(s => s.p);
}
const KIND = { scheune: 'scheune', farm: 'scheune', workshop: 'hall', garage: 'garage', garages: 'garage', carport: 'garage', shed: 'wood', hut: 'wood', barn: 'scheune', stable: 'scheune', farm_auxiliary: 'scheune', cabin: 'wood', industrial: 'hall', warehouse: 'hall', commercial: 'hall' };
export const kindStyles = map => (map.kinds || []).filter(k => KIND[k[2]]).map(([x, n, t]) => ({ p: [x, n], kind: KIND[t],
  wall: { garage: [0xd9d4c8, 0xc7c3ba, 0xe5e0d2], wood: [0x7a5a3e, 0x6b5039, 0x8b6a49], scheune: [0xcfc4ac, 0xbfb49f, 0xd8cfbb], hall: [0xb9bec2, 0xc9c6bd, 0xa9b2b8] }[KIND[t]][Math.round(x + n) % 3], axis: KIND[t] === 'hall' ? 5 : 99 }));

export function buildLandmarks({ THREE, scene, map, ground, styles, faces, glow, built, key, mobile }) {
  const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...o });
  const black = lam(0x3a3633), grey = lam(0xb9b7b0), copper = lam(0x6f2a20), gold = lam(0xd9ad3a, { emissive: 0x5a4310 });
  const box = (parent, w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };

  { // Rathaus: Uhrtürmchen auf dem First, Balkon über dem Eingang
    const g = new THREE.Group(); g.position.set(2328.3, 0, -1699.4); g.rotation.y = Math.atan2(0.498, 0.867); scene.add(g); // lokal x = First, -z = Nordwest
    const ridge = 62.5;
    box(g, 4.2, 3, 4.2, black, 0, ridge - .2, 0);
    for (const s of [-1, 1]) { // Geländer
      for (const h of [.5, 1]) { box(g, 4.6, .06, .06, black, 0, ridge + 1.3 + h, s * 2.25); box(g, .06, .06, 4.6, black, s * 2.25, ridge + 1.3 + h, 0); }
      for (let k = -4; k <= 4; k++) { box(g, .04, 1, .04, black, k * .55, ridge + 1.8, s * 2.25); box(g, .04, 1, .04, black, s * 2.25, ridge + 1.8, k * .55); }
    }
    box(g, 2.9, 2.6, 2.9, grey, 0, ridge + 2.6, 0); box(g, 3.5, .25, 3.5, black, 0, ridge + 4, 0);
    for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) box(g, .28, 2.2, .28, black, x, ridge + 5.2, z);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(.18, .5, .7, 16), gold); bell.position.set(0, ridge + 5.5, 0); g.add(bell);
    box(g, 3.7, .3, 3.7, black, 0, ridge + 6.4, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.3, 4).rotateY(Math.PI / 4), black); cap.position.set(0, ridge + 7.2, 0); g.add(cap);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.24, 14, 10), gold); ball.position.set(0, ridge + 8, 0); g.add(ball);
    box(g, .05, 2.4, .05, black, 0, ridge + 9.2, 0); box(g, 1, .05, .05, black, 0, ridge + 9, 0); box(g, .8, .3, .04, gold, .2, ridge + 9.8, 0);
    const c = document.createElement('canvas'); c.width = c.height = 128; const d = c.getContext('2d');
    d.fillStyle = '#c8402c'; d.beginPath(); d.arc(64, 64, 63, 0, 7); d.fill(); d.fillStyle = '#26211e'; d.beginPath(); d.arc(64, 64, 54, 0, 7); d.fill();
    d.fillStyle = '#d4573a'; d.beginPath(); d.arc(64, 64, 34, 0, 7); d.fill(); d.fillStyle = '#f2dfa0';
    for (let i = 0; i < 12; i++) { d.save(); d.translate(64, 64); d.rotate(i * Math.PI / 6); d.fillRect(-2, -52, 4, 12); d.restore(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    for (let k = 0; k < 4; k++) { const o = new THREE.Mesh(new THREE.CircleGeometry(1, 28), lam(0xffffff, { map: tex })); o.position.set(Math.sin(k * Math.PI / 2) * 1.48, ridge + 2.9, Math.cos(k * Math.PI / 2) * 1.48); o.rotation.y = k * Math.PI / 2; g.add(o); }
    const wall = -6.55, [ex, ez] = [2328.3 - .498 * 8, -(1699.4 + .867 * 8)], y = ground(ex, ez); // Eingang und Balkon
    box(g, 1.9, 2.9, .14, grey, 0, y + 1.45, wall); box(g, 1.4, 2.5, .2, lam(0x4a2f20), 0, y + 1.25, wall - .02); box(g, 2.6, .3, 1.2, grey, 0, y + .1, wall - .6);
    box(g, 2.8, .18, 1.1, grey, 0, y + 3.9, wall - .55); box(g, 2.8, .06, .06, black, 0, y + 4.9, wall - 1.08);
    for (let k = -6; k <= 6; k++) box(g, .04, 1, .04, black, k * .22, y + 4.4, wall - 1.08);
    const red = lam(0xc8342b), leaf = lam(0x3f7434);
    for (const x of [-8.1, -5.4, -2.7, 0, 2.7, 5.4, 8.1]) { if (!x) continue; box(g, 1.1, .22, .25, leaf, x, y + 3.55, wall - .16); for (let k = 0; k < 6; k++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(.13, 0), red); f.position.set(x - .45 + k * .18, y + 3.7 + (k % 2) * .06, wall - .22); g.add(f); } }
  }

  // Schriftzüge an der Seite, die zur nächsten Straße zeigt
  const near = (x, n) => { let b = 1e9; for (const w of map.roads) { if (/foot|path|track|steps/.test(w.t)) continue; for (let i = 1; i < w.p.length; i++) { const [a, c] = w.p[i - 1], [e, f] = w.p[i], dx = e - a, dn = f - c, t = Math.max(0, Math.min(1, ((x - a) * dx + (n - c) * dn) / (dx * dx + dn * dn || 1))); b = Math.min(b, Math.hypot(x - a - dx * t, n - c - dn * t)); } } return b; };
  for (const s of styles) {
    const own = [...faces.values()].filter(f => f.style === s && f.max - f.min > 3); if (!own.length) continue;
    if (!s.sign) continue;
    let best = null;
    for (const f of own) { const u = (f.min + f.max) / 2, x = f.nx * f.d + f.tx * u, z = f.nz * f.d + f.tz * u;
      for (const o of [-1, 1]) { const px = x + f.nx * o * 2, pz = z + f.nz * o * 2; if (built.has(key(px, pz))) continue; const q = near(px, -pz) - (f.max - f.min) * .15; if (!best || q < best.q) best = { q, x, z, nx: f.nx * o, nz: f.nz * o, W: f.max - f.min, f }; } }
    if (!best) continue;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const d = c.getContext('2d');
    d.font = `${s.sign.startsWith('Owen') ? '700 92px sans-serif' : '600 92px Georgia, serif'}`; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillStyle = '#33261f'; d.fillText(s.sign, 512, 66, 1000);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const w = Math.min(best.W * .8, 6), o = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), lam(0xffffff, { map: tex, transparent: true, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    o.position.set(best.x + best.nx * .06, best.f.lo + 2.85, best.z + best.nz * .06); o.rotation.y = Math.atan2(best.nx, best.nz); scene.add(o);
    if (s.sign === 'Bernhardskapelle') { // die drei roten Dachaufbauten
      const e = own.reduce((a, f) => f.max - f.min > a.max - a.min ? f : a), top = Math.max(...own.flatMap(f => f.ys)), xs = own.flatMap(f => [f.min, f.max].map(u => [f.nx * f.d + f.tx * u, f.nz * f.d + f.tz * u])), mid = xs.reduce((a, p) => [a[0] + p[0] / xs.length, a[1] + p[1] / xs.length], [0, 0]);
      [-.3, 0, .3].forEach((t, i) => { const b = box(scene, 2.6, 2.2, 2.4, copper, mid[0] + e.tx * (e.max - e.min) * t, (s.ridge || top) - .1 - i * .2, mid[1] + e.tz * (e.max - e.min) * t); b.rotation.y = Math.atan2(-e.tz, e.tx); });
    }
  }

  // Laternen im Ort (Lage angenommen): schwarzer Bogenmast mit Glockenschirm wie am Bahnhof
  const spots = [], taken = new Set();
  for (const w of map.roads) {
    if (!/residential|secondary|tertiary|primary|unclassified/.test(w.t)) continue;
    let run = 14, side = 1;
    for (let i = 1; i < w.p.length; i++) { const [a, c] = w.p[i - 1], [e, f] = w.p[i], l = Math.hypot(e - a, f - c) || 1;
      for (; run < l; run += 32) { const t = run / l, off = { primary: 5.6, secondary: 5.3, tertiary: 4.9 }[w.t] || 4.3, x = a + (e - a) * t - (f - c) / l * off * side, n = c + (f - c) * t + (e - a) / l * off * side; side = -side;
        let town = false, free = true;
        for (let p = -16; p <= 16; p += 4) for (let q = -16; q <= 16; q += 4) if (built.has(key(x + p, -(n + q)))) { town = true; if (Math.hypot(p, q) < 1) free = false; }
        const k = `${Math.round(x / 18)},${Math.round(n / 18)}`; if (!town || !free || taken.has(k)) continue; taken.add(k);
        spots.push([x, n, Math.atan2(-(f - c) * side, -(e - a) * side) ]); }
      run -= l; }
  }
  const parts = [], put = (g, c) => { const n = g.index ? g.toNonIndexed() : g; const k = n.attributes.position.count, q = new Float32Array(k * 3); for (let i = 0; i < k; i++) c.toArray(q, i * 3); parts.push([n.attributes.position.array, n.attributes.normal.array, q]); };
  const bl = new THREE.Color(0x23262a);
  put(new THREE.CylinderGeometry(.045, .08, 4.6, 8).translate(0, 2.3, 0), bl);
  put(new THREE.TorusGeometry(.45, .035, 6, 12, Math.PI).translate(.45, 4.6, 0), bl);
  put(new THREE.ConeGeometry(.3, .36, 14, 1, true).translate(.9, 4.5, 0), bl);
  const join = i => { const a = new Float32Array(parts.reduce((s, p) => s + p[i].length, 0)); let o = 0; for (const p of parts) { a.set(p[i], o); o += p[i].length; } return new THREE.BufferAttribute(a, 3); };
  const model = () => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', join(0)); geo.setAttribute('normal', join(1)); geo.setAttribute('color', join(2)); parts.length = 0; return geo; };
  const bulbM = lam(0xfff3d0, { emissive: 0xffc870, emissiveIntensity: 0 }), o = new THREE.Object3D(), old = model(), zn = new THREE.Color(0x8f979b);
  put(new THREE.CylinderGeometry(.045, .075, 5.4, 8).translate(0, 2.7, 0), zn); put(new THREE.BoxGeometry(.75, .09, .24).translate(.34, 5.42, 0), zn); // Neubaugebiete: schlanker Mast mit flachem Kopf
  for (const [core, geo, bulb] of [[1, old, new THREE.SphereGeometry(.13, 7, 5).translate(.9, 4.36, 0)], [0, model(), new THREE.BoxGeometry(.5, .03, .18).translate(.42, 5.36, 0)]]) {
    const set = spots.filter(([x, n]) => +(Math.hypot(x - 2285, n - 1690) < 300) === core); if (!set.length) continue;
    const poles = new THREE.InstancedMesh(geo, lam(0xffffff, { vertexColors: true }), set.length), bulbs = new THREE.InstancedMesh(bulb, bulbM, set.length);
    set.forEach(([x, n, a], i) => { o.position.set(x, ground(x, -n), -n); o.rotation.y = a + Math.PI / 2; o.updateMatrix(); poles.setMatrixAt(i, o.matrix); bulbs.setMatrixAt(i, o.matrix); });
    scene.add(poles, bulbs); }
  return { lamps: spots.length, update() { bulbM.emissiveIntensity = glow.value * 2.2; } };
}
