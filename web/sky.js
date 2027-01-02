// echte Uhrzeit (Owen) und aktuelles Wetter
export function createSky({ THREE, scene, camera, sun, amb, glow, clouds, info, snow, season }) {
  const LAT = 48.59 * Math.PI / 180;
  const berlin = () => { const p = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    return +p.find(x => x.type === 'hour').value % 24 + +p.find(x => x.type === 'minute').value / 60; };
  let manual = null, weather = null, drops = null, chosen = null, chosenSeason = null;
  const PRESETS = { klar: { cloud_cover: 5 }, wolken: { cloud_cover: 85 }, nebel: { cloud_cover: 90, fog: true }, regen: { cloud_cover: 100, precipitation: 2 }, schnee: { cloud_cover: 95, snowfall: 1, cover: true } };
  const eff = () => chosen ? PRESETS[chosen] : weather;
  const seasonNow = () => { const m = +new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', month: 'numeric' }).format(new Date()); return ['winter', 'fruehling', 'sommer', 'herbst'][Math.floor((m % 12) / 3)]; };
  function fall() { // Regen oder Schneeflocken passend zum Wetter, dazu Nebel und Schneedecke
    const w = eff();
    if (drops) { scene.remove(drops.p); drops = null; }
    if (w && (w.precipitation > 0 || w.snowfall > 0)) drops = precipitation(w.snowfall > 0);
    scene.fog.near = w?.fog ? 10 : 600; scene.fog.far = w?.fog ? 240 : 3500;
    const name = chosenSeason || seasonNow();
    season(name); snow.value = w?.cover || (!chosen && w?.snowfall > 0) ? 1 : 0;
  }
  function apply() {
    const now = new Date(), utc = now.getUTCHours() + now.getUTCMinutes() / 60, clock = berlin(), t = manual ?? clock;
    const day = chosenSeason ? { fruehling: 105, sommer: 182, herbst: 288, winter: 15 }[chosenSeason] : (now - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5;
    const dec = -23.44 * Math.PI / 180 * Math.cos(2 * Math.PI * (day + 10) / 365);
    const solar = t - (clock - utc) + 9.45 / 15, H = (solar - 12) * Math.PI / 12;
    const el = Math.asin(Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H)) * 180 / Math.PI;
    const k = THREE.MathUtils.clamp((el + 6) / 20, 0, 1), dusk = Math.max(0, 1 - Math.abs(el) / 7), grey = eff() ? eff().cloud_cover / 100 : 0;
    glow.value = THREE.MathUtils.clamp((5 - el) / 9, 0, 1);
    sun.position.set(-Math.sin(H), Math.max(0.12, Math.sin(el * Math.PI / 180)), Math.cos(H));
    sun.intensity = 2.1 * k * (1 - 0.5 * grey); amb.intensity = 0.55 + 0.75 * k + 0.2 * grey * k;
    sun.color.setRGB(1, 1 - 0.3 * dusk, 1 - 0.55 * dusk);
    scene.background.setHSL(0.59, 0.55 * (1 - 0.75 * grey), 0.07 + 0.68 * k);
    if (dusk > 0) scene.background.lerp(new THREE.Color(0xe58a55), dusk * 0.45 * (1 - grey));
    scene.fog.color.copy(scene.background);
    clouds.color.setScalar(0.18 + 0.82 * k - 0.25 * grey * k); clouds.opacity = 0.25 + 0.65 * grey;
    const hh = String(Math.floor(clock)).padStart(2, '0'), mm = String(Math.round((clock % 1) * 60) % 60).padStart(2, '0');
    info.textContent = `🕒 ${hh}:${mm} Uhr` + (weather && !chosen ? ` · ${Math.round(weather.temperature_2m)} °C` : '');
  }
  function precipitation(snow) {
    const n = 1500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i += 3) pos.set([Math.random() * 60 - 30, Math.random() * 30, Math.random() * 60 - 30], i);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color: snow ? 0xffffff : 0x9fb8d8, size: snow ? 0.16 : 0.07, transparent: true, opacity: 0.8 }));
    p.frustumCulled = false; scene.add(p); return { p, speed: snow ? 2 : 14 };
  }
  async function load() {
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=48.587&longitude=9.45&current=temperature_2m,precipitation,snowfall,cloud_cover');
      weather = (await r.json()).current;
    } catch {}
    fall(); apply();
  }
  fall(); apply(); load(); setInterval(apply, 30000); setInterval(load, 900000);
  return {
    get hour() { return manual ?? berlin(); },
    get wet() { return !!drops; },
    set(t) { manual = t; apply(); },
    weather(name) { chosen = name; fall(); apply(); },
    season(name) { chosenSeason = name; fall(); apply(); },
    update(dt) {
      if (!drops) return;
      const a = drops.p.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { let y = a.getY(i) - drops.speed * dt; if (y < 0) y += 30; a.setY(i, y); }
      a.needsUpdate = true; drops.p.position.set(camera.position.x, camera.position.y - 12, camera.position.z);
    },
  };
}
