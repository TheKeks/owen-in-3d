// Brücken und Straßen: Brücken-„Häuser“ aus dem 3D-Modell entfernen, echte Brücken und durchgehende Straßen bauen
const WIDTH = { primary: 7, secondary: 6.5, secondary_link: 5, tertiary: 5.8, residential: 5, unclassified: 4.6, service: 3.2, track: 2.4, footway: 1.8, path: 1.1, steps: 1.8 };
const CAR = new Set(['primary', 'secondary', 'secondary_link', 'tertiary', 'residential', 'unclassified']);
const width = t => WIDTH[t] || 2;

function crossings(map) { // Stellen, an denen ein Weg über ein Gewässer führt (x = Ost, n = Nord)
  const out = [];
  const roads = map.roads.filter(r => r.t !== 'path' && r.t !== 'steps').sort((a, b) => width(b.t) - width(a.t));
  for (const r of roads) for (let i = 1; i < r.p.length; i++) {
    const [ax, ay] = r.p[i - 1], [bx, by] = r.p[i], rx = bx - ax, ry = by - ay;
    for (const w of map.water) for (let k = 1; k < w.p.length; k++) {
      const [cx, cy] = w.p[k - 1], [dx, dy] = w.p[k], sx = dx - cx, sy = dy - cy, den = rx * sy - ry * sx;
      if (!den) continue;
      const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const x = ax + rx * t, n = ay + ry * t, l = Math.hypot(rx, ry);
      if (!out.some(o => Math.hypot(o.x - x, o.n - n) < 9)) out.push({ x, n, dx: rx / l, dn: ry / l, w: width(r.t), t: r.t, half: 5.5, water: w.t });
    }
  }
  return out;
}

export function removeBridgeHouses({ map, walls, roofs }) {
  const bridges = crossings(map);
  const parent = [], ids = new Map(), find = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const name = (a, i) => `${Math.round(a[i] * 5)},${Math.round(a[i + 1] * 5)},${Math.round(a[i + 2] * 5)}`;
  const vid = k => { let v = ids.get(k); if (v === undefined) { v = parent.length; parent.push(v); ids.set(k, v); } return v; };
  const tri = [];
  for (let i = 0; i < walls.length; i += 9) {
    const a = vid(name(walls, i)), b = vid(name(walls, i + 3)), c = vid(name(walls, i + 6)); parent[find(b)] = find(a); parent[find(c)] = find(a); tri.push(a);
  }
  const inside = (px, pz, a, i) => { // Punkt im Dreieck (Grundriss)
    const s = (j, k) => (a[k] - a[j]) * (pz - a[j + 2]) - (a[k + 2] - a[j + 2]) * (px - a[j]);
    const d1 = s(i, i + 3), d2 = s(i + 3, i + 6), d3 = s(i + 6, i);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
  const gone = new Set();
  for (let i = 0; i < roofs.length; i += 9) for (const b of bridges) {
    if (Math.abs(roofs[i] - b.x) > 25 || Math.abs(-roofs[i + 2] - b.n) > 25 || !inside(b.x, -b.n, roofs, i)) continue;
    for (let k = 0; k < 9; k += 3) { const v = ids.get(name(roofs, i + k)); if (v !== undefined) gone.add(find(v)); }
  }
  const box = new Map(); // Ausdehnung der entfernten Klötze = Länge der Brücke
  walls.forEach((_, i) => { if (i % 9) return; const c = find(tri[i / 9]); if (!gone.has(c)) return;
    const list = box.get(c) || box.set(c, []).get(c); for (let k = 0; k < 9; k += 3) list.push([walls[i + k], -walls[i + k + 2]]); });
  for (const b of bridges) for (const pts of box.values()) {
    if (!pts.some(([x, n]) => Math.hypot(x - b.x, n - b.n) < 14)) continue;
    b.half = Math.min(14, Math.max(b.half, ...pts.map(([x, n]) => Math.abs((x - b.x) * b.dx + (n - b.n) * b.dn) + 1)));
  }
  const keepWalls = [], keepRoofs = [];
  for (let i = 0; i < walls.length; i += 9) if (!gone.has(find(tri[i / 9]))) for (let k = 0; k < 9; k++) keepWalls.push(walls[i + k]);
  for (let i = 0; i < roofs.length; i += 9) {
    if ([0, 3, 6].some(k => { const v = ids.get(name(roofs, i + k)); return v !== undefined && gone.has(find(v)); })) continue;
    for (let k = 0; k < 9; k++) keepRoofs.push(roofs[i + k]);
  }
  return { walls: new Float32Array(keepWalls), roofs: new Float32Array(keepRoofs), bridges, removed: gone.size };
}

// Höhe der Brückendecke an (x, z) oder -Infinity
export function makeDecks(bridges, land) {
  for (const b of bridges) {
    b.big = CAR.has(b.t) || b.t === 'service';
    b.W = b.w / 2 + (b.big ? 1.5 : 0.4);
    b.h0 = land(b.x - b.dx * b.half, -(b.n - b.dn * b.half)); b.h1 = land(b.x + b.dx * b.half, -(b.n + b.dn * b.half));
  }
  const height = (b, a) => { const t = (a / b.half + 1) / 2; return b.h0 + (b.h1 - b.h0) * t + (b.big ? 0.45 : 0.25) * Math.sin(Math.PI * t); };
  const deck = (x, z) => {
    let h = -Infinity;
    for (const b of bridges) {
      const ex = x - b.x, en = -z - b.n;
      if (Math.abs(ex) > 20 || Math.abs(en) > 20) continue;
      const a = ex * b.dx + en * b.dn, c = en * b.dx - ex * b.dn;
      if (Math.abs(a) <= b.half && Math.abs(c) <= b.W) h = Math.max(h, height(b, a));
    }
    return h;
  };
  deck.height = height;
  return deck;
}

export function buildBridges({ THREE, scene, map, bridges, deck, land, solid, key, grain }) {
  const segs = map.roads.flatMap(r => r.p.slice(1).map((q, i) => [r.p[i], q]));
  const onWay = (x, n) => segs.some(([[ax, an], [bx, bn]]) => { const vx = bx - ax, vn = bn - an; if (Math.abs(x - ax) > 80 || Math.abs(n - an) > 80) return false;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (n - an) * vn) / (vx * vx + vn * vn || 1))); return Math.hypot(x - ax - vx * t, n - an - vn * t) < 1; });
  const stone = [], cap = [], rail = [];
  for (const b of bridges) {
    const at = (a, c, y) => { const x = b.x + b.dx * a - b.dn * c, n = b.n + b.dn * a + b.dx * c; return [x, y, -n]; };
    const quad = (list, p, q, r, s) => list.push(...p, ...q, ...r, ...p, ...r, ...s);
    const parts = 16, bed = land(b.x, -b.n) - 0.4, span = b.half * 0.72, crown = deck.height(b, 0) - 0.22;
    for (const side of [-1, 1]) {
      const o = side * b.W, i = side * (b.W - 0.28), high = b.big ? 0.95 : 1.05;
      for (let k = 0; k < parts; k++) {
        const a0 = -b.half + 2 * b.half * k / parts, a1 = -b.half + 2 * b.half * (k + 1) / parts;
        const y0 = deck.height(b, a0), y1 = deck.height(b, a1);
        const [mx, , mz] = at((a0 + a1) / 2, o, 0), open = onWay(mx, -mz); // Weg mündet hier: keine Brüstung
        const arch = a => Math.abs(a) < span ? Math.max(bed, bed + (crown - bed) * Math.sqrt(1 - (a / span) ** 2)) : bed;
        quad(stone, at(a0, o, arch(a0)), at(a1, o, arch(a1)), at(a1, o, y1), at(a0, o, y0)); // Stirnwand mit Bogen
        if (open) continue;
        if (b.big) { // gemauerte Brüstung mit Abdeckplatte
          quad(stone, at(a0, o, y0), at(a1, o, y1), at(a1, o, y1 + high), at(a0, o, y0 + high));
          quad(stone, at(a0, i, y0), at(a1, i, y1), at(a1, i, y1 + high), at(a0, i, y0 + high));
          quad(cap, at(a0, o + side * 0.08, y0 + high), at(a1, o + side * 0.08, y1 + high), at(a1, i - side * 0.08, y1 + high), at(a0, i - side * 0.08, y0 + high));
        } else { // Holzgeländer
          quad(rail, at(a0, o, y0 + high - 0.1), at(a1, o, y1 + high - 0.1), at(a1, o, y1 + high), at(a0, o, y0 + high));
          quad(rail, at(a0, o, y0), at(a0 + 0.12, o, y0), at(a0 + 0.12, o, y0 + high), at(a0, o, y0 + high));
        }
      }
      for (const end of [-b.half, b.half]) { // Pfeiler an den Enden
        const y = deck.height(b, end), p = [at(end - 0.25, o + 0.14, y), at(end + 0.25, o + 0.14, y), at(end + 0.25, o - 0.14 - side * 0.14, y), at(end - 0.25, o - 0.14 - side * 0.14, y)];
        const top = p.map(([x, h, z]) => [x, h + high + 0.2, z]);
        for (let k = 0; k < 4; k++) quad(b.big ? stone : rail, p[k], p[(k + 1) % 4], top[(k + 1) % 4], top[k]);
        quad(b.big ? cap : rail, ...top);
      }
      for (let a = -b.half; a <= b.half; a += 0.5) { const [x, , z] = at(a, side * b.W, 0); if (!onWay(x, -z)) solid.add(key(x, z)); }
    }
    for (let k = 0; k < parts; k++) { // Fahrbahnplatte
      const a0 = -b.half + 2 * b.half * k / parts, a1 = -b.half + 2 * b.half * (k + 1) / parts;
      quad(cap, at(a0, -b.W, deck.height(b, a0) + 0.08), at(a1, -b.W, deck.height(b, a1) + 0.08), at(a1, b.W, deck.height(b, a1) + 0.08), at(a0, b.W, deck.height(b, a0) + 0.08));
    }
  }
  for (const [list, color] of [[stone, 0xa89a85], [cap, 0xc6bdae], [rail, 0x6b4a2f]]) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, grain(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }), 0.55, 0.5)));
  }
}

export function buildStreets({ THREE, scene, map, ground, built, key, grain }) {
  // Raster aller Fahrbahnen, damit Gehwege und Markierungen nicht quer über Kreuzungen laufen
  const grid = new Map(), cell = (x, n) => Math.floor(x / 12) * 10000 + Math.floor(n / 12);
  map.roads.forEach((r, id) => { if (!CAR.has(r.t) && r.t !== 'service') return;
    for (let i = 1; i < r.p.length; i++) { const [ax, an] = r.p[i - 1], [bx, bn] = r.p[i], s = { ax, an, bx, bn, w: width(r.t) / 2, id }, seen = new Set(), m = Math.ceil(Math.hypot(bx - ax, bn - an) / 6) + 1;
      for (let k = 0; k <= m; k++) for (const dx of [-6, 0, 6]) for (const dn of [-6, 0, 6]) { const c = cell(ax + (bx - ax) * k / m + dx, an + (bn - an) * k / m + dn);
        if (!seen.has(c)) { seen.add(c); (grid.get(c) || grid.set(c, []).get(c)).push(s); } } } });
  const onOther = (x, n, id, extra = 0) => (grid.get(cell(x, n)) || []).some(s => {
    if (s.id === id) return false;
    const vx = s.bx - s.ax, vn = s.bn - s.an, t = Math.max(0, Math.min(1, ((x - s.ax) * vx + (n - s.an) * vn) / (vx * vx + vn * vn || 1)));
    return Math.hypot(x - s.ax - vx * t, n - s.an - vn * t) < s.w + extra;
  });
  const town = (x, n) => { for (let a = -12; a <= 12; a += 4) for (let b = -12; b <= 12; b += 4) if (built.has(key(x + a, -(n + b)))) return true; return false; };

  const layers = new Map(); // Farbe/Höhe -> Dreiecke
  const layer = (color, lift, rank) => { const k = color + '/' + lift; return layers.get(k) || layers.set(k, { color, lift, rank, pos: [] }).get(k); };
  const strip = (l, pts, from, to, skip) => { // Band zwischen den Querversätzen from..to entlang der Punkte
    const cols = Math.max(1, Math.ceil((to - from) / 2.6));
    const v = (p, o) => { const x = p.x + p.ox * o * p.m, n = p.n + p.on * o * p.m; return [x, ground(x, -n) + l.lift, -n]; };
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (skip?.(a, b)) continue;
      for (let c = 0; c < cols; c++) { const o0 = from + (to - from) * c / cols, o1 = from + (to - from) * (c + 1) / cols;
        const p = v(a, o0), q = v(b, o0), r = v(b, o1), s = v(a, o1); l.pos.push(...p, ...q, ...r, ...p, ...r, ...s); }
    }
  };
  const disc = (l, x, n, r) => { for (let k = 0; k < 12; k++) for (const [a, d] of [[0, 0], [k, r], [k + 1, r]]) {
    const px = x + Math.cos(a / 12 * Math.PI * 2) * d, pn = n + Math.sin(a / 12 * Math.PI * 2) * d; l.pos.push(px, ground(px, -pn) + l.lift, -pn); } };
  const resample = (p, step) => {
    const q = [];
    for (let i = 1; i < p.length; i++) { const [ax, an] = p[i - 1], [bx, bn] = p[i], len = Math.hypot(bx - ax, bn - an), m = Math.ceil(len / step);
      for (let k = 0; k < m; k++) q.push({ x: ax + (bx - ax) * k / m, n: an + (bn - an) * k / m }); }
    q.push({ x: p[p.length - 1][0], n: p[p.length - 1][1] });
    let s = 0;
    q.forEach((c, i) => {
      const a = q[i - 1] || c, b = q[i + 1] || c;
      const dir = (u, v) => { const l = Math.hypot(v.x - u.x, v.n - u.n); return l ? [(v.x - u.x) / l, (v.n - u.n) / l] : null; };
      const d0 = dir(a, c) || dir(c, b), d1 = dir(c, b) || d0;
      const tx = d0[0] + d1[0], tn = d0[1] + d1[1], tl = Math.hypot(tx, tn) || 1;
      c.ox = -tn / tl; c.on = tx / tl; c.m = Math.min(1.6, 2 / Math.max(0.5, tl)); // Gehrung: Knicke ohne Lücken
      s += Math.hypot(c.x - a.x, c.n - a.n); c.s = s;
    });
    return q;
  };
  const look = { primary: [0x4c4d50, .21, 7], secondary: [0x4e4f52, .20, 6], secondary_link: [0x4e4f52, .195, 6], tertiary: [0x515255, .19, 5], unclassified: [0x57585a, .185, 4],
    residential: [0x57585a, .18, 4], service: [0x6b6a68, .16, 3], footway: [0xa7a196, .14, 2], steps: [0x8f897f, .15, 2], track: [0x8d7f62, .12, 1], path: [0x93855f, .11, 1] };

  map.roads.forEach((r, id) => {
    const half = width(r.t) / 2, car = CAR.has(r.t), l = layer(...(look[r.t] || look.path));
    const pts = resample(r.p, car || r.t === 'service' ? 2 : 4);
    if (pts.length < 2) return;
    strip(l, pts, -half, half);
    for (const e of [pts[0], pts[pts.length - 1]]) disc(l, e.x, e.n, half); // runde Enden schließen Kreuzungen
    if (!car) return;
    const mid = (a, b) => [(a.x + b.x) / 2, (a.n + b.n) / 2];
    const main = r.t === 'primary' || r.t === 'secondary' || r.t === 'tertiary';
    const urban = pts.map(p => town(p.x, p.n));
    pts.forEach((p, i) => p.urban = urban[i]);
    for (const side of [-1, 1]) { // Gehwege mit Bordstein im Ort
      const blocked = (a, b) => !a.urban || [a, b].some(p => onOther(p.x + p.ox * side * (half + 0.9), p.n + p.on * side * (half + 0.9), id, 0.6));
      strip(layer(0xb4afa6, .24, 8), pts, side * half + (side < 0 ? -1.6 : 0), side * half + (side < 0 ? 0 : 1.6), (a, b) => blocked(a, b) || map.ohneGehweg?.(r.n, side, a.x, a.n));
      strip(layer(0xd8d5cd, .255, 9), pts, side * half - 0.09, side * half + 0.09, blocked);
    }
    const crossing = (a, b) => onOther(...mid(a, b), id, -0.3);
    if (main) { // Leitlinie in der Mitte (3 m Strich, 3 m Lücke) und Randlinien
      const fine = resample(r.p, 1.5);
      strip(layer(0xf2f2ee, .27, 10), fine, -0.08, 0.08, (a, b) => Math.floor((a.s + b.s) / 6) % 2 === 1 || crossing(a, b));
      for (const o of [-half + 0.3, half - 0.4]) strip(layer(0xe8e8e2, .265, 10), fine, o, o + 0.1, crossing);
    }
  });
  for (const { color, rank, pos } of layers.values()) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const m = grain(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -rank * 3 }), rank > 7 ? 0.12 : 0.22, 0.45, ...(color === 0xb4afa6 || rank === 2 ? ['pflaster', 2] : rank === 1 || color === 0x6b6a68 ? ['kies', 1.6] : rank < 8 ? ['asphalt', 3.2] : [null, 2]), THREE);
    scene.add(new THREE.Mesh(g, m));
  }
}
