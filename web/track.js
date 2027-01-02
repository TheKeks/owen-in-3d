// Teck-Trail: eine Strecke vom Gipfel hinunter, mit Schanzen, Steinen, Baumstämmen und Toren
export function makeTrack({ ground, from, to, blocked }) {
  const STEP = 8, pts = [];
  let [x, z] = from, head = Math.atan2(to[0] - x, -(to[1] - z));
  for (let k = 0; k < 320; k++) {
    pts.push([x, z]);
    const rest = Math.hypot(to[0] - x, to[1] - z);
    if (rest < 24) break;
    const bear = Math.atan2(to[0] - x, -(to[1] - z)), weave = rest > 120 ? Math.sin(k * .27) * .95 : 0, h = ground(x, z);
    let best = null, score = 1e9;
    for (let off = -1.4; off <= 1.41; off += .14) {
      const a = bear + off, nx = x + Math.sin(a) * STEP, nz = z - Math.cos(a) * STEP;
      const wall = blocked(nx, nz) || blocked((x + nx) / 2, (z + nz) / 2) ? 100 : 0;
      const slope = (ground(nx, nz) - h) / STEP, turn = Math.abs(Math.atan2(Math.sin(a - head), Math.cos(a - head)));
      const s = wall + Math.abs(off - weave) * .9 + Math.abs(slope + .17) * 5 + Math.max(0, slope) * 14 + turn * 1.6 + (turn > .6 ? 4 : 0);
      if (s < score) { score = s; best = [nx, nz, a]; }
    }
    if (!best) break;
    [x, z, head] = best;
  }
  const dir = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return Math.atan2(b[0] - a[0], -(b[1] - a[1])); };
  const bend = i => { const d = dir(i + 2) - dir(i - 2); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
  const side = (i, off) => { const a = dir(i); return [pts[i][0] + Math.cos(a) * off, pts[i][1] + Math.sin(a) * off]; };
  const ramps = [], rocks = [], gates = [];
  for (let i = 10, last = 0; i < pts.length - 6; i++) if (i - last >= 11 && bend(i) < .45) { ramps.push({ i, x: pts[i][0], z: pts[i][1], a: dir(i), len: 3.4, w: 2.6, h: .9 }); last = i; }
  for (let i = 7, k = 0; i < pts.length - 5; i += 5, k++) {
    if (ramps.some(r => Math.abs(r.i - i) < 3) || Math.max(bend(i - 1), bend(i), bend(i + 1)) > .5) continue; // nicht in Kurven
    const log = k % 3 === 2, [ox, oz] = side(i, (k % 2 ? 1 : -1) * (log ? 1.95 : 1.5)); // am Rand, die Mitte bleibt frei
    rocks.push({ x: ox, z: oz, a: dir(i), r: log ? .9 : .55, h: log ? .45 : .6, log });
  }
  for (let i = 10; i < pts.length - 4; i += 10) gates.push({ x: pts[i][0], z: pts[i][1], a: dir(i) });
  gates.push({ x: pts[pts.length - 1][0], z: pts[pts.length - 1][1], a: dir(pts.length - 1), finish: true });

  const grid = new Set(), cell = (x, z) => Math.floor(x / 4) * 10000 + Math.floor(-z / 4);
  for (let i = 1; i < pts.length; i++) for (let t = 0; t <= 1; t += .25) {
    const px = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pz = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) grid.add(cell(px + a * 4, pz + b * 4));
  }
  const near = (x, z) => grid.has(cell(x, z)); // rund 8 m um die Strecke
  function onTrail(x, z) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) < 2.6) return true;
    }
    return false;
  }
  function bump(x, z) { // Höhe der Schanze an dieser Stelle (vorwärts = bergab)
    for (const r of ramps) {
      const dx = x - r.x, dz = z - r.z; if (dx * dx + dz * dz > 16) continue;
      const along = dx * Math.sin(r.a) - dz * Math.cos(r.a), across = dx * Math.cos(r.a) + dz * Math.sin(r.a);
      if (Math.abs(across) < r.w / 2 && along > -r.len / 2 && along < r.len / 2) return r.h * (along / r.len + .5);
    }
    return 0;
  }

  function build(THREE, scene) {
    const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...o });
    const add = (verts, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); scene.add(m); return m; };
    const v = [];
    const at = (i, off) => { const [px, pz] = side(i, off); return [px, ground(px, pz) + .3, pz]; };
    const fine = [];
    for (let i = 1; i < pts.length; i++) for (let s = 0; s < 4; s++) fine.push([i, s / 4]);
    const corner = (i, t, off) => { const a = at(i - 1, off), b = at(i, off), px = a[0] + (b[0] - a[0]) * t, pz = a[2] + (b[2] - a[2]) * t; return [px, ground(px, pz) + .3, pz]; };
    for (const [i, t] of fine) for (const [l, r] of [[-1.9, -.65], [-.65, .65], [.65, 1.9]]) {
      const q = [corner(i, t, l), corner(i, t, r), corner(i, t + .25, l), corner(i, t + .25, r)];
      for (const k of [0, 1, 2, 1, 3, 2]) v.push(...q[k]);
    }
    add(v, lam(0x7d5233));
    const wood = lam(0xc08a4a), paint = lam(0xffd21f);
    for (const r of ramps) {
      const p = (along, across, h) => { const px = r.x + Math.sin(r.a) * along + Math.cos(r.a) * across, pz = r.z - Math.cos(r.a) * along + Math.sin(r.a) * across; return [px, ground(px, pz) + .32 + h, pz]; };
      const L = r.len / 2, W = r.w / 2, A = p(-L, -W, 0), B = p(-L, W, 0), C = p(L, -W, r.h), D = p(L, W, r.h), E = p(L, -W, 0), F = p(L, W, 0);
      add([A, B, C, B, D, C, A, C, E, B, F, D, C, D, E, D, F, E].flat(), wood);
      add([p(L - .35, -W, r.h - .07), p(L - .35, W, r.h - .07), C, p(L - .35, W, r.h - .07), D, C].flat(), paint).position.y = .03;
    }
    for (const o of rocks) {
      const m = o.log ? new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, 1.9, 9), lam(0x5b3d24)) : new THREE.Mesh(new THREE.DodecahedronGeometry(.55, 0), lam(0x8c8c86));
      m.position.set(o.x, ground(o.x, o.z) + (o.log ? .5 : .55), o.z);
      if (o.log) { m.rotation.order = 'YXZ'; m.rotation.set(0, -o.a, Math.PI / 2); } else m.rotation.set(o.x, o.z, 0);
      scene.add(m);
    }
    const stake = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .9, .1), lam(0xffffff), pts.length), o = new THREE.Object3D(), col = new THREE.Color();
    for (let i = 0; i < pts.length; i++) { const [px, pz] = side(i, i % 2 ? 2.4 : -2.4); o.position.set(px, ground(px, pz) + .5, pz); o.updateMatrix(); stake.setMatrixAt(i, o.matrix); stake.setColorAt(i, col.set(i % 2 ? 0xe02a2a : 0x1e63d6)); }
    scene.add(stake);
    for (const g of gates) {
      const grp = new THREE.Group(), c = lam(g.finish ? 0x111111 : 0x6a3df0);
      for (const px of [-2.8, 2.8]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 4, 8), c); m.position.set(px, 2, 0); grp.add(m); }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(5.8, .7, .12), lam(g.finish ? 0xffffff : 0xffc31f)); bar.position.y = 3.9; grp.add(bar);
      grp.position.set(g.x, ground(g.x, g.z), g.z); grp.rotation.y = -g.a; scene.add(grp);
    }
  }
  return { pts, ramps, rocks, gates, near, onTrail, bump, dir, build };
}
