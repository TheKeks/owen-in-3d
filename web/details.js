// Ausstattung aus OpenStreetMap: Mauern, Zäune, Hecken, Bänke, Brunnen, Sport- und Spielplätze, Friedhof
import { surface } from './teck.js';
const inside = (p, x, n) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > n) !== (p[j][1] > n) && x < (p[j][0] - p[i][0]) * (n - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

export function buildDetails({ THREE, scene, map, ground, solid, built, key, mobile }) {
  const stats = {}, rnd = n => Math.abs(Math.sin(n * 91.7 + 3.1) * 43758.5453) % 1;
  const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...o });
  const col = new THREE.Color(), merge = parts => { // [Geometrie, Farbe] zu einem Modell
    const pos = [], nor = [], c = []; for (const [g0, hex] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); col.set(hex); for (let i = 0; i < g.attributes.position.count; i++) c.push(col.r, col.g, col.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
  const B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), C = (r0, r1, h, x, y, z, s = 12) => new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y, z);
  const vc = lam(0xffffff, { vertexColors: true }), o = new THREE.Object3D();
  const place = (geo, mat, spots, cast = true) => { // spots: [x, n, Drehung, Maßstab x/y/z, Höhe über Boden]
    if (!spots.length) return; const m = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach(([x, n, a = 0, sx = 1, sy = sx, sz = sx, up = 0], i) => { o.position.set(x, ground(x, -n) + up, -n); o.rotation.set(0, a, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.userData.cast = cast; scene.add(m); return m; };
  const nearWay = (x, n) => { let b = [1e9, 0, 1]; for (const w of map.roads) for (let i = 1; i < w.p.length; i++) { const [a, c] = w.p[i - 1], [e, f] = w.p[i]; if (Math.min(Math.abs(a - x), Math.abs(e - x)) > 60) continue; const dx = e - a, dn = f - c, t = Math.max(0, Math.min(1, ((x - a) * dx + (n - c) * dn) / (dx * dx + dn * dn || 1))), px = a + dx * t - x, pn = c + dn * t - n, d = Math.hypot(px, pn); if (d < b[0]) b = [d, px, pn]; } return b; };

  // Linien: Mauern, Zäune, Hecken
  const stone = surface(THREE, 0xb7ac94, 'stone'), rough = surface(THREE, 0xa89672, 'stone', 'bruchstein', 2), plain = lam(0xb5b1a8);
  const blocks = { wall: [], retaining_wall: [], city_wall: [] }, posts = [], rails = [], leaves = [], body = [];
  for (const s of map.shapes || []) {
    if (!/wall|fence|hedge/.test(s.t) || (s.p[0][0] > 3600 && s.p[0][0] < 3740 && s.p[0][1] > 1750 && s.p[0][1] < 1890)) continue; // Burg Teck ist eigens gebaut
    for (let i = 1; i < s.p.length; i++) { const [a, c] = s.p[i - 1], [e, f] = s.p[i], len = Math.hypot(e - a, f - c); if (len < .2) continue;
      const turn = Math.atan2(f - c, e - a), step = s.t === 'fence' ? 2 : 1.6, parts = Math.max(1, Math.round(len / step)), L = len / parts;
      for (let k = 0; k < parts; k++) { const t = (k + .5) / parts, x = a + (e - a) * t, n = c + (f - c) * t, q = rnd(x + n * 3);
        if (built.has(key(x, -n)) && s.t !== 'city_wall') continue;
        if (s.t === 'fence') { posts.push([x, n, turn]); rails.push([x, n, turn, L, 1, 1]); }
        else if (s.t === 'hedge') { body.push([x, n, turn, L + .1, 1, 1]); for (let j = 0; j < 7; j++) leaves.push([x + Math.cos(turn) * (rnd(q + j) - .5) * L - Math.sin(turn) * (rnd(q * 3 + j) - .5) * .7, n + Math.sin(turn) * (rnd(q + j) - .5) * L + Math.cos(turn) * (rnd(q * 3 + j) - .5) * .7, q * 6 + j, .28 + rnd(j + q * 7) * .16, .26, .3, .35 + rnd(j * 5 + q) * 1]); }
        else { const h = parseFloat(s.h) || (s.t === 'city_wall' ? 4.2 + q * 1.6 : s.t === 'wall' ? 1.5 : 1); blocks[s.t].push([x, n, turn, L + .03, h, s.t === 'city_wall' ? 1.1 : .42]); }
      }
      for (let d = 0; d <= len; d += .5) { const x = a + (e - a) * d / len, n = c + (f - c) * d / len; solid.add(key(x, -n)); }
    }
  }
  const unit = B(1, 1.3, 1, 0, .35, 0);
  place(unit, stone, blocks.wall); place(unit, plain, blocks.retaining_wall); place(unit, rough, blocks.city_wall);
  place(B(1, .07, .62, 0, 0, 0), surface(THREE, 0x8c4a38, 'tile'), blocks.wall.map(([x, n, a, l, h]) => [x, n, a, l, 1, 1, h + .02]));
  place(merge([[C(.05, .06, 1.15, 0, .5, 0, 6), 0x6d5236]]), vc, posts);
  place(merge([[B(1, .09, .035, 0, .4, 0), 0x86684a], [B(1, .09, .035, 0, .8, 0), 0x86684a], ...[-.4, -.2, 0, .2, .4].map(x => [B(.045, .95, .03, x, .55, .03), 0x94765a])]), vc, rails);
  place(B(1, 1.25, .55, 0, .5, 0), lam(0x3c6130), body); place(new THREE.IcosahedronGeometry(1, 0), lam(0x4d7a3a), leaves, false);
  Object.assign(stats, { mauer: blocks.wall.length + blocks.retaining_wall.length + blocks.city_wall.length, zaun: rails.length, hecke: body.length });

  // Punkte
  const at = t => (map.props || []).filter(p => p[2] === t && !built.has(key(p[0], -p[1]))), face = ([x, n]) => { const [, dx, dn] = nearWay(x, n); return [x, n, Math.atan2(dx, -dn)]; };
  const wood = 0x8a6040, iron = 0x2c2f31;
  place(merge([...[0, 1, 2].map(i => [B(1.7, .05, .12, 0, .45, -.16 + i * .15), wood]), [B(1.7, .12, .04, 0, .68, -.27), wood], [B(1.7, .12, .04, 0, .85, -.31), wood], ...[-.7, .7].flatMap(x => [[B(.07, .45, .42, x, .22, 0), iron], [B(.06, .5, .05, x, .68, -.32), iron]])]), vc, at('bench').map(face));
  place(merge([[C(.2, .17, .6, 0, .75, 0), 0x3f5a46], [C(.03, .03, 1.1, 0, .5, -.2, 6), iron]]), vc, at('waste_basket').map(face));
  place(merge([[B(.42, .7, .36, 0, 1.15, 0), 0xf2c200], [B(.3, .04, .02, 0, 1.33, .19), 0x1a1a1a], [C(.04, .04, .9, 0, .4, 0, 6), 0x55585a]]), vc, at('post_box').map(face));
  place(merge([0, 1.5, 3].flatMap((x, i) => [[C(.62, .62, 1.3, x - 1.5, .65, 0, 16), [0xe9e9e6, 0x3f7a45, 0x7a4a2c][i]], [new THREE.SphereGeometry(.62, 16, 8, 0, 7, 0, 1.6).translate(x - 1.5, 1.3, 0), [0xe9e9e6, 0x3f7a45, 0x7a4a2c][i]]])), vc, at('recycling').map(face));
  place(merge([[C(.035, .035, 2.6, 0, 1.3, 0, 8), 0x8d9194], [new THREE.CylinderGeometry(.3, .3, .04, 24).rotateX(Math.PI / 2).translate(0, 2.7, 0), 0x1f8a3b], [new THREE.CylinderGeometry(.24, .24, .05, 24).rotateX(Math.PI / 2).translate(0, 2.7, 0), 0xf3d21b], ...[-.08, .08].map(x => [B(.05, .28, .07, x, 2.7, 0), 0x1f8a3b]), [B(.18, .05, .07, 0, 2.7, 0), 0x1f8a3b]]), vc, at('bus_stop').map(face));
  place(merge([[C(1.5, 1.6, .7, 0, .3, 0, 20), 0xb9ad96], [C(1.3, 1.3, .06, 0, .64, 0, 20), 0x4f86a3], [C(.18, .26, 1.9, 0, .95, 0), 0xb9ad96], [new THREE.SphereGeometry(.28, 14, 10).translate(0, 2, 0), 0xc9bea8]]), vc, at('fountain'));
  place(merge([[C(.1, .13, 1.2, 0, .6, 0), 0x2f3133], [B(.06, .06, .5, 0, .8, .25), 0x2f3133], [B(.05, .9, .05, -.15, .95, -.1), 0x2f3133], [C(.35, .3, .35, 0, .15, .5), 0x8d8a82]]), vc, at('water_well').map(face));
  place(merge([[B(1.1, .3, .7, 0, .1, 0), 0x9b968b], [B(.75, 1.5, .3, 0, .95, 0), 0xaaa59a]]), vc, at('memorial').map(face));
  for (const t of ['fountain', 'post_box', 'recycling', 'memorial', 'water_well']) for (const p of at(t)) solid.add(key(p[0], -p[1]));

  // Sport, Spiel, Friedhof
  const white = lam(0xf4f4f0), net = lam(0xe8e8e8, { transparent: true, opacity: .45 }), goals = [], nets = [], graves = [], plots = [], play = [];
  for (const s of map.shapes || []) {
    if (!/pitch|playground|cemetery/.test(s.t) || s.p.length < 4) continue;
    const xs = s.p.map(p => p[0]), ns = s.p.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cn = (Math.min(...ns) + Math.max(...ns)) / 2;
    let side = [0, 0]; for (let i = 1; i < s.p.length; i++) { const d = [s.p[i][0] - s.p[i - 1][0], s.p[i][1] - s.p[i - 1][1]]; if (Math.hypot(...d) > Math.hypot(...side)) side = d; }
    const L = Math.hypot(...side), ux = side[0] / L, un = side[1] / L, turn = Math.atan2(un, ux), span = Math.max(...s.p.map(p => Math.abs((p[0] - cx) * ux + (p[1] - cn) * un)));
    if (s.t === 'pitch' && /soccer|multi/.test(s.s || '') && span > 8) for (const e of [-1, 1]) goals.push([cx + ux * (span - 1) * e, cn + un * (span - 1) * e, turn + Math.PI / 2 * e, span > 30 ? 1 : .5, span > 30 ? 1 : .8, 1]);
    if (s.t === 'pitch' && /tennis|volley/.test(s.s || '')) nets.push([cx, cn, turn + Math.PI / 2, 10, /volley/.test(s.s) ? 2.3 : 1, 1]);
    if (s.t === 'playground') play.push([cx, cn, turn]);
    if (s.t === 'cemetery') for (let a = -span; a < span; a += 1.9) for (let b = -60; b < 60; b += 3.1) { const x = cx + ux * a - un * b, n = cn + un * a + ux * b, q = rnd(x * 7 + n); if (!inside(s.p, x, n) || q < .25 || built.has(key(x, -n)) || nearWay(x, n)[0] < 2.2) continue; graves.push([x, n, turn, .8 + q * .4, .7 + rnd(q * 9) * .6, 1]); plots.push([x, n, turn]); }
  }
  place(merge([[C(.06, .06, 2.44, -3.66, 1.22, 0, 8), 0xf4f4f0], [C(.06, .06, 2.44, 3.66, 1.22, 0, 8), 0xf4f4f0], [B(7.4, .1, .1, 0, 2.44, 0), 0xf4f4f0], [B(7.3, .05, .05, 0, .1, -1.6), 0xd8d8d4]]), vc, goals);
  place(B(7.3, 2.4, .02, 0, 1.2, -1), net, goals, false); place(B(1, 1, .03, 0, .5, 0), net, nets, false);
  place(merge([[B(.6, .8, .14, 0, .5, 0), 0x77736d], [new THREE.CylinderGeometry(.3, .3, .14, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, .9, 0), 0x77736d]]), vc, graves);
  place(merge([[B(.95, .16, 1.7, 0, .02, 1), 0x8d8880], [B(.8, .17, 1.5, 0, .04, 1), 0x4a3b2c], [new THREE.IcosahedronGeometry(.2, 0).translate(-.15, .2, .7), 0x5a8a3c], [new THREE.IcosahedronGeometry(.14, 0).translate(.2, .2, 1.1), 0xc0503f]]), vc, plots);
  const red = 0xc23b2e, blue = 0x2f6fa8, yellow = 0xe2b02c; // Spielplatz: Schaukel, Rutsche, Sandkasten
  place(merge([...[-2, 2].flatMap(x => [-1, 1].map(s => [new THREE.CylinderGeometry(.06, .06, 2.7, 8).rotateX(s * .35).translate(x, 1.2, s * .45), red])), [new THREE.CylinderGeometry(.06, .06, 4.2, 8).rotateZ(Math.PI / 2).translate(0, 2.45, 0), red], ...[-.9, .9].flatMap(x => [[B(.5, .05, .2, x, .5, 0), iron], [B(.02, 1.9, .02, x - .22, 1.45, 0), 0x999999], [B(.02, 1.9, .02, x + .22, 1.45, 0), 0x999999]]),
    [B(1.2, .1, 1.2, 5, 1.5, 0), wood], ...[-.5, .5].flatMap(x => [-.5, .5].map(z => [B(.1, 3, .1, 5 + x, 1.3, z), wood])), [new THREE.ConeGeometry(1.1, .8, 4).rotateY(Math.PI / 4).translate(5, 3.2, 0), blue], [new THREE.BoxGeometry(.6, .06, 2.7).rotateX(.58).translate(5, .78, 1.75), yellow],
    [B(3, .25, 3, -5, .05, 0), wood], [B(2.7, .27, 2.7, -5, .06, 0), 0xdcc48f]]), vc, play);
  // geparkte Autos auf den eingetragenen Parkplätzen
  const shell = (pts, width, bevel) => { const sh = new THREE.Shape(); pts.forEach(([z, y], i) => sh[i ? 'lineTo' : 'moveTo'](z, y));
    return new THREE.ExtrudeGeometry(sh, { depth: width - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 }).translate(0, 0, -(width - 2 * bevel) / 2).rotateY(-Math.PI / 2); };
  const wheel = (x, z) => new THREE.CylinderGeometry(.33, .33, .22, 14).rotateZ(Math.PI / 2).translate(x, .33, z);
  const paintG = shell([[-2.15, .38], [2.15, .38], [2.18, .95], [1.55, 1.04], [-.95, 1], [-2.12, .8]], 1.8, .14), rest = merge([[shell([[-1.05, .96], [1.75, .96], [1.25, 1.5], [-.3, 1.5]], 1.6, .08), 0x202a34], ...[-.84, .84].flatMap(x => [-1.38, 1.38].map(z => [wheel(x, z), 0x151515])), ...[-.55, .55].flatMap(x => [[B(.34, .12, .05, x, .72, -2.16), 0xfff1c2], [B(.34, .12, .05, x, .82, 2.17), 0xc01d1d]])]);
  const cars = [];
  for (const s of map.shapes || []) { if (s.t !== 'parking' || s.p.length < 4) continue;
    let side = [0, 0], from = s.p[0]; for (let i = 1; i < s.p.length; i++) { const d = [s.p[i][0] - s.p[i - 1][0], s.p[i][1] - s.p[i - 1][1]]; if (Math.hypot(...d) > Math.hypot(...side)) { side = d; from = s.p[i - 1]; } }
    const L = Math.hypot(...side), ux = side[0] / L, un = side[1] / L, sg = inside(s.p, from[0] + ux * L / 2 - un, from[1] + un * L / 2 + ux) ? 1 : -1;
    for (let row = 0; row < 6; row++) for (let a = 1.6; a < L - 1.3; a += 2.6) { const b = (2.8 + Math.floor(row / 2) * 16 + (row % 2) * 11) * sg, x = from[0] + ux * a - un * b, n = from[1] + un * a + ux * b, q = rnd(x * 3 + n);
      if (q > (mobile ? .35 : .5) || !inside(s.p, x, n) || !inside(s.p, x - un * 2 * sg, n + ux * 2 * sg) || built.has(key(x, -n)) || cars.length > 260) continue;
      cars.push([x, n, Math.atan2(un, ux) + (q < .2 ? Math.PI : 0)]); for (const e of [-1.5, 0, 1.5]) solid.add(key(x - un * e, -(n + ux * e))); } }
  cars.push(...(map.autos || []));
  const paint = place(paintG, lam(0xffffff), cars); place(rest, vc, cars);
  if (paint) cars.forEach((c, i) => paint.setColorAt(i, col.set([0xd9dcdf, 0x2b2d31, 0x8a9096, 0x9f2420, 0x24486e, 0xf3f3f1, 0x55585c, 0x3c5a45][Math.floor(rnd(c[0] + c[1]) * 8)])));
  Object.assign(stats, { autos: cars.length, bank: at('bench').length, grab: graves.length, tor: goals.length, spiel: play.length });
  return stats;
}

// Bäume aus der Karte ergänzen, wo das Höhenmodell keinen gefunden hat
export function mapTrees(map, trees, land) {
  const grid = new Set(); for (let i = 0; i < trees.length; i += 4) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) grid.add(`${Math.round(trees[i] / 3) + a},${Math.round(trees[i + 2] / 3) + b}`);
  const extra = []; for (const [x, n, t] of map.props || []) if (t === 'tree' && !grid.has(`${Math.round(x / 3)},${Math.round(-n / 3)}`)) extra.push(x, land(x, -n), -n, 6 + (x * 7 + n) % 4);
  const all = new Float32Array(trees.length + extra.length); all.set(trees); all.set(extra, trees.length); return all;
}
