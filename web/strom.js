// Hochspannungsleitung: Gittermasten an den amtlich vermessenen Stellen, dazwischen durchhängende Seile
export function buildStrom({ THREE, scene, ground, solid, key, masts }) {
  const line = masts.filter(m => m[0] < 2500).sort((a, b) => a[1] - b[1]); if (line.length < 2) return;
  const steel = new THREE.MeshLambertMaterial({ color: 0x8b938f }), ropes = [], arms = [];
  line.forEach(([x, n, h], i) => {
    const p = line[Math.max(0, i - 1)], q = line[Math.min(line.length - 1, i + 1)], turn = Math.atan2(-(q[0] - p[0]), q[1] - p[1]), pos = [], y0 = ground(x, -n);
    const bar = (a, b, t = .09) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); d.divideScalar(L); const u = new THREE.Vector3(0, 1, 0).cross(d); if (u.lengthSq() < .01) u.set(1, 0, 0); u.normalize().multiplyScalar(t); const v = d.clone().cross(u).normalize().multiplyScalar(t);
      const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([s, r]) => u.clone().multiplyScalar(s).add(v.clone().multiplyScalar(r))); for (let k = 0; k < 4; k++) { const a1 = A.clone().add(c[k]), a2 = A.clone().add(c[(k + 1) % 4]), b1 = B.clone().add(c[k]), b2 = B.clone().add(c[(k + 1) % 4]); for (const w of [a1, a2, b2, a1, b2, b1]) pos.push(w.x, w.y, w.z); } };
    const wide = y => y < h * .62 ? 2.4 - (2.4 - .75) * y / (h * .62) : .75 - .5 * (y - h * .62) / (h * .38), ring = y => { const w = wide(y); return [[-w, y, -w], [w, y, -w], [w, y, w], [-w, y, w]]; };
    let y = -.5, step = 4; while (y < h - .4) { const t = Math.min(h, y + step), a = ring(Math.max(0, y)), b = ring(t); a.forEach(k => k[1] = y); for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; bar(a[k], b[k], .1); bar(a[k], b[l], .045); bar(a[l], b[k], .045); bar(b[k], b[l], .045); } y = t; step = Math.max(1.6, step * .86); }
    const tip = []; for (const [hy, w] of [[h * .66, 6.2], [h * .84, 4.2]]) for (const s of [-1, 1]) { bar([0, hy + 1, 0], [s * w, hy, 0], .07); bar([s * .6, hy, .6], [s * w, hy, 0], .07); bar([s * .6, hy, -.6], [s * w, hy, 0], .07); for (const f of hy < h * .7 ? [.55, 1] : [1]) { bar([s * w * f, hy, 0], [s * w * f, hy - 1.5, 0], .06); tip.push([s * w * f, hy - 1.5]); } } tip.push([0, h]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, steel); m.position.set(x, y0, -n); m.rotation.y = turn; scene.add(m);
    arms.push(tip.map(([a, b]) => [x + Math.cos(turn) * a, y0 + b, -n - Math.sin(turn) * a])); for (const a of [-2, 0, 2]) for (const b of [-2, 0, 2]) solid.add(key(x + a, -n + b));
  });
  for (let i = 1; i < arms.length; i++) arms[i].forEach((b, j) => { const a = arms[i - 1][j], sag = Math.hypot(a[0] - b[0], a[2] - b[2]) * .03; for (let k = 0; k < 16; k++) for (const t of [k / 16, (k + 1) / 16]) ropes.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ropes, 3)); scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3c4144, transparent: true, opacity: .7 })));
}
