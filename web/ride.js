// Fahren: Modelle für Mountainbike und E-Scooter und eine kleine Fahrphysik mit Sprüngen und Stürzen
export const RIDES = {
  mtb: { name: 'MTB', accel: 3.2, cruise: 9, brake: 9, max: 22, slope: 8.5, roll: .35, drag: .006, hop: 4.4, turn: 2.4 },
  scooter: { name: 'E-Scooter', accel: 2.6, cruise: 5.6, brake: 6.5, max: 12, slope: 5, roll: .45, drag: .012, hop: 2.6, turn: 2.6 },
};
export function vehicle(THREE, kind) {
  const g = new THREE.Group(), lam = c => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .12 });
  const dark = lam(0x161616), metal = lam(0xaab0b8), paint = lam(kind === 'mtb' ? 0xd9480f : 0x14a39a);
  const tube = (a, b, r, m) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va);
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 7), m); o.position.copy(va).addScaledVector(d, .5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(o); return o; };
  const wheels = [];
  const wheel = (z, r, t) => { const w = new THREE.Group(); w.position.set(0, r, z);
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(r - t, t, 8, 22), dark); tyre.rotation.y = Math.PI / 2; w.add(tyre);
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.012, (r - t) * 2, .012), metal); s.rotation.x = i * Math.PI / 3; w.add(s); }
    g.add(w); wheels.push([w, r]); };
  if (kind === 'mtb') { // vorn ist -z
    wheel(-.62, .37, .055); wheel(.55, .37, .055);
    const bb = [0, .36, .08], head = [0, .86, -.42], seat = [0, .82, .24], rear = [0, .37, .55], front = [0, .37, -.62];
    for (const [a, b] of [[bb, head], [bb, seat], [seat, head], [bb, rear], [seat, rear]]) tube(a, b, .032, paint);
    tube(head, front, .035, metal); tube(head, [0, 1.05, -.38], .022, metal); tube([-.34, 1.05, -.38], [.34, 1.05, -.38], .018, dark);
    tube([0, .82, .24], [0, .93, .27], .02, metal);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(.13, .05, .28), dark); saddle.position.set(0, .94, .27); g.add(saddle);
  } else {
    wheel(-.52, .15, .045); wheel(.46, .15, .045);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(.2, .06, .78), paint); deck.position.set(0, .17, .02); g.add(deck);
    tube([0, .15, -.52], [0, 1.18, -.36], .03, paint); tube([-.26, 1.18, -.36], [.26, 1.18, -.36], .018, dark);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff4c0 })); lamp.position.set(0, 1.05, -.41); g.add(lamp);
  }
  return { group: g, spin(dist) { for (const [w, r] of wheels) w.rotation.x -= dist / r; } };
}
// Ein Schritt Physik. st = { v, y, vy, air, crash }
export function step(st, k, dt, { throttle, slope, ground, offroad }) {
  const push = throttle > .15 ? (st.v < k.cruise ? k.accel * Math.min(1, throttle) : 0) : 0;
  if (!st.air) {
    let a = push + slope * k.slope - (st.v > 0 ? k.roll + k.drag * st.v * st.v + (offroad && st.v > 5 ? 1.2 : 0) : 0);
    if (throttle < -.15) a -= st.v > 0 ? k.brake * Math.min(1, -throttle) : .5;
    st.v += a * dt;
    if (st.v < 0) st.v = throttle < -.6 ? -1.2 : 0; // schieben
    st.v = Math.min(k.max, st.v);
  }
  const fall = st.y + st.vy * dt - 4.9 * dt * dt;
  let impact = 0;
  if (ground >= fall - (st.air ? 0 : .09)) {
    const vg = Math.max(-14, Math.min(9, (ground - st.y) / dt));
    if (st.air) { impact = Math.max(0, -st.vy - 5 - Math.max(0, slope) * st.v); st.air = 0; st.vy = Math.min(0, vg); }
    else st.vy = vg;
    st.y = ground;
  } else { st.y = fall; st.vy -= 9.8 * dt; st.air += dt; }
  return impact;
}
