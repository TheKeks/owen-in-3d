// Teckbahn: Schotterbett, Schwellen, Stahlschienen, Bahnübergänge, Bahnsteig und der rote Triebwagen
import { surface } from './teck.js';
export function buildRails({ THREE, scene, map, ground, grain }) {
  const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...o }), cars = /residential|secondary|tertiary|primary|unclassified|service|track/;
  const road = (x, n) => { let b = 99; for (const w of map.roads) { if (!cars.test(w.t)) continue; for (let i = 1; i < w.p.length; i++) { const [a, c] = w.p[i - 1], [e, f] = w.p[i]; if (Math.abs(a - x) > 120 || Math.abs(c - n) > 120) continue; const dx = e - a, dn = f - c, t = Math.max(0, Math.min(1, ((x - a) * dx + (n - c) * dn) / (dx * dx + dn * dn || 1))); b = Math.min(b, Math.hypot(x - a - dx * t, n - c - dn * t) - (/track|service/.test(w.t) ? 1.8 : 3.4)); } } return b; };
  const bed = [], shiny = [], rust = [], ties = [], heights = new Map(), hk = (x, n) => `${Math.round(x / 2)},${Math.round(n / 2)}`, crossings = [];
  const quad = (l, a, b, c, d) => l.push(...a, ...b, ...c, ...a, ...c, ...d);
  const paths = (map.rails || []).filter(r => r.p.some(p => p[1] > 0 && p[1] < 4000)).map(r => {
    let q = []; for (let i = 1; i < r.p.length; i++) { const [a, c] = r.p[i - 1], [e, f] = r.p[i], m = Math.max(1, Math.round(Math.hypot(e - a, f - c) / 1.5)); for (let k = 0; k < m; k++) q.push([a + (e - a) * k / m, c + (f - c) * k / m]); } q.push(r.p[r.p.length - 1]);
    for (let s = 0; s < 3; s++) for (let i = 1; i < q.length - 1; i++) q[i] = [(q[i - 1][0] + 2 * q[i][0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * q[i][1] + q[i + 1][1]) / 4]; // Knicke ausrunden
    q = q.filter(([x, n]) => x > 3 && n > 3 && x < 3997 && n < 3997);
    const g = q.map(([x, n]) => ground(x, -n)), d = q.map(([x, n]) => road(x, n));
    return q.map(([x, n], i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      let y = 0, w = 0; for (let k = -6; k <= 6; k++) if (g[i + k] !== undefined) { y += g[i + k]; w++; } y /= w; // ruhige Gradiente
      const near = Math.min(...[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(k => d[i + k] ?? 99)), up = Math.max(0, Math.min(1, near / 5)), top = Math.max(g[i], y) * up + g[i] * (1 - up) + .22 + .32 * up; // Schienenoberkante
      heights.set(hk(x, n), top);
      return { x, n, tx: (b[0] - a[0]) / l, tn: (b[1] - a[1]) / l, top, cross: d[i] < .3, g: g[i] }; });
  });
  for (const p of paths) {
    const at = (c, o, y) => [c.x - c.tn * o, y, -(c.n + c.tx * o)];
    let was = false;
    for (let i = 0; i < p.length; i++) { const c = p[i]; if (c.cross && !was) crossings.push(c); was = c.cross; if (!i) continue; const a = p[i - 1];
      if (!c.cross && !a.cross) for (const [o0, h0, o1, h1] of [[-2.9, null, -1.65, -.2], [-1.65, -.2, 1.65, -.2], [1.65, -.2, 2.9, null]]) { const y = (q, o, h) => h === null ? ground(...[at(q, o, 0)[0], at(q, o, 0)[2]]) - .12 : q.top + h; quad(bed, at(a, o0, y(a, o0, h0)), at(c, o0, y(c, o0, h0)), at(c, o1, y(c, o1, h1)), at(a, o1, y(a, o1, h1))); }
      for (const r of [-.7525, .7525]) { quad(shiny, at(a, r - .035, a.top), at(c, r - .035, c.top), at(c, r + .035, c.top), at(a, r + .035, a.top));
        for (const s of [-1, 1]) { quad(rust, at(a, r + s * .035, a.top), at(c, r + s * .035, c.top), at(c, r + s * .035, c.top - .04), at(a, r + s * .035, a.top - .04)); quad(rust, at(a, r + s * .012, a.top - .04), at(c, r + s * .012, c.top - .04), at(c, r + s * .012, c.top - .13), at(a, r + s * .012, a.top - .13)); quad(rust, at(a, r, a.top - .125), at(c, r, c.top - .125), at(c, r + s * .07, c.top - .145), at(a, r + s * .07, a.top - .145)); } }
    }
    let run = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], c = p[i], l = Math.hypot(c.x - a.x, c.n - a.n); for (; run < l; run += .62) { const t = run / l; if (!a.cross && !c.cross) ties.push([a.x + (c.x - a.x) * t, a.top + (c.top - a.top) * t - .24, a.n + (c.n - a.n) * t, Math.atan2(c.tn, c.tx)]); } run -= l; }
  }
  const mesh = (l, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); scene.add(o); return o; };
  mesh(bed, grain(lam(0x8a8178), .3, .6, 'schotter', 1.1, THREE)); mesh(shiny, lam(0xb9bdc2, { emissive: 0x1c1e20 })); mesh(rust, lam(0x5d3a28));
  const tie = new THREE.InstancedMesh(new THREE.BoxGeometry(.26, .2, 2.5), surface(THREE, 0x5b4a3c, 'stone', 'holz', .9), ties.length), clip = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, .05, 1.75), lam(0x3a2a20), ties.length), o = new THREE.Object3D();
  ties.forEach(([x, y, n, a], i) => { o.position.set(x, y, -n); o.rotation.set(0, a, 0); o.updateMatrix(); tie.setMatrixAt(i, o.matrix); o.position.y += .1; o.updateMatrix(); clip.setMatrixAt(i, o.matrix); });
  clip.userData.cast = false; scene.add(tie, clip);

  const white = lam(0xf3f3ef), red = lam(0xc4202a), steel = lam(0x8d9296), dark = lam(0x202326);
  const box = (g, w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  for (const c of crossings) for (const s of [-1, 1]) { const x = c.x - c.tn * 4 * s + c.tx * 4.3 * s, n = c.n + c.tx * 4 * s + c.tn * 4.3 * s, g = new THREE.Group(); g.position.set(x, ground(x, -n), -n); g.rotation.y = Math.atan2(-c.tn * s, -c.tx * s); scene.add(g); // Andreaskreuz mit Blinklicht
    box(g, .09, 3, .09, steel, 0, 1.5, 0); for (const t of [-1, 1]) { const b = box(g, 1.25, .17, .03, white, 0, 2.6, .07); b.rotation.z = t * .62; for (const e of [-.5, .5]) { const r = box(g, .24, .171, .035, red, e * Math.cos(.62), 2.6 + e * Math.sin(.62) * t, .07); r.rotation.z = t * .62; } }
    box(g, .36, .7, .12, dark, 0, 1.75, .07); box(g, .17, .17, .03, red, 0, 1.92, .14); }

  // Bahnsteig auf der Seite des Bahnhofsgebäudes
  const station = [2031, 1642], main = paths.flat().map(c => [Math.hypot(c.x - station[0], c.n - station[1]), c]).sort((a, b) => a[0] - b[0])[0]?.[1];
  if (main) { const p = paths.find(q => q.includes(main)), k = p.indexOf(main), side = Math.sign(-main.tn * (station[0] - main.x) + main.tx * (station[1] - main.n)) || 1, top = [], edge = [], face = [];
    for (let i = Math.max(1, k - 32); i < Math.min(p.length, k + 32); i++) { const a = p[i - 1], c = p[i], v = (q, off, h) => [q.x - q.tn * off * side, q.top + h, -(q.n + q.tx * off * side)];
      quad(top, v(a, 1.72, .42), v(c, 1.72, .42), v(c, 4.3, .42), v(a, 4.3, .42)); quad(edge, v(a, 2.3, .428), v(c, 2.3, .428), v(c, 2.45, .428), v(a, 2.45, .428)); for (const off of [1.72, 4.3]) quad(face, v(a, off, .42), v(c, off, .42), v(c, off, -.9), v(a, off, -.9)); }
    if (top.length) { mesh(top, grain(lam(0xa9a59c), .2, .6, 'pflaster', 1.6, THREE)); mesh(edge, white); mesh(face, lam(0x8f8c85));
      for (const i of [-22, -8, 8, 22]) { const c = p[k + i]; if (!c) continue; const g = new THREE.Group(); g.position.set(c.x - c.tn * 3.7 * side, c.top + .42, -(c.n + c.tx * 3.7 * side)); g.rotation.y = Math.atan2(c.tn, c.tx); scene.add(g); // Leuchten mit zwei Schirmen, Schild
        box(g, .1, 4.6, .1, steel, 0, 2.3, 0); for (const s of [-.45, .45]) { const q = new THREE.Mesh(new THREE.ConeGeometry(.32, .22, 16, 1, true), dark); q.position.set(s, 4.55, 0); g.add(q); }
        if (Math.abs(i) === 8) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const d = cv.getContext('2d'); d.fillStyle = '#123a8c'; d.fillRect(0, 0, 512, 96); d.fillStyle = '#fff'; d.font = '700 62px sans-serif'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillText('Owen (Teck)', 256, 50); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const q = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .49), lam(0xffffff, { map: t, side: THREE.FrontSide })); q.position.set(0, 2.7, .07); g.add(q); const q2 = q.clone(); q2.rotation.y = Math.PI; q2.position.z = -.07; g.add(q2); } } } }
  return { top: (x, n) => { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const h = heights.get(hk(x + a * 2, n + b * 2)); if (h !== undefined) return h; } return null; } };
}

export function railcar(THREE, scene, cab) { // Triebwagen: gerundeter Kasten, Fensterband, Türen, Führerstand vorn (-z)
  const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o }), g = new THREE.Group(); g.name = 'zug';
  const red = lam(0xc4161f), glass = lam(0x131b24, { emissive: 0x0c1116 }), grey = lam(0x4b5056), light = lam(0xd9dce0), dark = lam(0x1b1d20), lamp = new THREE.MeshBasicMaterial({ color: 0xfff6dc }), back = new THREE.MeshBasicMaterial({ color: 0xd32020 });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  const s = new THREE.Shape(), W = 1.45, r = .5; s.moveTo(-W, .85); s.lineTo(W, .85); s.lineTo(W, 3.3); s.quadraticCurveTo(W, 3.75, W - r, 3.8); s.lineTo(-W + r, 3.8); s.quadraticCurveTo(-W, 3.75, -W, 3.3); s.lineTo(-W, .85);
  const L = 15.6, body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: L - .8, bevelThickness: .4, bevelSize: .18, bevelOffset: -.18, bevelSegments: 5, curveSegments: 8 }).translate(0, 0, -L / 2 + .4), red); g.add(body);
  for (const x of [-1, 1]) { for (let k = -4; k <= 4; k++) { const z = k * 1.62; if (Math.abs(k) === 2) { box(.05, 2.35, 1.3, light, x * 1.44, 2.1, z); box(.06, 1.25, .5, glass, x * 1.45, 2.5, z - .3); box(.06, 1.25, .5, glass, x * 1.45, 2.5, z + .3); } else box(.05, 1.05, 1.45, glass, x * 1.44, 2.55, z); }
    box(.04, .12, L - 1.2, light, x * 1.455, 1.35, 0); }
  box(2.5, .5, L - 3, dark, 0, .6, 0); box(1.9, .28, 6, grey, 0, 3.9, 1); box(1.5, .3, 2.2, light, 0, 3.92, -4);
  for (const z of [-5.2, 5.2]) for (const d of [-.95, .95]) for (const x of [-.72, .72]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .13, 18).rotateZ(Math.PI / 2), grey); w.position.set(x, .4, z + d); g.add(w); }
  for (const e of cab) { const z = e * (L / 2 + .01); const p = box(2.3, 1.25, .06, glass, 0, 2.65, z - e * .03); p.rotation.x = e * -.06; box(2.1, .28, .06, dark, 0, 3.5, z - e * .06); for (const x of [-.95, .95]) { box(.28, .18, .08, e < 0 ? lamp : back, x, 1.45, z); } box(2.3, .35, .25, grey, 0, .85, z); }
  scene.add(g); return g;
}
