// Burg Teck nach Fotos: Bergfried, Arkadenflügel, Rundtürmchen, Torbau, Felsen. Grundrisse aus dem amtlichen 3D-Modell.
const inCastle = (x, n) => x > 3635 && x < 3728 && n > 1768 && n < 1880;
const TOWER = [3683.5, 1868.7], TURRET = [3671.6, 1852.3];
const GATE_WALL = [[3697.5, 1866], [3721, 1855.5]];

export function splitTeck({ walls, roofs }) {
  const split = a => { const rest = [], own = [];
    for (let i = 0; i < a.length; i += 9) {
      const x = (a[i] + a[i + 3] + a[i + 6]) / 3, n = -(a[i + 2] + a[i + 5] + a[i + 8]) / 3;
      if (Math.hypot(x - TOWER[0], n - TOWER[1]) < 3.6) continue; // der Bergfried wird neu gebaut
      const list = inCastle(x, n) ? own : rest; for (let k = 0; k < 9; k++) list.push(a[i + k]);
    }
    return [new Float32Array(rest), new Float32Array(own)]; };
  const [restW, castleW] = split(walls), [restR, castleR] = split(roofs);
  return { walls: restW, roofs: restR, castleW, castleR };
}

function surface(THREE, color, grain, kind) { // Bruchstein bzw. Ziegel, ohne Bilddateien
  const m = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vT;\nfloat th(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }\n' + sh.fragmentShader.replace('#include <color_fragment>', kind === 'stone' ? `#include <color_fragment>
  vec2 q = vec2((vT.x + vT.z) / 0.62, vT.y / 0.34); q.x += 0.5 * mod(floor(q.y), 2.0) + 0.25 * th(vec2(floor(q.y), 3.0));
  vec2 c = floor(q), f = fract(q); float near = 1.0 - smoothstep(0.05, 0.3, fwidth(vT.y));
  diffuseColor.rgb *= 1.0 + near * (0.34 * (th(c) - 0.5) - 0.22 * max(step(f.x, 0.08), step(f.y, 0.13)));
  diffuseColor.rgb *= 0.92 + 0.16 * th(floor(vec2((vT.x + vT.z) / 3.1, vT.y / 2.3)));` : `#include <color_fragment>
  vec2 c = floor(vec2((vT.x + vT.z) / 0.3, vT.y / 0.24)); float near = 1.0 - smoothstep(0.03, 0.2, fwidth(vT.y));
  diffuseColor.rgb *= 1.0 + near * (0.4 * (th(c) - 0.5) - 0.25 * step(fract(vT.y / 0.24), 0.18));`);
  };
  m.customProgramCacheKey = () => 'teck-' + kind;
  return m;
}

export function buildTeck({ THREE, scene, map, ground, castleW, castleR, solid, key, glow }) {
  const add = (g, m) => { const o = new THREE.Mesh(g, m); scene.add(o); return o; };
  const geo = list => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.computeVertexNormals(); return g; };
  const stone = surface(THREE, 0xd6ccb2, 0, 'stone'), plaster = new THREE.MeshLambertMaterial({ color: 0xf0ede2, side: THREE.DoubleSide }),
    tile = surface(THREE, 0x71382f, 0, 'tile'), frame = new THREE.MeshLambertMaterial({ color: 0xeeeae0, side: THREE.DoubleSide }),
    glass = new THREE.MeshLambertMaterial({ color: 0x25303c, emissive: 0xffb95a, emissiveIntensity: 0, side: THREE.DoubleSide }),
    dark = new THREE.MeshBasicMaterial({ color: 0x14110e, side: THREE.DoubleSide }), wood = new THREE.MeshLambertMaterial({ color: 0x55402e, side: THREE.DoubleSide }),
    iron = new THREE.MeshLambertMaterial({ color: 0x23262a }), gold = new THREE.MeshLambertMaterial({ color: 0xd9ad3a, emissive: 0x6a5010 });
  add(geo(castleW), stone); add(geo(castleR), tile);

  // Fensterform: Rechteck oder Rundbogen, Rahmen + Glas, an Punkt p mit Außenrichtung (nx, nz)
  const shape = (w, h, arch) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0);
    if (arch) { s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); } else { s.lineTo(w / 2, h); s.lineTo(-w / 2, h); }
    s.lineTo(-w / 2, 0); return s; };
  const cache = {}, shapeGeo = (w, h, arch) => cache[w + '/' + h + arch] ||= new THREE.ShapeGeometry(shape(w, h, arch), 10);
  const put = (g, m, x, y, z, nx, nz, off) => { const o = add(g, m); o.position.set(x + nx * off, y, z + nz * off); o.rotation.y = Math.atan2(nx, nz); return o; };
  const win = (x, y, z, nx, nz, w = 0.95, h = 1.35, arch = false) => {
    put(shapeGeo(w + 0.24, h + 0.22, arch), frame, x, y - 0.1, z, nx, nz, 0.07);
    put(shapeGeo(w, h, arch), glass, x, y, z, nx, nz, 0.1);
    put(cache.bar ||= new THREE.PlaneGeometry(1, 1), frame, x, y + h / 2, z, nx, nz, 0.12).scale.set(0.07, h, 1);
    put(cache.bar, frame, x, y + h * 0.62, z, nx, nz, 0.12).scale.set(w, 0.07, 1);
  };

  // Welche Wandflächen gehören zu Häusern? Innen liegt ein Dach, außen nicht.
  const roofed = (x, z) => { for (let i = 0; i < castleR.length; i += 9) {
    const a = castleR, s = (j, k) => (a[k] - a[j]) * (z - a[j + 2]) - (a[k + 2] - a[j + 2]) * (x - a[j]);
    const d1 = s(i, i + 3), d2 = s(i + 3, i + 6), d3 = s(i + 6, i);
    if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) && (d1 || d2 || d3)) return true; } return false; };
  const faces = new Map();
  for (let i = 0; i < castleW.length; i += 9) {
    const a = castleW.subarray(i, i + 9), ux = a[3] - a[0], uy = a[4] - a[1], uz = a[5] - a[2], vx = a[6] - a[0], vy = a[7] - a[1], vz = a[8] - a[2];
    let nx = uy * vz - uz * vy, nz = ux * vy - uy * vx; const l = Math.hypot(nx, nz); if (l < 1e-3) continue; nx /= l; nz /= l;
    if (nx < 0) { nx = -nx; nz = -nz; }
    const k = `${Math.round(Math.atan2(nz, nx) * 12)},${Math.round((a[0] * nx + a[2] * nz) / 1.2)}`;
    const f = faces.get(k) || faces.set(k, { nx, nz, d: a[0] * nx + a[2] * nz, min: 1e9, max: -1e9, lo: 1e9, hi: -1e9 }).get(k);
    for (let j = 0; j < 9; j += 3) { const u = -f.nz * a[j] + f.nx * a[j + 2]; f.min = Math.min(f.min, u); f.max = Math.max(f.max, u); f.lo = Math.min(f.lo, a[j + 1]); f.hi = Math.max(f.hi, a[j + 1]); }
  }
  const seg = (x, n, [[ax, an], [bx, bn]]) => { const vx = bx - ax, vn = bn - an, t = Math.max(0, Math.min(1, ((x - ax) * vx + (n - an) * vn) / (vx * vx + vn * vn))); return Math.hypot(x - ax - vx * t, n - an - vn * t); };
  for (const f of faces.values()) {
    const W = f.max - f.min; if (W < 4 || f.hi - f.lo < 4) continue;
    const at = u => [f.nx * f.d - f.nz * u, f.nz * f.d + f.nx * u]; // Punkt auf der Wandebene
    const [mx, mz] = at((f.min + f.max) / 2);
    const out = roofed(mx + f.nx * 1.5, mz + f.nz * 1.5) ? -1 : 1;
    if (!roofed(mx - f.nx * out * 1.5, mz - f.nz * out * 1.5) || roofed(mx + f.nx * out * 1.5, mz + f.nz * out * 1.5)) continue;
    const cols = Math.floor(W / 3.6);
    for (let c = 0; c < cols; c++) {
      const [x, z] = at(f.min + (c + 0.5) * W / cols);
      if (seg(x, -z, [TOWER, TURRET]) < 4 || (seg(x, -z, GATE_WALL) < 3)) continue; // dort eigene Gestaltung
      let r = 0; for (let y = f.hi - 2.3; y > Math.max(f.lo, ground(x + f.nx * out * 2, z + f.nz * out * 2)) + 0.8 && r < 3; y -= 3, r++) win(x, y, z, f.nx * out, f.nz * out, 0.9, 1.3, r === 1);
    }
  }
  const topNear = (x, n, fallback) => { let h = -1e9; for (let i = 0; i < castleW.length; i += 3) if (Math.hypot(castleW[i] - x, -castleW[i + 2] - n) < 2.5) h = Math.max(h, castleW[i + 1]); return h > -1e9 ? h : fallback; };

  const cyl = (x, y0, y1, n, r0, r1, m, sides = 24) => { const o = add(new THREE.CylinderGeometry(r1, r0, y1 - y0, sides), m); o.position.set(x, (y0 + y1) / 2, -n); return o; };
  const ring = (x, y, n, r, count, fn) => { for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2 + 0.2, nx = Math.cos(a), nz = Math.sin(a); fn(x + nx * r, y, -n + nz * r, nx, nz, i); } };
  const finial = (x, y, n) => { cyl(x, y, y + 1.9, n, 0.09, 0.06, iron, 8); add(new THREE.SphereGeometry(0.42, 14, 10), gold).position.set(x, y + 2.1, -n); };

  // Wie weit steht die echte Wand vor der gedachten Linie? (Fassaden genau davor setzen)
  const front = (ax, an, ux, un, nx, nz, from, to) => { let best = 0;
    for (let i = 0; i < castleW.length; i += 9) for (let s = 0; s <= 6; s++) for (let t = 0; t <= 6 - s; t++) {
      const p = [0, 2].map(c => castleW[i + c] + (castleW[i + 3 + c] - castleW[i + c]) * s / 6 + (castleW[i + 6 + c] - castleW[i + c]) * t / 6);
      const ex = p[0] - ax, ez = p[1] + an, d = ex * ux - ez * un, o = ex * nx + ez * nz;
      if (d > from && d < to && o > best && o < 6) best = o;
    }
    return best; };
  { // Bergfried: heller runder Turm, offene Türmerstube, spitzes Dach, goldene Kugel
    const [x, n] = TOWER, base = 403, top = 433.5, r = 2.75;
    cyl(x, base, top, n, r + 0.15, r, plaster);
    for (let k = 0; k < 4; k++) win(x - 0.72 * (r + 0.02), 409 + k * 4.6, -n - 0.69 * (r + 0.02), -0.72, -0.69, 0.45, 0.75);
    cyl(x, top, top + 0.35, n, r + 0.3, r + 0.3, stone);
    cyl(x, top + 0.35, top + 3.1, n, r - 1.1, r - 1.1, plaster, 12);
    ring(x, top + 1.72, n, r - 0.05, 8, (px, y, pz) => add(new THREE.BoxGeometry(0.28, 2.75, 0.28), plaster).position.set(px, y, pz));
    ring(x, top + 1.35, n, r, 16, (px, y, pz, nx, nz) => put(new THREE.BoxGeometry(1.08, 0.12, 0.1), wood, px, y, pz, nx, nz, 0));
    cyl(x, top + 3.1, top + 3.4, n, r + 0.45, r + 0.45, wood, 8);
    cyl(x, top + 3.4, top + 10.8, n, r + 0.5, 0.06, tile, 8);
    finial(x, top + 10.6, n);
    for (let a = 0; a < 40; a++) solid.add(key(x + Math.cos(a / 40 * 6.283) * r, -n + Math.sin(a / 40 * 6.283) * r));
  }
  const wingTop = topNear((TOWER[0] + TURRET[0]) / 2, (TOWER[1] + TURRET[1]) / 2, topNear(...TURRET, 419));
  { // Rundtürmchen am Südende
    const [x, n] = TURRET, base = wingTop - 12, top = wingTop + 0.4, r = 3.1;
    cyl(x, base, top, n, r, r, stone, 10);
    for (const y of [base + 4.6, top - 2.2]) ring(x, y, n, r * 0.96, 10, (px, yy, pz, nx, nz) => { if (nx < 0.35) win(px, yy, pz, nx, nz, 0.75, 1.05); });
    cyl(x, top, top + 0.25, n, r + 0.35, r + 0.35, wood, 10);
    cyl(x, top + 0.25, top + 5.6, n, r + 0.45, 0.06, tile, 10);
    finial(x, top + 5.2, n);
  }
  { // Arkadenflügel: weiße Front mit Rundbogenfenstern zum Tal
    const [ax, an] = TOWER, [bx, bn] = TURRET, len = Math.hypot(bx - ax, bn - an), ux = (bx - ax) / len, un = (bn - an) / len;
    const nx = un, nz = ux; // zeigt nach Nordwesten, vom Hof weg
    const from = 3, to = len - 3, y0 = wingTop - 5.2, off = front(ax, an, ux, un, nx, nz, from + 1, to - 1) - 0.35;
    const cx = ax + ux * (from + to) / 2 + nx * off, cn = an + un * (from + to) / 2 - nz * off;
    put(new THREE.PlaneGeometry(to - from + 1, 5.2), plaster, cx, y0 + 2.6, -cn, nx, nz, 0.55);
    put(new THREE.PlaneGeometry(to - from + 1, 6), stone, cx, y0 - 3, -cn, nx, nz, 0.55);
    const count = 7, step = (to - from) / count;
    for (let i = 0; i < count; i++) { const d = from + (i + 0.5) * step, x = ax + ux * d + nx * off, z = -(an + un * d) + nz * off;
      put(shapeGeo(step * 0.82, 3.1, true), stone, x, y0 + 1, z, nx, nz, 0.58);
      win(x + nx * 0.55, y0 + 1.15, z + nz * 0.55, nx, nz, +(step * 0.6).toFixed(2), 2.6, true); }
  }
  { // Torbau: Durchfahrt mit Rundbogen, Gittertor, Wappen, Fensterreihen, Erker
    const [[ax, an], [bx, bn]] = GATE_WALL, len = Math.hypot(bx - ax, bn - an), ux = (bx - ax) / len, un = (bn - an) / len;
    let nx = -un, nz = -ux; if (nz > 0) { nx = -nx; nz = -nz; } // nach Nordosten
    const off = front(ax, an, ux, un, nx, nz, 2, len - 2) + 0.05;
    const at = d => [ax + ux * d + nx * off, -(an + un * d) + nz * off];
    let gate = len * 0.4; // dort, wo der Weg durch die Mauer führt
    for (const r of map.roads) for (let i = 1; i < r.p.length; i++) {
      const [cx, cy] = r.p[i - 1], [dx, dy] = r.p[i], sx = dx - cx, sy = dy - cy, den = (bx - ax) * sy - (bn - an) * sx; if (!den) continue;
      const t = ((cx - ax) * sy - (cy - an) * sx) / den, u = ((cx - ax) * (bn - an) - (cy - an) * (bx - ax)) / den;
      if (t > 0.1 && t < 0.9 && u >= 0 && u <= 1) gate = t * len;
    }
    const [gx, gz] = at(gate), floor = ground(gx + nx * 1.5, gz + nz * 1.5), top = topNear(gx, -gz, floor + 10);
    put(shapeGeo(4.4, 4.6, true), frame, gx, floor, gz, nx, nz, 0.3);
    put(shapeGeo(3.6, 4.2, true), dark, gx, floor, gz, nx, nz, 0.36);
    const leaf = new THREE.Group(); scene.add(leaf); // offener Torflügel
    for (let k = 0; k <= 6; k++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.07, 3.6, 0.07), iron); v.position.set(k * 0.28, 1.8, 0); leaf.add(v); }
    for (let k = 0; k <= 6; k++) { const h = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.07, 0.07), iron); h.position.set(0.84, k * 0.6, 0); leaf.add(h); }
    leaf.position.set(gx + ux * 2 + nx * 0.5, floor, gz - un * 2 + nz * 0.5); leaf.rotation.y = Math.atan2(nx, nz) - 1.1 + Math.PI / 2;
    put(new THREE.PlaneGeometry(1.5, 1.9), frame, gx, top - 2.2, gz, nx, nz, 0.3);
    [[-0.34, 0.4, 0xc9a227], [0.34, 0.4, 0x9c2b22], [-0.34, -0.4, 0x2b4a8c], [0.34, -0.4, 0xc9a227]].forEach(([dx, dy, c]) =>
      put(new THREE.PlaneGeometry(0.55, 0.65), new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }), gx + ux * dx, top - 2.2 + dy, gz - un * dx, nx, nz, 0.33));
    for (let d = 1.8; d < len - 1; d += 3.1) { if (Math.abs(d - gate) < 3) continue; const [x, z] = at(d);
      win(x + nx * 0.2, top - 2.4, z + nz * 0.2, nx, nz, 0.8, 1.1); win(x + nx * 0.2, top - 5.4, z + nz * 0.2, nx, nz, 0.95, 1.5, true); }
    const [ex, ez] = at(len - 0.3); // Erker an der Ecke
    cyl(ex, top - 4.4, top - 2.9, -ez, 0.5, 1.6, stone, 8); cyl(ex, top - 2.9, top - 0.6, -ez, 1.6, 1.6, plaster, 8); cyl(ex, top - 0.6, top + 1.3, -ez, 2, 0.08, tile, 8);
    ring(ex, top - 2.4, -ez, 1.52, 8, (px, y, pz, wx, wz) => { if (wx * nx + wz * nz > -0.2) win(px, y, pz, wx, wz, 0.65, 1.2); });
    // Durchgang frei machen
    for (let d = -14; d <= 5; d += 0.5) for (let s = -1.5; s <= 1.5; s += 0.5) solid.delete(key(gx + nx * d + ux * s, gz + nz * d - un * s));
  }
  { // Fels unter der Talseite
    const path = [[3699, 1867], [3688, 1872], TOWER, TURRET, [3660, 1840]], list = [], rnd = i => Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1;
    const pts = [];
    for (let i = 1; i < path.length; i++) { const [ax, an] = path[i - 1], [bx, bn] = path[i], m = Math.ceil(Math.hypot(bx - ax, bn - an) / 2.5); for (let k = 0; k < m; k++) pts.push([ax + (bx - ax) * k / m, an + (bn - an) * k / m]); }
    pts.push(path[path.length - 1]);
    const rows = 7, grid = pts.map(([x, n], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = -(b[1] - a[1]) / l, on = (b[0] - a[0]) / l;
      const s = ox * -1 + on * 0.3 > 0 ? 1 : -1, y1 = ground(x, -n) + 1.5, y0 = ground(x + ox * s * 13, -(n + on * s * 13)) - 2;
      return Array.from({ length: rows + 1 }, (_, r) => { const t = r / rows, o = 1.2 + t * t * 9 + (rnd(i * 13 + r) - 0.5) * 3.2, y = y1 + (y0 - y1) * t + (r && r < rows ? (rnd(i * 7 + r * 31) - 0.5) * 2 : 0);
        return [x + ox * s * o, y, -(n + on * s * o)]; });
    });
    for (let i = 1; i < grid.length; i++) for (let r = 0; r < rows; r++) list.push(...grid[i - 1][r], ...grid[i][r], ...grid[i][r + 1], ...grid[i - 1][r], ...grid[i][r + 1], ...grid[i - 1][r + 1]);
    add(geo(list), surface(THREE, 0x9a968a, 0, 'stone'));
    const bush = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x3f6b30 }), 160), o = new THREE.Object3D(); // Bewuchs
    for (let i = 0; i < 160; i++) { const c = grid[Math.floor(rnd(i + 1) * grid.length)], r = 1 + Math.floor(Math.pow(rnd(i + 5), 0.6) * rows), p = c[Math.min(rows, r)];
      o.position.set(p[0] + rnd(i + 9) - 0.5, p[1], p[2] + rnd(i + 11) - 0.5); o.scale.set(0.5 + rnd(i) * 1.3, 0.5 + rnd(i + 2), 0.5 + rnd(i + 3) * 1.3); o.rotation.y = i; o.updateMatrix(); bush.setMatrixAt(i, o.matrix); }
    scene.add(bush);
  }
  return { update() { glass.emissiveIntensity = glow.value * 0.5; } };
}
