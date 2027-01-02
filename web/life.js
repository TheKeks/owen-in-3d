// Leben im Städtle: Passanten, Autos, Kirchturmuhr mit Glockenschlag und Umgebungsgeräusche
import { createAvatar } from './avatar.js';
import { TOWER } from './church.js';
export function createLife({ THREE, scene, map, ground, mobile }) {
  const width = { primary: 7, secondary: 6.5, tertiary: 5.5, residential: 4.5, unclassified: 4.5 };
  const lines = list => list.map(w => { const p = w.p.map(([x, n]) => [x, -n]); let len = 0; const at = [0];
    for (let i = 1; i < p.length; i++) at.push(len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    return { p, at, len, t: w.t }; }).filter(l => l.len > 12);
  const streets = lines(map.roads.filter(w => width[w.t])), paths = lines(map.roads.filter(w => width[w.t] || w.t === 'footway'));
  const where = (l, s, side) => { let i = 1; while (i < l.at.length - 1 && l.at[i] < s) i++;
    const [ax, az] = l.p[i - 1], [bx, bz] = l.p[i], d = l.at[i] - l.at[i - 1] || 1, t = (s - l.at[i - 1]) / d, ux = (bx - ax) / d, uz = (bz - az) / d;
    return { x: ax + (bx - ax) * t - uz * side, z: az + (bz - az) * t + ux * side, ux, uz }; };
  const rand = l => l[Math.random() * l.length | 0];
  function place(m, list, px, pz, min, max) { // irgendwo in Spielernähe neu einsetzen
    for (let i = 0; i < 60; i++) {
      const l = rand(list), s = Math.random() * l.len, q = where(l, s, 0), d = Math.hypot(q.x - px, q.z - pz);
      if (d > min && d < max) { Object.assign(m, { l, s, dir: Math.random() < .5 ? 1 : -1, live: true }); return true; }
    }
    return m.live = false;
  }
  function advance(m, dist) { // an der Kreuzung abbiegen, in der Sackgasse umdrehen
    m.s += dist * m.dir;
    if (m.s >= 0 && m.s <= m.l.len) return;
    const end = m.l.p[m.s < 0 ? 0 : m.l.p.length - 1], next = [];
    for (const l of m.list) if (l !== m.l) for (const first of [true, false]) { const q = l.p[first ? 0 : l.p.length - 1]; if (Math.hypot(q[0] - end[0], q[1] - end[1]) < 2.5) next.push([l, first]); }
    if (next.length) { const [l, first] = rand(next); m.l = l; m.dir = first ? 1 : -1; m.s = first ? 0 : l.len; }
    else { m.dir *= -1; m.s = THREE.MathUtils.clamp(m.s, 0, m.l.len); }
  }

  const shirts = ['#c0392b', '#2471a3', '#1e8449', '#b9770e', '#5b2c6f', '#d5d8dc', '#212f3c', '#d35400'], pants = ['#2b3a55', '#222222', '#6e6251', '#41464d'];
  const people = Array.from({ length: mobile ? 10 : 22 }, () => {
    const a = createAvatar({ THREE, scene }); a.style({ shirt: rand(shirts), pants: rand(pants), hair: rand(['#3b2618', '#111111', '#c9a25c', '#8d8d8d', '#7a3417']), skin: rand(['#f1c7a5', '#e0ac85', '#a9714b']) });
    const size = .88 + Math.random() * .16; a.root.scale.setScalar(size);
    return { a, list: paths, speed: .9 + Math.random() * .8, side: Math.random() < .5 ? 1 : -1, live: false };
  });

  const lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o }), glass = lam(0x26323f, { emissive: 0x0b1018 }), tyre = lam(0x111111);
  const lampF = new THREE.MeshBasicMaterial({ color: 0xfff1c2 }), lampR = new THREE.MeshBasicMaterial({ color: 0xd31d1d });
  // Autos: Karosserie als Seitenprofil mit runden Kanten (vorn ist -z)
  const shell = (points, width, bevel) => { const sh = new THREE.Shape(); points.forEach(([z, y], i) => sh[i ? 'lineTo' : 'moveTo'](z, y));
    return new THREE.ExtrudeGeometry(sh, { depth: width - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 8 }).translate(0, 0, -(width - 2 * bevel) / 2).rotateY(-Math.PI / 2); };
  const bodyG = shell([[-2.15, .38], [2.15, .38], [2.18, .95], [1.55, 1.04], [-.95, 1], [-2.12, .8]], 1.8, .16);
  const cabinG = shell([[-1.05, .96], [1.75, .96], [1.25, 1.56], [-.3, 1.56]], 1.62, .1);
  const roofG = shell([[-.34, 1.52], [1.28, 1.52], [1.2, 1.62], [-.26, 1.62]], 1.5, .045);
  const tyreG = new THREE.TorusGeometry(.24, .11, 10, 20).rotateY(Math.PI / 2), hubG = new THREE.CylinderGeometry(.18, .18, .2, 14).rotateZ(Math.PI / 2);
  const lampG = new THREE.BoxGeometry(.36, .13, .06), hub = lam(0xc4c9ce, { emissive: 0x202224 });
  const cars = Array.from({ length: mobile ? 8 : 18 }, () => {
    const g = new THREE.Group(), paint = lam(rand([0xb71c1c, 0x1f4e79, 0xdfe3e6, 0x2d2f33, 0x8a9098, 0xf2f2f0, 0x2e6b3f, 0xe0a21a]));
    const long = .9 + Math.random() * .2;
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z * long); g.add(o); return o; };
    for (const [geo, m] of [[bodyG, paint], [cabinG, glass], [roofG, paint]]) add(geo, m, 0, 0, 0).scale.z = long;
    for (const x of [-.55, .55]) { add(lampG, lampF, x, .72, -2.16); add(lampG, lampR, x, .82, 2.17); }
    for (const x of [-.87, .87]) for (const z of [-1.38, 1.38]) { add(tyreG, tyre, x, .35, z); add(hubG, hub, x, .35, z); }
    scene.add(g); return { g, list: streets, speed: 6 + Math.random() * 5, v: 0, live: false };
  });

  // Kirchturmuhr: bemalte Zifferblätter auf allen vier Turmseiten
  const hands = [], tower = [TOWER.x, -TOWER.n];
  {
    const dial = document.createElement('canvas'); dial.width = dial.height = 256;
    const d = dial.getContext('2d'), disc = (r, c) => { d.fillStyle = c; d.beginPath(); d.arc(128, 128, r, 0, 7); d.fill(); };
    disc(127, '#e8dfc8'); disc(118, '#a8322a'); disc(82, '#e8dfc8'); disc(74, '#3f6f9e'); d.fillStyle = '#f6e3a1';
    for (let i = 0; i < 12; i++) { d.save(); d.translate(128, 128); d.rotate(i * Math.PI / 6); d.fillRect(-5, -112, 10, i % 3 ? 22 : 28); d.restore(); }
    const tex = new THREE.CanvasTexture(dial); tex.colorSpace = THREE.SRGBColorSpace;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const g = new THREE.Group(); g.position.set(tower[0] + nx * (TOWER.half + .14) + nz * 1.3, TOWER.clock, tower[1] + nz * (TOWER.half + .14) - nx * 1.3); g.rotation.y = Math.atan2(nx, nz); scene.add(g);
      g.add(new THREE.Mesh(new THREE.CircleGeometry(1.35, 32), new THREE.MeshBasicMaterial({ map: tex })));
      const hand = (l, w) => { const pivot = new THREE.Group(); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color: 0xffe27a })); m.position.set(0, l * .4, .03); pivot.add(m); g.add(pivot); return pivot; };
      hands.push([hand(.8, .15), hand(1.15, .09)]);
    }
  }

  // Geräusche (erst nach dem ersten Fingertipp möglich)
  let ctx, master, noise = {}, muted = false, lastQuarter = null, stepT = 0, chirp = 3;
  function audio() {
    if (ctx) return ctx.resume();
    try { ctx = new AudioContext(); } catch { return; }
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const [k, type, freq] of [['wind', 'lowpass', 380], ['roll', 'bandpass', 900], ['rain', 'highpass', 2500], ['car', 'lowpass', 160]]) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf; src.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = 0; src.connect(f).connect(g).connect(master); src.start(); noise[k] = g.gain;
    }
  }
  function tone(freq, vol, dur, at = 0, type = 'sine', to) {
    if (!ctx || muted) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur);
  }
  const bell = (freq, vol, at) => { for (const [m, v, d] of [[.5, .5, 3.5], [1, 1, 2.6], [1.19, .5, 1.8], [2, .35, 1.2], [2.74, .2, .8]]) tone(freq * m, vol * v, d, at); };

  return {
    cars, audio, toggle() { muted = !muted; if (master) master.gain.value = muted ? 0 : 1; return muted; },
    update(dt, { x, z, hour, night, moving, riding, speed, air, wet, flying }) {
      let loud = 0;
      for (const m of people) {
        if (!m.live || Math.hypot(m.a.root.position.x - x, m.a.root.position.z - z) > 170) { if (!place(m, m.list, x, z, m.live === undefined ? 0 : 25, 130)) { m.a.root.visible = false; continue; } }
        advance(m, m.speed * dt);
        const w = width[m.l.t] || 0, q = where(m.l, m.s, m.side * (w / 2 + .7));
        m.a.root.visible = !(night && m.side > 0); // nachts ist weniger los
        m.a.root.position.set(q.x, ground(q.x, q.z) + .18, q.z);
        if (m.a.root.visible && Math.hypot(q.x - x, q.z - z) < 70) m.a.update(dt, m.speed, Math.atan2(q.ux * m.dir, -q.uz * m.dir));
      }
      for (const c of cars) {
        if (!c.live || Math.hypot(c.g.position.x - x, c.g.position.z - z) > 260) { if (!place(c, streets, x, z, 50, 220)) { c.g.visible = false; continue; } }
        const q0 = where(c.l, c.s, 0), ux = q0.ux * c.dir, uz = q0.uz * c.dir;
        const ahead = (px, pz) => { const a = (px - c.g.position.x) * ux + (pz - c.g.position.z) * uz, b = Math.abs((px - c.g.position.x) * uz - (pz - c.g.position.z) * ux); return a > 0 && a < 11 && b < 2; };
        const blocked = (!flying && ahead(x, z)) || cars.some(o => o !== c && o.live && ahead(o.g.position.x, o.g.position.z) && o.g.position.x * ux + o.g.position.z * uz > c.g.position.x * ux + c.g.position.z * uz + 1);
        c.v += THREE.MathUtils.clamp((blocked ? 0 : c.speed) - c.v, -14 * dt, 3 * dt);
        advance(c, c.v * dt);
        const q = where(c.l, c.s, c.dir * Math.min(1.4, (width[c.l.t] || 4) / 4)); // Rechtsverkehr
        c.g.visible = true; c.g.position.set(q.x, ground(q.x, q.z) + .22, q.z);
        c.g.rotation.y = Math.atan2(-q.ux * c.dir, -q.uz * c.dir);
        loud = Math.max(loud, (1 - Math.hypot(q.x - x, q.z - z) / 35) * Math.min(1, c.v / 6));
      }
      const h = Math.floor(hour), min = (hour % 1) * 60;
      for (const [hh, mm] of hands) { hh.rotation.z = -(hour % 12) / 12 * Math.PI * 2; mm.rotation.z = -min / 60 * Math.PI * 2; }
      const quarter = Math.floor(hour * 4 + 1e-3);
      if (ctx && tower && lastQuarter !== null && quarter !== lastQuarter) { // Glockenschlag
        const vol = .2 * Math.max(0, 1 - Math.hypot(tower[0] - x, tower[1] - z) / 500), q = quarter % 4;
        for (let i = 0; i < (q || 4); i++) bell(660, vol, i * 1.1);
        if (!q) for (let i = 0; i < (h % 12 || 12); i++) bell(440, vol, 5 + i * 1.6);
      }
      lastQuarter = quarter;
      if (!ctx) return;
      const set = (k, v) => noise[k].setTargetAtTime(v, ctx.currentTime, .15);
      set('wind', flying ? .12 : .015 + (riding ? Math.min(.22, speed * speed / 1800) : 0));
      set('roll', riding && !air ? Math.min(.09, speed / 200) : 0);
      set('rain', wet ? .06 : 0);
      set('car', Math.max(0, loud) * .5);
      if (moving && !riding && !flying) { stepT -= dt * moving; if (stepT <= 0) { stepT = 1.5; tone(110, .09, .07, 0, 'triangle', 60); } }
      chirp -= dt;
      if (chirp <= 0) { chirp = 2 + Math.random() * 7; if (!night && !wet) { const f = 2600 + Math.random() * 1800; for (let i = 0; i < 2 + Math.random() * 3; i++) tone(f, .025, .09, i * .13, 'sine', f * 1.35); } }
    },
  };
}
