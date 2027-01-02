// Dachüberstand, Ortgang, Rinne und Kamin für jeden First, den das Gebäudemodell als glatte Kante enthält
export function buildDaecher({ THREE, scene, roofs, colors, material, styles, skip, mobile }) {
  const V = i => [roofs[i], roofs[i + 1], roofs[i + 2]], id = p => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)},${Math.round(p[2] * 10)}`, rnd = n => Math.abs(Math.sin(n * 91.7 + 3.1) * 43758.5453) % 1;
  const T = [], edges = new Map(), cell = new Map();
  for (let i = 0; i < roofs.length; i += 9) {
    const p = [V(i), V(i + 3), V(i + 6)], u = [0, 1, 2].map(k => p[1][k] - p[0][k]), v = [0, 1, 2].map(k => p[2][k] - p[0][k]);
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-6) continue; if (n[1] < 0) n = n.map(a => -a); n = n.map(a => a / l);
    const t = { p, n, i, d: n[0] * p[0][0] + n[1] * p[0][1] + n[2] * p[0][2] }; T.push(t);
    for (let k = 0; k < 3; k++) { const a = id(p[k]), b = id(p[(k + 1) % 3]), key = a < b ? a + '|' + b : b + '|' + a; (edges.get(key) || edges.set(key, []).get(key)).push([t, p[k], p[(k + 1) % 3]]); }
    const xs = p.map(q => q[0]), zs = p.map(q => q[2]); for (let a = Math.floor(Math.min(...xs) / 8); a <= Math.floor(Math.max(...xs) / 8); a++) for (let b = Math.floor(Math.min(...zs) / 8); b <= Math.floor(Math.max(...zs) / 8); b++) { const c = a + ',' + b; (cell.get(c) || cell.set(c, []).get(c)).push(t); }
  }
  const heightAt = (x, z) => { let y = -1e9; for (const t of cell.get(Math.floor(x / 8) + ',' + Math.floor(z / 8)) || []) { const [a, b, c] = t.p, d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-6) continue;
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u > -.01 && v > -.01 && u + v < 1.01) y = Math.max(y, u * a[1] + v * b[1] + (1 - u - v) * c[1]); } return y; };
  const ridges = []; for (const e of edges.values()) { if (e.length !== 2) continue; const [[s, A, B], [t]] = e, L = Math.hypot(A[0] - B[0], A[2] - B[2]); if (L < 3.5 || Math.abs(A[1] - B[1]) > .2 || s.n[1] > .97 || t.n[1] > .97 || s.n[1] < .35 || t.n[1] < .35) continue;
    const r = [(B[0] - A[0]) / L, (B[2] - A[2]) / L], side = q => q.n[0] * -r[1] + q.n[2] * r[0]; if (side(s) * side(t) >= 0) continue; // beide Seiten fallen vom First weg
    const c = q => q.p.reduce((a, k) => a + k[1], 0) / 3; if (c(s) > A[1] || c(t) > A[1] || skip((A[0] + B[0]) / 2, -(A[2] + B[2]) / 2)) continue; ridges.push({ A, B, L, r, y: Math.max(A[1], B[1]), s: [s, t], side }); }
  const ends = new Map(); for (const g of ridges) for (const p of [g.A, g.B]) ends.set(id(p), (ends.get(id(p)) || 0) + 1);
  const chunks = new Map(), C = new THREE.Color(); let made = 0, kamine = 0;
  for (const g of ridges) {
    const mx = (g.A[0] + g.B[0]) / 2, mz = (g.A[2] + g.B[2]) / 2, k = `${Math.floor(mx / 400)},${Math.floor(mz / 400)}`, bag = chunks.get(k) || chunks.set(k, { tile: [[], []], paint: [[], []] }).get(k);
    const quad = (w, a, b, c, d, col) => { for (const p of [a, b, c, a, c, d]) { bag[w][0].push(...p); bag[w][1].push(col.r, col.g, col.b); } };
    let good = 0;
    for (const t of g.s) { const sg = Math.sign(g.side(t)), o = [-g.r[1] * sg, g.r[0] * sg], slope = Math.hypot(t.n[0], t.n[2]) / t.n[1]; let reach = 0;
      for (const q of cell.get(Math.floor(mx / 8) + ',' + Math.floor(mz / 8)) || []) if (q === t || (q.n[0] * t.n[0] + q.n[1] * t.n[1] + q.n[2] * t.n[2] > .999 && Math.abs(q.d - t.d) < .25)) for (const p of q.p) reach = Math.max(reach, (p[0] - mx) * o[0] + (p[2] - mz) * o[1]);
      if (reach < 1.8 || reach > 14) continue; let ok = 0, n = 0; for (const a of [.06, .28, .5, .72, .94]) for (const b of [.15, .55, .93]) { n++; const x = g.A[0] + (g.B[0] - g.A[0]) * a + o[0] * reach * b, z = g.A[2] + (g.B[2] - g.A[2]) * a + o[1] * reach * b, y = heightAt(x, z); if (y > g.y - slope * reach * b - .3) ok++; } if (ok < n) continue; good++;
      const over = [g.A, g.B].map(p => ends.get(id(p)) > 1 ? 0 : .35), A = [g.A[0] - g.r[0] * over[0], g.A[2] - g.r[1] * over[0]], B = [g.B[0] + g.r[0] * over[1], g.B[2] + g.r[1] * over[1]], e = reach + .42;
      const at = (p, d, lift) => [p[0] + o[0] * d, g.y - slope * d + lift, p[1] + o[1] * d]; const a0 = at(A, 0, .05), b0 = at(B, 0, .05), b1 = at(B, e, .05), a1 = at(A, e, .05), dn = p => [p[0], p[1] - .17, p[2]];
      C.fromArray(colors, t.i); if (sg > 0) quad('tile', a0, b0, b1, a1, C); else quad('tile', b0, a0, a1, b1, C); C.set(0x6a5543); quad('paint', dn(a0), dn(b0), dn(b1), dn(a1), C); quad('paint', a0, a1, dn(a1), dn(a0), C); quad('paint', b0, b1, dn(b1), dn(b0), C); C.set(0x8d8378); quad('paint', a1, b1, dn(b1), dn(a1), C);
    }
    if (!good) continue; made++; const q = rnd(Math.round(mx) * 3.1 + Math.round(mz));
    const art = styles.find(s => s.kind && s.kind !== 'haus' && s.box && mx > s.box.x0 && mx < s.box.x1 && mz > s.box.z0 && mz < s.box.z1);
    if (!art && g.L > 5.5 && good === 2 && q < .8) { kamine++; const f = (q * 7 % 1) * .5 + .25, x = g.A[0] + (g.B[0] - g.A[0]) * f - g.r[1] * .3, z = g.A[2] + (g.B[2] - g.A[2]) * f + g.r[0] * .3, hue = [0x7a5548, 0x8a5a48, 0x6e6a64, 0x8f8a80][Math.floor(q * 31) % 4];
      for (const [w, y0, y1, c] of [[.3, -.9, 1, hue], [.37, 1, 1.09, 0x6a6660]]) { C.set(c); const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (g.r[0] * a - g.r[1] * b) * w, z + (g.r[1] * a + g.r[0] * b) * w]); for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; quad('paint', [b[0], g.y + y0, b[1]], [a[0], g.y + y0, a[1]], [a[0], g.y + y1, a[1]], [b[0], g.y + y1, b[1]], C); } quad('paint', ...[0, 3, 2, 1].map(i => [P[i][0], g.y + y1, P[i][1]]), C); } }
  }
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const b of chunks.values()) for (const [w, mat] of [['tile', material], ['paint', paint]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b[w][0], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b[w][1], 3)); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, mat)); }
  return { firste: ridges.length, daecher: made, kamine };
}
