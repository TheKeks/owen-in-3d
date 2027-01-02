// Spielfigur zum Nachlaufen: nur im Speicher, beim Verlassen der Seite ist sie weg
export function createAvatar({ THREE, scene }) {
  const root = new THREE.Group(); scene.add(root);
  const mat = c => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.12 });
  const look = { shirt: mat(0x6a3df0), pants: mat(0x2b3a55), hair: mat(0x5a3a22), skin: mat(0xe8b998), shoe: mat(0x222222) };
  const part = (parent, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 8), ball = r => new THREE.SphereGeometry(r, 14, 10);
  const upper = new THREE.Group(); upper.position.y = 0.92; root.add(upper); // Oberkörper, kippt beim Fahren nach vorn
  const torso = part(upper, cap(0.2, 0.36), look.shirt, 0, 0.28, 0); torso.scale.set(1.15, 1, 0.75);
  part(upper, ball(0.17), look.skin, 0, 0.76, 0);
  part(upper, ball(0.185), look.hair, 0, 0.81, 0.025).scale.set(1, 0.85, 1);
  for (const x of [-0.06, 0.06]) part(upper, ball(0.022), look.shoe, x, 0.77, -0.16); // Augen (vorn = -z)
  const limb = (parent, x, y, top, lower, r, len) => {
    const hip = new THREE.Group(); hip.position.set(x, y, 0); parent.add(hip);
    part(hip, cap(r, len), top, 0, -len / 2, 0);
    const knee = new THREE.Group(); knee.position.y = -len - r; hip.add(knee);
    part(knee, cap(r * 0.85, len), lower, 0, -len / 2, 0);
    return { hip, knee };
  };
  const legs = [-0.11, 0.11].map(x => limb(root, x, 0.92, look.pants, look.pants, 0.09, 0.34));
  for (const l of legs) part(l.knee, new THREE.BoxGeometry(0.14, 0.09, 0.28), look.shoe, 0, -0.42, -0.06);
  const arms = [-0.3, 0.3].map(x => limb(upper, x, 0.53, look.shirt, look.skin, 0.065, 0.25));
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
    tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); tag.position.y = 2.2; tag.scale.set(1.4, 0.35, 1); root.add(tag);
  }
  return {
    root, setName,
    style(colors) { for (const k in colors) { look[k].color.set(colors[k]); look[k].emissive.set(colors[k]); } },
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
