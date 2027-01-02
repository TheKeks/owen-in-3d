// Minispiele. Jedes Spiel hat einen Startpunkt (Leuchtsäule) und läuft über api.
export function initGames({ THREE, scene, map, ground, player, goto, size, toLocal, free, sound, daylight, track }) {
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
      if (dist(m, ring) < (ring ? radius : radius + 1)) { m.visible = false; i++; sound(784); if (marks[i + 1]) marks[i + 1].visible = true; if (marks[i]) marks[i].visible = true; }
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
        const drop = ground(teck[0], -teck[1]) - ground(rathaus[0], -rathaus[1]) + 95;
        const pts = line(teck, rathaus, 8, 120);
        player.set(teck, { flying: true, alt: 95, face: pts[0] });
        return course(pts, { ring: true, radius: 14, height: i => { const t = (i + 1) / 8, [x, n] = pts[i]; return Math.max(25, ground(teck[0], -teck[1]) + 95 - drop * t - ground(x, -n)); } });
      } },
    { id: 'downhill', name: 'Teck-Downhill', at: [track.pts[0][0], -track.pts[0][1]], help: 'Echte Strecke mit Schanzen! Vorne = treten, hinten = bremsen, ⤴ = springen. Steine und Stämme kosten Zeit.', limit: 300,
      start() {
        const xz = p => [p.x, -p.z];
        const first = track.pts[0], gates = track.gates;
        player.set([first[0], -first[1]], { face: xz(gates[0]), bike: true });
        const marks = gates.map((g, i) => { const m = add(new THREE.ConeGeometry(.6, 1.4, 12), 0x39e06a, g.x, -g.z, 6); m.rotation.x = Math.PI; m.visible = i === 0; return m; });
        let i = 0, count = 3.5, falls = 0, down = false, top = 0, said = 9;
        player.frozen = true;
        const tick = dt => {
          if (count > 0) {
            count -= dt; const n = Math.ceil(count - .5);
            if (n !== said && n > 0) { said = n; sound(440); }
            if (count <= 0) { player.frozen = false; sound(880); }
            active.time = 0;
            return { text: count > .5 ? `Start in ${n} …` : 'LOS!', done: false, target: marks[0] };
          }
          if (player.crashed && !down) falls++;
          down = player.crashed; top = Math.max(top, player.speed * 3.6);
          const g = gates[i];
          if (Math.hypot(g.x - player.x, g.z - player.z) < 7) { marks[i].visible = false; i++; sound(784, 1047); if (marks[i]) marks[i].visible = true; }
          return { text: `Tor ${i}/${gates.length} · ${falls} Stürze`, done: i === gates.length, target: marks[i], extra: `, Top ${Math.round(top)} km/h, ${falls} Stürze` };
        };
        tick.respawn = () => { const g = i ? gates[i - 1] : { x: first[0], z: first[1] }; return { at: [g.x, -g.z], face: xz(gates[i] || g) }; };
        return tick;
      } },
    { id: 'aepfel', name: 'Streuobst-Ernte', at: [clamp(rathaus[0] + 140), clamp(rathaus[1] - 120)], help: '20 Äpfel einsammeln, 60 Sekunden.', limit: 60,
      start() { const c = [clamp(rathaus[0] + 140), clamp(rathaus[1] - 120)];
        player.set(c, { face: teck });
        const apples = Array.from({ length: 20 }, () => ball(0xd8232a, ...free(rnd(c, 45), 1), 1.2, .6)); let n = 0;
        return () => { for (const a of apples) if (a.visible && dist(a) < 2.2) { a.visible = false; n++; sound(660 + n * 20); }
          return { text: `${n}/20`, done: n === 20, target: apples.find(a => a.visible) }; }; } },
    { id: 'bahn', name: 'Die Teckbahn erwischen', at: rathaus, help: 'Vom Rathaus zum Bahnhof, bevor der Zug abfährt. Shift oder Joystick ganz durchdrücken = rennen!', limit: 90,
      start() { player.set(rathaus, { face: bahnhof }); return course([bahnhof], { radius: 10 }); } },
    { id: 'glocken', name: 'Glocken-Memory', at: kirche, help: 'Merk dir die Reihenfolge und lauf die Farben ab.', limit: 120,
      start() {
        const cols = [0xe53935, 0x43a047, 0x1e88e5, 0xfdd835];
        const [px, pn] = free([kirche[0] + 30, kirche[1]], 12);
        const pads = cols.map((c, i) => add(new THREE.CylinderGeometry(3, 3, .6, 24), c, px - 4.5 + (i % 2) * 9, pn - 4.5 + (i >> 1) * 9, .6));
        player.set([px, pn - 11], { face: [px, pn] });
        let seq = [rand()], show = 0, step = 0, on = -1;
        function rand() { return Math.random() * 4 | 0; }
        const beep = i => sound([330, 392, 494, 587][i]);
        let t = 0, last = -1;
        return dt => {
          t += dt;
          const showing = show < seq.length;
          pads.forEach(p => p.scale.y = 1);
          if (showing) { const k = Math.floor(t / .8); // t < 0: kurze Pause vor dem Vorspielen
            if (k >= seq.length) show = seq.length; else if (k >= 0) { if (k !== last) { beep(seq[k]); last = k; } if (t % .8 < .55) pads[seq[k]].scale.y = 6; } }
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
        return () => { for (const a of b) if (a.visible && dist(a, true) < 8) { a.visible = false; n++; sound(880 + n * 30); }
          return { text: `${n}/12`, done: n === 12, target: b.find(a => a.visible) }; }; } },
    { id: 'post', name: 'Zeitungsbote', at: [kirche[0] - 60, kirche[1] + 60], help: 'Mit dem Rad 8 Zeitungen ausfahren. Reihenfolge egal!', limit: 150,
      start() { player.set([kirche[0] - 60, kirche[1] + 60], { face: rathaus, bike: true });
        const boxes = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2 + Math.random() * .5, r = 70 + Math.random() * 160;
          const [x, n] = onWay([clamp(rathaus[0] + Math.cos(a) * r), clamp(rathaus[1] + Math.sin(a) * r)]);
          const m = add(new THREE.BoxGeometry(1.6, 1.2, 1), 0xffd21f, x, n, 1.6); add(new THREE.CylinderGeometry(.3, .3, 30, 6), 0xffd21f, x, n, 17, { transparent: true, opacity: .45 }).userData.box = m; return m; });
        const poles = group.children.filter(c => c.userData.box); let n = 0;
        return () => { for (const m of boxes) if (m.visible && dist(m) < 5) { m.visible = false; poles.find(q => q.userData.box === m).visible = false; n++; sound(587, 880); }
          const open = boxes.filter(m => m.visible).sort((a, b) => dist(a) - dist(b));
          return { text: `${n}/8`, done: n === 8, target: open[0] }; }; } },
    { id: 'nacht', name: 'Nachtwächter', at: [rathaus[0] + 40, rathaus[1] + 40], help: 'Es wird Nacht! Zünde alle 10 Laternen an.', limit: 150,
      start() { daylight(19.6); player.set(rathaus, { face: kirche });
        const lamps = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, r = 40 + Math.random() * 110;
          const [x, n] = onWay([clamp(rathaus[0] + Math.cos(a) * r), clamp(rathaus[1] + Math.sin(a) * r)]);
          add(new THREE.CylinderGeometry(.15, .15, 3.5, 6), 0x333333, x, n, 1.75);
          const m = ball(0x554400, x, n, 3.8, .55); add(new THREE.CylinderGeometry(.2, .2, 22, 6), 0x8888ff, x, n, 15, { transparent: true, opacity: .3 }).userData.lamp = m; return m; });
        const poles = group.children.filter(c => c.userData.lamp); let n = 0;
        return () => { for (const m of lamps) if (!m.userData.on && dist(m) < 4) { m.userData.on = true; m.material.color.set(0xffe27a); m.material.emissive.set(0xffc940); m.material.emissiveIntensity = 1.5; m.scale.setScalar(1.8); poles.find(q => q.userData.lamp === m).visible = false; n++; sound(440 + n * 40); }
          const open = lamps.filter(m => !m.userData.on).sort((a, b) => dist(a) - dist(b));
          return { text: `${n}/10`, done: n === 10, target: open[0] }; }; } },
    { id: 'raten', name: 'Wo in Owen bin ich?', at: [bahnhof[0] + 40, bahnhof[1] + 30], help: 'Du landest irgendwo. Schau dich um und tippe die Stelle auf der Karte an. 5 Runden.', limit: 300,
      start() { let round = 0, score = 0, spot, last = '';
        const next = () => { round++; spot = onWay(rnd(rathaus, 350), 150); player.set(spot, { face: rathaus }); };
        next();
        const tick = () => ({ text: `Runde ${Math.min(round, 5)}/5 · ${score} Punkte · Karte antippen!${last}`, done: round > 5, result: `${score} von 500 Punkten` });
        tick.guess = (x, n) => { const d = Math.round(Math.hypot(x - spot[0], n - spot[1])), p = Math.max(0, Math.round(100 - d / 4)); score += p; last = ` Letzte: ${d} m daneben (+${p})`; sound(p > 60 ? 880 : 330); if (round >= 5) round = 6; else next(); };
        return tick; } },
  ];

  // Startpunkte ins Freie legen
  for (const g of games) if (g.id !== 'downhill') g.at = free(g.at, 3);

  // Startsäulen
  const bc = document.createElement('canvas'); bc.width = 4; bc.height = 128; { const d = bc.getContext('2d'), g = d.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(160,110,255,0)'); g.addColorStop(1, 'rgba(160,110,255,.75)'); d.fillStyle = g; d.fillRect(0, 0, 4, 128); }
  const beamMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, side: THREE.DoubleSide, depthWrite: false }); // läuft nach oben weich aus
  const beams = games.map(g => { const [x, n] = g.at; const m = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 14, 20, 1, true),
    beamMat); m.position.set(x, ground(x, -n) + 7, -n); scene.add(m); return m; });

  let active = null, near = null, hold = 0;
  const best = id => { try { return +localStorage.getItem('owen3d.' + id) || 0; } catch { return 0; } };
  const save = (id, t) => { try { if (!best(id) || t < best(id)) localStorage.setItem('owen3d.' + id, t); } catch {} };
  const share = $('share'), hint = $('hint'), panel = $('game'), btn = $('gamebtn'), info = $('gameinfo');
  function stop(msg) {
    share.hidden = !msg?.startsWith('🏆');
    if (msg?.startsWith('🏆')) share.onclick = () => {
      const text = `${msg.slice(3)} – schaffst du das auch? ${location.origin}${location.pathname}`;
      if (navigator.share) navigator.share({ text }).catch(() => {});
      else navigator.clipboard?.writeText(text).then(() => share.textContent = '✓ Kopiert');
    };
    share.textContent = '📤 Ergebnis teilen'; player.frozen = false; if (active?.g.id === 'nacht') daylight(null); hint.textContent = ''; group.clear(); active = null; player.bike = false; info.textContent = msg || ''; btn.hidden = true; panel.hidden = !msg; hold = msg ? Date.now() + (msg.startsWith('🏆') ? 12000 : 5000) : 0; } // Ergebnis kurz stehen lassen
  function begin(g) { stop(); active = { g, time: 0, tick: g.start() }; panel.hidden = false; btn.hidden = false; share.hidden = true; btn.textContent = 'Abbrechen'; }
  btn.onclick = () => { if (active) stop('Abgebrochen.'); else if (near) begin(near); btn.blur(); };
  for (const [i, g] of games.entries()) $('games').add(new Option(g.name, i));
  $('games').onchange = e => { const g = games[e.target.value]; if (g) { stop(); goto(...g.at); near = g; } e.target.value = ''; e.target.blur(); };
  addEventListener('keydown', e => { if (e.code === 'Escape' && active) stop('Abgebrochen.'); if (e.code === 'KeyE' && !active && near) begin(near); });

  const api = {
    teck, games, group,
    get hideMe() { return !!active?.tick.guess; },
    get racing() { return active?.g.id === 'downhill'; },
    respawn() { return active?.tick.respawn?.(); },
    mapClick(x, n) { if (!active?.tick.guess) return false; active.tick.guess(x, n); return true; },
    update(dt) {
      if (active) {
        active.time += dt;
        const { g } = active, r = active.tick(dt), left = g.limit - active.time;
        if (r.done) { sound(523, 659, 784, 1047);
          if (r.result) { stop(`🏆 ${g.name}: ${r.result}`); return; }
          const t = +active.time.toFixed(1); save(g.id, t); stop(`🏆 ${g.name}: ${t} s (Bestzeit ${best(g.id) || t} s)${r.extra || ''}`); return; }
        if (left <= 0) { sound(330, 247, 196); stop(`⏱️ Zeit um bei „${g.name}“.`); return; }
        const way = r.target ? ` · ${Math.round(Math.hypot(r.target.position.x - player.x, r.target.position.z - player.z))} m` : '';
        info.textContent = `${g.name}: ${r.text} · ${Math.ceil(left)} s${way}`;
        const m = r.target; api.target = m; // Pfeil zum nächsten Ziel
        hint.textContent = m ? '⬆' : '';
        if (m) hint.style.transform = `rotate(${Math.atan2(m.position.x - player.x, -(m.position.z - player.z)) - player.yaw}rad)`;
        return { alt: g.id === 'gleiten' && m ? m.position.y : null };
      }
      if (Date.now() < hold) return;
      share.hidden = true;
      near = games.find(g => Math.hypot(g.at[0] - player.x, -g.at[1] - player.z) < 12) || null;
      beams.forEach(b => b.visible = Math.hypot(b.position.x - player.x, b.position.z - player.z) > 8);
      if (near) { panel.hidden = false; btn.hidden = false; btn.textContent = matchMedia('(pointer: coarse)').matches ? 'Start' : 'Start (E)'; info.textContent = `${near.name}: ${near.help}${best(near.id) ? ` Bestzeit ${best(near.id)} s` : ''}`; }
      else panel.hidden = true;
    },
  };
  return api;
}
