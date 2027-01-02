// Marienkirche nach Fotos: Turm mit vier Giebeln und grün glasiertem Helm, Westfassade, gotische Fenster, Kirchhofmauer
import { surface } from './teck.js';
export const TOWER = { x: 2188.7, n: 1492.6, half: 3.6, clock: 53.2 };
const own = (x, n) => x > 2157 && x < 2200 && n > 1475 && n < 1503;

export function splitChurch({ walls, roofs }) {
  const split = a => { const rest = [], church = [];
    for (let i = 0; i < a.length; i += 9) {
      const x = (a[i] + a[i + 3] + a[i + 6]) / 3, n = -(a[i + 2] + a[i + 5] + a[i + 8]) / 3;
      if (own(x, n) && Math.abs(x - TOWER.x) < 5 && n > 1489 && Math.max(a[i + 1], a[i + 4], a[i + 7]) > 56) continue; // der Turm wird neu gebaut
      const list = own(x, n) ? church : rest; for (let k = 0; k < 9; k++) list.push(a[i + k]);
    }
    return [new Float32Array(rest), new Float32Array(church)]; };
  const [restW, churchW] = split(walls), [restR, churchR] = split(roofs);
  return { walls: restW, roofs: restR, churchW, churchR };
}

export function buildChurch({ THREE, scene, ground, churchW, churchR, solid, key, glow }) {
  const add = (g, m) => { const o = new THREE.Mesh(g, m); scene.add(o); return o; };
  const geo = list => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.computeVertexNormals(); return g; };
  const flat = (c, o) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...o });
  const stone = surface(THREE, 0xd8ceb4, 'stone'), quoin = surface(THREE, 0xb3a78e, 'stone'), tile = surface(THREE, 0x7a4034, 'tile'), green = surface(THREE, 0x4f8a62, 'tile'),
    trim = flat(0xc9bda2), glass = flat(0x2a3850, { emissive: 0xffb95a, emissiveIntensity: 0 }), dark = flat(0x1d1a16), wood = flat(0x6a3322), gold = flat(0xd9ad3a, { emissive: 0x6a5010 });
  add(geo(churchW), stone); add(geo(churchR), tile);

  const pointed = (w, h) => { const s = new THREE.Shape(), y = h - w * 0.87; s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, y);
    s.absarc(-w / 2, y, w, 0, Math.PI / 3, false); s.absarc(w / 2, y, w, Math.PI * 2 / 3, Math.PI, false); s.lineTo(-w / 2, 0); return new THREE.ShapeGeometry(s, 10); };
  const put = (g, m, x, y, z, nx, nz, off) => { const o = add(g, m); o.position.set(x + nx * off, y, z + nz * off); o.rotation.y = Math.atan2(nx, nz); return o; };
  const plane = (w, h) => new THREE.PlaneGeometry(w, h);
  const gothic = (x, y, z, nx, nz, w, h) => { // Maßwerkfenster: Steingewände, Glas, Mittelpfosten
    put(pointed(w + 0.45, h + 0.4), trim, x, y - 0.2, z, nx, nz, 0.08); put(pointed(w, h), glass, x, y, z, nx, nz, 0.12);
    put(plane(0.1, h - w * 0.5), trim, x, y + (h - w * 0.5) / 2, z, nx, nz, 0.15); put(plane(w, 0.1), trim, x, y + h - w, z, nx, nz, 0.15);
    put(new THREE.RingGeometry(w * 0.15, w * 0.22, 14), trim, x, y + h - w * 0.62, z, nx, nz, 0.15);
  };

  // Fenster auf alle Außenwände von Schiff und Chor
  const roofed = (x, z) => { for (let i = 0; i < churchR.length; i += 9) { const a = churchR, s = (j, k) => (a[k] - a[j]) * (z - a[j + 2]) - (a[k + 2] - a[j + 2]) * (x - a[j]);
    const d1 = s(i, i + 3), d2 = s(i + 3, i + 6), d3 = s(i + 6, i); if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) && (d1 || d2 || d3)) return true; } return false; };
  const faces = new Map();
  for (let i = 0; i < churchW.length; i += 9) {
    const a = churchW.subarray(i, i + 9), ux = a[3] - a[0], uy = a[4] - a[1], uz = a[5] - a[2], vx = a[6] - a[0], vy = a[7] - a[1], vz = a[8] - a[2];
    let nx = uy * vz - uz * vy, nz = ux * vy - uy * vx; const l = Math.hypot(nx, nz); if (l < 1e-3) continue; nx /= l; nz /= l; if (nx < 0) { nx = -nx; nz = -nz; }
    const k = `${Math.round(Math.atan2(nz, nx) * 10)},${Math.round((a[0] * nx + a[2] * nz) / 0.8)}`;
    const f = faces.get(k) || faces.set(k, { nx, nz, d: a[0] * nx + a[2] * nz, min: 1e9, max: -1e9, lo: 1e9, ys: [] }).get(k);
    for (let j = 0; j < 9; j += 3) { const u = -f.nz * a[j] + f.nx * a[j + 2]; f.min = Math.min(f.min, u); f.max = Math.max(f.max, u); f.lo = Math.min(f.lo, a[j + 1]); f.ys.push(a[j + 1]); }
  }
  const west = { x: 2161.9, z: -1490.6, nx: -0.993, nz: -0.124, W: 18 }; // Westfront, Lage aus den LoD2-Wänden
  for (const f of faces.values()) {
    const W = f.max - f.min; if (W < 2.4) continue;
    const at = u => [f.nx * f.d - f.nz * u, f.nz * f.d + f.nx * u];
    const [mx, mz] = at((f.min + f.max) / 2), out = roofed(mx + f.nx * 1.2, mz + f.nz * 1.2) ? -1 : 1, nx = f.nx * out, nz = f.nz * out;
    if (!roofed(mx - nx * 1.2, mz - nz * 1.2) || roofed(mx + nx * 1.2, mz + nz * 1.2)) continue;
    if (mx < 2168 && nx < -0.8) continue; // Westfront gesondert
    const high = f.ys.filter(y => y > f.lo + 3), eave = high.length ? Math.min(...high) : f.lo, h = Math.min(8, eave - f.lo - 3.6);
    if (h < 2.5) continue;
    const cols = Math.max(1, Math.floor(W / 4.6));
    for (let c = 0; c < cols; c++) { const [x, z] = at(f.min + (c + 0.5) * W / cols); if (Math.abs(x - TOWER.x) < 4.5 && -z > 1489) continue; gothic(x, f.lo + 2.6, z, nx, nz, Math.min(1.5, W / cols - 1), h); }
  }
  { // Westportal mit Spitzbogen, Rundfenster, Strebepfeiler
    const { x, z, nx, nz, W } = west, y = ground(x + nx * 1.5, z + nz * 1.5), tx = nz, tz = -nx;
    put(pointed(3.6, 5.6), trim, x, y, z, nx, nz, 0.12); put(pointed(2.9, 5), quoin, x, y, z, nx, nz, 0.16); put(pointed(2.2, 4.3), wood, x, y, z, nx, nz, 0.2);
    put(plane(0.07, 3.2), dark, x, y + 1.6, z, nx, nz, 0.23);
    put(new THREE.CircleGeometry(1.15, 28), trim, x, y + 9, z, nx, nz, 0.12); put(new THREE.CircleGeometry(0.9, 28), glass, x, y + 9, z, nx, nz, 0.15);
    for (let k = 0; k < 4; k++) put(plane(1.8, 0.09), trim, x, y + 9, z, nx, nz, 0.18).rotation.z = k * Math.PI / 4;
    for (const side of [-1, 1]) { const px = x + tx * side * W * 0.27, pz = z + tz * side * W * 0.27;
      for (const [h0, h1, d] of [[0, 5, 1.3], [5, 9.5, 0.9], [9.5, 12.5, 0.55]]) { put(new THREE.BoxGeometry(1, h1 - h0, d), quoin, px, y + (h0 + h1) / 2, pz, nx, nz, d / 2); put(new THREE.BoxGeometry(1.15, 0.22, d + 0.2), trim, px, y + h1, pz, nx, nz, d / 2); } }
  }

  { // Turm
    const { x, n, half: r, clock } = TOWER, z = -n, base = ground(x, z) - 0.5, top = 57.5, peak = 62.5;
    add(new THREE.BoxGeometry(2 * r, top - base, 2 * r), stone).position.set(x, (base + top) / 2, z);
    for (const y of [base + 9, clock - 3.4, top]) add(new THREE.BoxGeometry(2 * r + 0.4, 0.3, 2 * r + 0.4), trim).position.set(x, y, z);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) add(new THREE.BoxGeometry(0.55, top - base, 0.55), quoin).position.set(x + dx * (r - 0.2), (base + top) / 2, z + dz * (r - 0.2));
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const fx = x + nx * r, fz = z + nz * r, tx = nz, tz = -nx;
      for (const o of [-0.75, 0, 0.75]) put(pointed(0.45, 1.7), dark, fx + tx * o, clock - 5.6, fz + tz * o, nx, nz, 0.06); // Drillingsfenster
      put(plane(1.5, 3), dark, fx - tx * 1.3, clock - 0.6, fz - tz * 1.3, nx, nz, 0.06); // Schallläden
      for (let k = 0; k < 8; k++) put(plane(1.4, 0.1), wood, fx - tx * 1.3, clock - 1.9 + k * 0.37, fz - tz * 1.3, nx, nz, 0.09);
      const gable = new THREE.Shape(); gable.moveTo(-r, 0); gable.lineTo(r, 0); gable.lineTo(0, peak - top);
      put(new THREE.ShapeGeometry(gable), stone, fx, top, fz, nx, nz, 0.02);
      put(pointed(0.7, 1.6), dark, fx, top + 0.5, fz, nx, nz, 0.06);
      for (const s of [-1, 1]) { const len = Math.hypot(r, peak - top), e = put(plane(len, 0.22), trim, fx + tx * s * r / 2, (top + peak) / 2, fz + tz * s * r / 2, nx, nz, 0.08); e.rotateZ(-s * Math.atan2(peak - top, r)); }
    }
    // achtseitiger Helm, setzt zwischen den Giebeln an
    const spire = add(new THREE.ConeGeometry(r * 1.04, 73.5 - top - 0.6, 8), green); spire.position.set(x, (73.5 + top + 0.6) / 2, z); spire.rotation.y = Math.PI / 8;
    for (const [dx, dz] of [[1, 0], [0, 1]]) { // kleine Satteldächer hinter den Giebeln
      const list = [], P = (a, b, y) => [x + dx * a - dz * b, y, z + dz * a + dx * b];
      for (const s of [-1, 1]) list.push(...P(-r, s * r, top), ...P(r, s * r, top), ...P(r, 0, peak), ...P(-r, s * r, top), ...P(r, 0, peak), ...P(-r, 0, peak));
      add(geo(list), green);
    }
    add(new THREE.CylinderGeometry(0.06, 0.08, 1.8, 6), dark).position.set(x, 74.3, z);
    add(new THREE.SphereGeometry(0.28, 12, 8), gold).position.set(x, 73.9, z);
    const cock = new THREE.Shape(); [[-0.6, 0], [0.1, 0], [0.45, 0.35], [0.7, 0.3], [0.5, 0.65], [0.2, 0.3], [-0.2, 0.3], [-0.75, 0.75], [-0.5, 0.25]].forEach(([a, b], i) => cock[i ? 'lineTo' : 'moveTo'](a, b));
    add(new THREE.ShapeGeometry(cock), gold).position.set(x, 75.1, z);
  }

  { // Kirchhofmauer mit roter Ziegelabdeckung (Durchgang beim Weg)
    for (const [[ax, an], [bx, bn]] of [[[2157, 1476], [2179.5, 1473]], [[2183.5, 1472.8], [2197, 1475]]]) {
      const len = Math.hypot(bx - ax, bn - an), parts = Math.ceil(len / 2), nx = (bn - an) / len, nz = (bx - ax) / len;
      for (let i = 0; i < parts; i++) { const t = (i + 0.5) / parts, x = ax + (bx - ax) * t, z = -(an + (bn - an) * t), y = ground(x, z);
        put(new THREE.BoxGeometry(len / parts + 0.05, 1.5, 0.5), stone, x, y + 0.65, z, nx, nz, 0);
        put(new THREE.CylinderGeometry(0.42, 0.42, len / parts + 0.05, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), tile, x, y + 1.55, z, nx, nz, 0); }
      for (let d = 0; d <= len; d += 0.5) solid.add(key(ax + (bx - ax) * d / len, -(an + (bn - an) * d / len)));
    }
    const bark = flat(0xe9e6de), leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), flat(0x9dbb45, { flatShading: true }), 2 * 220), m = new THREE.Matrix4(); // Birken
    let k = 0;
    for (const [x, n, h] of [[2151, 1501, 13], [2152, 1480, 11]]) { const z = -n, y = ground(x, z);
      add(new THREE.CylinderGeometry(0.08, 0.24, h, 8), bark).position.set(x, y + h / 2, z);
      for (let i = 0; i < 220; i++) { const a = i * 2.4, q = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1, t = i / 220, rr = (0.3 + q) * 2.4 * Math.sin(Math.PI * (0.12 + t * 0.85)), s = 0.11 + q * 0.14;
        leaves.setMatrixAt(k++, m.makeScale(s, s * 1.5, s).setPosition(x + Math.cos(a) * rr, y + h * (0.4 + 0.65 * t), z + Math.sin(a) * rr)); }
      solid.add(key(x, z));
    }
    scene.add(leaves);
  }
  return { update() { glass.emissiveIntensity = glow.value * 0.6; } };
}
