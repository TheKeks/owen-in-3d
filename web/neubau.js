// Ein schlichtes Wohnhaus mit Garage in einer Baulücke, die im amtlichen Gebäudemodell noch leer ist
export function buildNeubau({ THREE, scene, ground, solid, built, key, glow }) {
  const X = 2244.5, N = 2433.6, turn = -9.8 * Math.PI / 180;
  const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...o });
  const plaster = lam(0xc7beb1), roof = lam(0x4a4d4f), zinc = lam(0x9aa0a3), frame = lam(0x8f9192), paving = lam(0x9b948a), pv = lam(0x17212c), glass = lam(0x2c3a46, { emissive: 0xffb95a, emissiveIntensity: 0 });
  const g = new THREE.Group(), base = Math.max(...[[0, 0], [5, 5], [-5, 5], [5, -5], [-5, -5]].map(([a, b]) => ground(X + a, -N + b))) + .15;
  g.position.set(X, base, -N); g.rotation.y = turn; scene.add(g);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  const prism = (pts, x0, x1, m) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => s[i ? 'lineTo' : 'moveTo'](-z, y)); const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, 0, 0), m); g.add(o); };
  const hx = 5.8, hz = 5.25, eave = 4.25, ridge = 7.93, k = (ridge - eave) / hz;
  prism([[-hz, -1.6], [hz, -1.6], [hz, eave - .25], [0, ridge - .25], [-hz, eave - .25]], -hx, hx, plaster); // Haus
  for (const s of [-1, 1]) prism([[s * (hz + .4), eave - .4 * k], [0, ridge], [0, ridge - .26], [s * (hz + .4), eave - .4 * k - .26]], -hx - .4, hx + .4, roof);
  box(4.2, 2.1, 2.3, plaster, 0, 4.75, -4.1); box(4.6, .18, 2.7, zinc, 0, 5.88, -4.15); // Gaube nach Norden
  for (let r = 0; r < 3; r++) { const s = 1.3 + r * 1.78, o = box(10.2, .05, 1.7, pv, 0, eave + s * Math.sin(Math.atan(k)) + .1, hz - s * Math.cos(Math.atan(k)) + .06); o.rotation.x = Math.atan(k); }
  const win = (side, u, y, w, h) => { const ns = side === 'n' || side === 's', f = side === 'n' || side === 'w' ? -1 : 1, at = (ns ? hz : hx) * f;
    const put = (m, a, b, off) => ns ? box(a, b, .06, m, u, y + h / 2, at + f * off) : box(.06, b, a, m, at + f * off, y + h / 2, u); put(frame, w + .14, h + .14, .01); put(glass, w, h, .03); };
  win('n', -3.2, .7, 2, 1.5); win('n', 0, .1, 2, 2.1); win('n', 3.8, .55, 2.5, 1.6); win('w', -2.8, .13, 3, 2.1); win('w', -1.6, 4, 1.7, 1.25); win('w', 1.6, 4, 1.7, 1.25);
  win('e', -1.7, 4, 1.7, 1.1); win('e', 2.1, 4, 1.7, 1.1); win('s', -3.8, 1.1, 1.7, 1.1); win('s', 4.9, 1.3, .7, .9);
  box(1.9, 1.5, .08, frame, 0, 4.95, -5.28); box(1.7, 1.3, .1, glass, 0, 4.95, -5.29); // Gaubenfenster
  box(1.5, 2.2, .1, frame, 1.5, 1.15, hz + .03); box(6, .2, 1.4, zinc, 3.4, 3.2, hz + .7); // Haustür, Vordach
  box(4.5, 4.1, 8, plaster, 9.42, 1.05, .75); box(4.7, .25, 8.2, roof, 9.42, 3.2, .75); box(3, 2.1, .08, frame, 9.42, 1.65, 4.78); // Garage
  const flat = (pts, m, lift) => { const s = []; for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { const v = new THREE.Vector3(p[0], 0, p[1]).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn); s.push(X + v.x, ground(X + v.x, -N + v.z) + lift, -N + v.z); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); q.computeVertexNormals(); scene.add(new THREE.Mesh(q, m)); };
  flat([[7.1, 4.7], [11.7, 4.7], [11.7, 9.8], [7.1, 11.6]], paving, .12); flat([[-9.2, -6.4], [-5.8, -6.4], [-5.8, 0], [-9.2, 0]], paving, .12);
  for (let a = -5.8; a <= 11.7; a += .4) for (let b = -5.25; b <= 5.25; b += .4) { if (a > 5.9 && (a < 7.1 || b < -3.2 || b > 4.8)) continue;
    const v = new THREE.Vector3(a, 0, b).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn), c = key(X + v.x, -N + v.z); solid.add(c); built.add(c); }
  return { update() { glass.emissiveIntensity = glow.value * .5; } };
}
