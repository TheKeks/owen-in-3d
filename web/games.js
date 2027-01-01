// Minispiele. Jedes Spiel hat einen Startpunkt (Leuchtsäule) und läuft über api.
export function initGames({ THREE, scene, map, ground, player, goto, size, toLocal, free }) {
  const $ = id => document.getElementById(id);
  const find = (re, fallback) => map.places.find(p => re.test(p.n))?.p || fallback;
  const teck = find(/burg(ruine)? teck|^teck$/i, toLocal(48.5878, 9.4683));
  const rathaus = find(/rathaus/i, toLocal(48.5878, 9.4487));
  const kirche = find(/marienkirche/i, toLocal(48.5870, 9.4470));
  const bahnhof = find(/owen.*bahnhof|^owen$|bahnhof/i, toLocal(48.5880, 9.4430));
  const clamp = v => Math.max(5, Math.min(size - 5, v));
  const rnd = (c, r) => [clamp(c[0] + (Math.random() - .5) * 2 * r), clamp(c[1] + (Math.random() - .5) * 2 * r)];
  // Punkt auf den nächsten Weg ziehen (falls einer in der Nähe ist), sonst neben die Häuser
  const ways = map.roads.flatMap(w => w.p);
  const onWay = ([x, n], max = 60) => { let b = null, d = max;
    for (const [a, c] of ways) { const e = Math.hypot(a - x, c - n); if (e < d) { d = e; b = [a, c]; } }
    return free(b || [x, n], 1); };
  const group = new THREE.Group(); scene.add(group);
  const add = (geo, color, x, n, h, extra) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: .35, ...extra }));
    m.position.set(x, ground(x, -n) + h, -n); group.add(m); return m;
  };
  const dist = (m, withHeight) => Math.hypot(m.position.x - player.x, m.position.z - player.z, withHeight ? m.position.y - player.y : 0);
  const ball = (c, x, n, h = 1.4, r = .9) => add(new THREE.SphereGeometry(r, 16, 12), c, x, n, h);

  // Hilfsspiel: Kette von Punkten nacheinander erreichen
  function course(points, { height, radius, ring }) {
    if (!ring) points = points.map(p => onWay(p));
    const marks = points.map(([x, n], i) => {
      const h = typeof height === 'function' ? height(i) : height;
      const m = ring ? add(new THREE.TorusGeometry(radius, 1, 10, 32), 0xffc31f, x, n, h) : add(new THREE.CylinderGeometry(.5, .5, 12, 8), 0xffc31f, x, n, 6);
      if (ring && points[i + 1]) m.lookAt(points[i + 1][0], m.position.y, -points[i + 1][1]);
      m.visible = i < 2; return m;
    });
    let i = 0;
    return () => {
      const m = marks[i];
      if (dist(m, ring) < (ring ? radius : radius + 1)) { m.visible = false; i++; if (marks[i + 1]) marks[i + 1].visible = true; if (marks[i]) marks[i].visible = true; }
      return { text: `${i}/${marks.length}`, done: i === marks.length, target: marks[i] };
    };
  }
  const line = (a, b, count, wiggle = 0) => Array.from({ length: count }, (_, i) => {
    const t = (i + 1) / count, w = Math.sin(t * Math.PI * 3) * wiggle;
    const dx = b[0] - a[0], dn = b[1] - a[1], l = Math.hypot(dx, dn) || 1;
    return [clamp(a[0] + dx * t - dn / l * w), clamp(a[1] + dn * t + dx / l * w)];
  });

  const games = [
    { id: 'gleiten', name: 'Segelflug von der Teck', at: teck, help: 'Flieg durch alle Ringe bis ins Städtle. Leertaste/▲ steigt, C/▼ sinkt.', limit: 120,
      start() {
        const drop = ground(teck[0], -teck[1]) - ground(rathaus[0], -rathaus[1]) + 60;
        player.set(teck, { flying: true, alt: 60, face: rathaus });
        const pts = line(teck, rathaus, 8, 120);
        return course(pts, { ring: true, radius: 14, height: i => { const t = (i + 1) / 8, [x, n] = pts[i]; return Math.max(25, ground(teck[0], -teck[1]) + 60 - drop * t - ground(x, -n)); } });
      } },
    { id: 'downhill', name: 'Teck-Downhill', at: [clamp(teck[0] - 60), clamp(teck[1] - 30)], help: 'Mit dem Rad runter! Bergab wirst du schneller.', limit: 180,
      start() { const from = [clamp(teck[0] - 60), clamp(teck[1] - 30)]; player.set(from, { face: kirche, bike: true });
        return course(line(from, kirche, 9, 90), { radius: 7 }); } },
    { id: 'aepfel', name: 'Streuobst-Ernte', at: [clamp(rathaus[0] + 140), clamp(rathaus[1] - 120)], help: '20 Äpfel einsammeln, 60 Sekunden.', limit: 60,
      start() { const c = [clamp(rathaus[0] + 140), clamp(rathaus[1] - 120)];
        const apples = Array.from({ length: 20 }, () => ball(0xd8232a, ...free(rnd(c, 45), 1), 1.2, .6)); let n = 0;
        return () => { for (const a of apples) if (a.visible && dist(a) < 2.2) { a.visible = false; n++; }
          return { text: `${n}/20`, done: n === 20, target: apples.find(a => a.visible) }; }; } },
    { id: 'bahn', name: 'Die Teckbahn erwischen', at: rathaus, help: 'Vom Rathaus zum Bahnhof, bevor der Zug abfährt. Shift oder Joystick ganz durchdrücken = rennen!', limit: 90,
      start() { player.set(rathaus, { face: bahnhof }); return course([bahnhof], { radius: 10 }); } },
    { id: 'glocken', name: 'Glocken-Memory', at: kirche, help: 'Merk dir die Reihenfolge und lauf die Farben ab.', limit: 120,
      start() {
        const cols = [0xe53935, 0x43a047, 0x1e88e5, 0xfdd835];
        const [px, pn] = free([kirche[0] + 30, kirche[1]], 12);
        const pads = cols.map((c, i) => add(new THREE.CylinderGeometry(3, 3, .6, 24), c, px - 4.5 + (i % 2) * 9, pn - 4.5 + (i >> 1) * 9, .6));
        player.set([px, pn - 11], { face: [px, pn] });
        let seq = [rand()], show = 0, step = 0, on = -1, ctx;
        function rand() { return Math.random() * 4 | 0; }
        const beep = i => { try { ctx ||= new AudioContext(); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = [330, 392, 494, 587][i];
          g.gain.setValueAtTime(.2, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .6); o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + .6); } catch {} };
        let t = 0, last = -1;
        return dt => {
          t += dt;
          const showing = show < seq.length;
          pads.forEach(p => p.scale.y = 1);
          if (showing) { const k = Math.floor(t / .8); if (k < seq.length) { if (k !== last) { beep(seq[k]); last = k; } if (t % .8 < .55) pads[seq[k]].scale.y = 6; } else { show = seq.length; } }
          else {
            const now = pads.findIndex(p => dist(p) < 3);
            if (now !== on && now >= 0) { beep(now); if (now === seq[step]) step++; else { step = 0; show = 0; t = -.8; last = -1; } }
            on = now;
            if (step === seq.length && seq.length < 5) { seq.push(rand()); step = 0; show = 0; t = -1; last = -1; }
          }
          return { text: showing ? 'Zuhören …' : `Runde ${seq.length}/5, ${step}/${seq.length}`, done: seq.length === 5 && step === 5 };
        };
      } },
    { id: 'ballons', name: 'Ballonjagd', at: bahnhof, help: 'Flieg hoch und sammle 12 Ballons über Owen.', limit: 90,
      start() { player.set(bahnhof, { flying: true, alt: 45, face: rathaus });
        const cols = [0xe53935, 0x8e24aa, 0x1e88e5, 0xfdd835];
        const b = Array.from({ length: 12 }, (_, i) => ball(cols[i % 4], ...rnd(rathaus, 220), 25 + Math.random() * 45, 4)); let n = 0;
        return () => { for (const a of b) if (a.visible && dist(a, true) < 8) { a.visible = false; n++; }
          return { text: `${n}/12`, done: n === 12, target: b.find(a => a.visible) }; }; } },
  ];

  // Startpunkte ins Freie legen
  for (const g of games) g.at = free(g.at, 3);

  // Startsäulen
  const beams = games.map(g => { const [x, n] = g.at; const m = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 60, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x8e5cff, transparent: true, opacity: .35, depthWrite: false })); m.position.set(x, ground(x, -n) + 30, -n); scene.add(m); return m; });

  let active = null, near = null;
  const best = id => { try { return +localStorage.getItem('owen3d.' + id) || 0; } catch { return 0; } };
  const save = (id, t) => { try { if (!best(id) || t < best(id)) localStorage.setItem('owen3d.' + id, t); } catch {} };
  const panel = $('game'), btn = $('gamebtn'), info = $('gameinfo');
  function stop(msg) { group.clear(); active = null; player.bike = false; info.textContent = msg || ''; btn.textContent = 'Start'; panel.hidden = !msg; if (msg) setTimeout(() => { if (!active) info.textContent = ''; }, 5000); }
  function begin(g) { stop(); active = { g, time: 0, tick: g.start() }; panel.hidden = false; btn.textContent = 'Abbrechen'; }
  btn.onclick = () => { if (active) stop('Abgebrochen.'); else if (near) begin(near); btn.blur(); };
  for (const [i, g] of games.entries()) $('games').add(new Option(g.name, i));
  $('games').onchange = e => { const g = games[e.target.value]; if (g) { stop(); goto(...g.at); near = g; } e.target.value = ''; e.target.blur(); };
  addEventListener('keydown', e => { if (e.code === 'Escape' && active) stop('Abgebrochen.'); if (e.code === 'KeyE' && !active && near) begin(near); });

  return {
    teck, games,
    update(dt) {
      if (active) {
        active.time += dt;
        const { g } = active, r = active.tick(dt), left = g.limit - active.time;
        if (r.done) { const t = +active.time.toFixed(1); save(g.id, t); stop(`🏆 ${g.name}: ${t} s (Bestzeit ${best(g.id) || t} s)`); return; }
        if (left <= 0) { stop(`⏱️ Zeit um bei „${g.name}“.`); return; }
        const way = r.target ? ` · ${Math.round(Math.hypot(r.target.position.x - player.x, r.target.position.z - player.z))} m` : '';
        info.textContent = `${g.name}: ${r.text} · ${Math.ceil(left)} s${way}`;
        return;
      }
      near = games.find(g => Math.hypot(g.at[0] - player.x, -g.at[1] - player.z) < 12) || null;
      beams.forEach(b => b.visible = Math.hypot(b.position.x - player.x, b.position.z - player.z) > 8);
      if (near) { panel.hidden = false; btn.hidden = false; btn.textContent = matchMedia('(pointer: coarse)').matches ? 'Start' : 'Start (E)'; info.textContent = `${near.name}: ${near.help}${best(near.id) ? ` Bestzeit ${best(near.id)} s` : ''}`; }
      else if (!info.textContent.match(/^[🏆⏱A]/u)) panel.hidden = true;
    },
  };
}
