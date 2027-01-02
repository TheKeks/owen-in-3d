// Spielfigur zum Nachlaufen: nur im Speicher, beim Verlassen der Seite ist sie weg
export function createAvatar({ THREE, scene, check = false }) {
  const root = new THREE.Group(); scene.add(root);
  const mat = c => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.14 });
  const look = { shirt: mat(0x3f7a55), pants: mat(0x44618c), hair: mat(0xd9b56a), skin: mat(0xeab896), shoe: mat(0x8a5527) };
  const dark = mat(0x2a211c), white = mat(0xf4f1ea), iris = mat(0x3b5b78), lip = mat(0xb4685c);
  const part = (parent, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const ball = (r, ...a) => new THREE.SphereGeometry(r, 16, 12, ...a);
  const tube = (r0, r1, len) => new THREE.CylinderGeometry(r0, r1, len, 12, 1, true);
  const uv = (g, u, v) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; };

  // Karohemd: Muster in der gewählten Hemdfarbe
  let cloth;
  function plaid(color) {
    const c = cloth?.image || document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#f3ead255'; g.fillRect(0, 0, 13, 32); g.fillRect(0, 0, 32, 13);
    g.fillStyle = '#f3ead2'; g.fillRect(19, 0, 2, 32); g.fillRect(0, 19, 32, 2);
    if (!cloth) { cloth = new THREE.CanvasTexture(c); cloth.colorSpace = THREE.SRGBColorSpace; cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
      look.shirt.map = look.shirt.emissiveMap = cloth; look.shirt.color.set(0xffffff); look.shirt.emissive.set(0xffffff); }
    cloth.needsUpdate = true;
  }
  if (check) plaid('#3f7a55');

  const upper = new THREE.Group(); upper.position.y = 0.92; root.add(upper); // Oberkörper, kippt beim Fahren nach vorn
  const profile = [[0.135, 0], [0.128, 0.1], [0.15, 0.26], [0.185, 0.42], [0.19, 0.5], [0.15, 0.565], [0.062, 0.6]].map(([r, y]) => new THREE.Vector2(r, y));
  part(upper, uv(new THREE.LatheGeometry(profile, 18), 9, 5), look.shirt, 0, -0.02, 0).scale.set(1.08, 1, 0.66);
  part(upper, new THREE.CylinderGeometry(0.138, 0.132, 0.13, 16), look.pants, 0, -0.02, 0).scale.set(1.08, 1, 0.68); // Becken
  part(upper, tube(0.048, 0.055, 0.09), look.skin, 0, 0.61, 0);
  part(upper, new THREE.TorusGeometry(0.062, 0.017, 6, 16), look.shirt, 0, 0.578, 0).rotation.x = Math.PI / 2; // Kragen
  const head = new THREE.Group(); head.position.y = 0.75; upper.add(head);
  part(head, ball(0.118), look.skin, 0, 0, 0).scale.set(0.96, 1.13, 1);
  for (const x of [-1, 1]) {
    part(head, ball(0.027), look.skin, x * 0.114, -0.005, 0.005).scale.set(0.55, 1, 0.8); // Ohren
    part(head, ball(0.021), white, x * 0.042, 0.012, -0.108).scale.set(1.2, 0.85, 0.55);
    part(head, ball(0.01), iris, x * 0.042, 0.012, -0.119).scale.z = 0.6;
    part(head, new THREE.BoxGeometry(0.045, 0.009, 0.012), dark, x * 0.043, 0.045, -0.112).rotation.z = -x * 0.08; // Brauen
  }
  part(head, ball(0.018), look.skin, 0, -0.022, -0.117).scale.set(0.85, 1.2, 1);
  part(head, new THREE.TorusGeometry(0.028, 0.006, 5, 12, Math.PI), lip, 0, -0.048, -0.104).rotation.z = Math.PI;
  part(head, ball(0.126, 0, Math.PI * 2, 0, Math.PI * 0.5), look.hair, 0, 0.022, 0.006).rotation.x = 0.28; // Haare oben
  part(head, ball(0.117), look.hair, 0, 0.012, 0.022).scale.set(1.02, 1.05, 0.98);                           // Hinterkopf
  const tuft = part(head, ball(0.062), look.hair, 0.02, 0.112, -0.062); tuft.scale.set(1.5, 0.55, 1); tuft.rotation.z = -0.18;

  const limb = (parent, x, y, top, lower, r, len, uvs) => {
    const hip = new THREE.Group(); hip.position.set(x, y, 0); parent.add(hip);
    const t = tube(r[0], r[1], len), l = tube(r[1], r[2], len); if (uvs) { uv(t, 4, 3); uv(l, 4, 3); }
    part(hip, ball(r[0]), top, 0, 0, 0); part(hip, t, top, 0, -len / 2, 0);
    const knee = new THREE.Group(); knee.position.y = -len; hip.add(knee);
    part(knee, ball(r[1]), uvs ? top : lower, 0, 0, 0); part(knee, l, lower, 0, -len / 2, 0);
    return { hip, knee };
  };
  const legs = [-0.085, 0.085].map(x => limb(root, x, 0.92, look.pants, look.pants, [0.082, 0.06, 0.048], 0.42));
  const sole = mat(0xd9cdb8);
  for (const l of legs) {
    part(l.knee, new THREE.CapsuleGeometry(0.056, 0.13, 3, 10), look.shoe, 0, -0.445, -0.045).rotation.x = Math.PI / 2;
    part(l.knee, new THREE.BoxGeometry(0.115, 0.028, 0.25), sole, 0, -0.5, -0.045);
  }
  const arms = [-1, 1].map(x => { const a = limb(upper, x * 0.225, 0.485, look.shirt, look.shirt, [0.058, 0.043, 0.034], 0.28, true);
    part(a.knee, ball(0.038), look.skin, 0, -0.32, 0).scale.set(0.75, 1.2, 1);
    a.hip.rotation.z = x * 0.07; return a; });
  const shadow = part(root, new THREE.CircleGeometry(0.4, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }), 0, 0.06, 0);
  shadow.rotation.x = -Math.PI / 2;

  let tag, phase = 0, amount = 0;
  function setName(name) {
    if (tag) { root.remove(tag); tag.material.map.dispose(); tag = null; }
    if (!name) return;
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d'); g.font = '600 34px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#000a'; const w = Math.min(250, g.measureText(name).width + 28); g.beginPath(); g.roundRect(128 - w / 2, 8, w, 48, 14); g.fill();
    g.fillStyle = '#fff'; g.fillText(name, 128, 33, 240);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); tag.position.y = 2.15; tag.scale.set(1.4, 0.35, 1); root.add(tag);
  }
  return {
    root, setName,
    style(colors) { for (const k in colors) { if (k === 'shirt' && cloth) { plaid(colors[k]); continue; } look[k].color.set(colors[k]); look[k].emissive.set(colors[k]); } },
    ride(kind, phase, air) { // Haltung auf dem Fahrzeug; ride(null) = wieder stehen
      const bike = kind === 'mtb';
      upper.rotation.x = kind ? (bike ? -0.6 : -0.12) : 0; upper.position.y = kind === 'scooter' ? 1.1 : bike && air ? 1.04 : 0.92;
      legs.forEach((l, i) => { l.hip.position.y = upper.position.y;
        if (!kind) return;
        const a = phase + i * Math.PI;
        l.hip.rotation.x = bike ? (air ? 0.5 : 1.05 + Math.sin(a) * 0.32) : (i ? -0.08 : 0.2);
        l.knee.rotation.x = bike ? (air ? -0.6 : -1.35 - Math.cos(a) * 0.38) : -0.15; });
      if (kind) arms.forEach(l => { l.hip.rotation.x = bike ? 1.4 : 0.95; l.knee.rotation.x = bike ? 0.1 : 0.35; });
      shadow.visible = !air;
    },
    update(dt, speed, heading) { // speed in m/s, heading wie yaw
      let d = -heading - root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); root.rotation.y += d * Math.min(1, dt * 10);
      amount += (Math.min(1, speed / 5) - amount) * Math.min(1, dt * 8);
      phase += dt * (speed > 8 ? 13 : 9) * (speed > 0.2 ? 1 : 0);
      const swing = (speed > 8 ? 1.0 : 0.6) * amount;
      legs.forEach((l, i) => { const a = Math.sin(phase + i * Math.PI); l.hip.rotation.x = a * swing; l.knee.rotation.x = -Math.max(0, -Math.cos(phase + i * Math.PI)) * swing * 1.3; });
      arms.forEach((l, i) => { l.hip.rotation.x = -Math.sin(phase + i * Math.PI) * swing * 0.8; l.knee.rotation.x = 0.15 + amount * (speed > 8 ? 1.1 : 0.25); });
    },
  };
}
