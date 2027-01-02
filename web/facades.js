// Fassaden und Dächer: je Gebäude eigene Farbe und Stil, Fenster sauber auf jede Wand verteilt
export function facades({ THREE, scene, walls, roofs, glow }) {
  const rnd = n => Math.abs(Math.sin(n * 91.7 + 3.1) * 43758.5453) % 1;
  // Gebäude = Wanddreiecke, die sich Eckpunkte teilen
  const parent = [], ids = new Map(), find = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const vid = i => { const k = `${Math.round(walls[i] * 5)},${Math.round(walls[i + 1] * 5)},${Math.round(walls[i + 2] * 5)}`;
    let v = ids.get(k); if (v === undefined) { v = parent.length; parent.push(v); ids.set(k, v); } return v; };
  const tris = [];
  for (let i = 0; i < walls.length; i += 9) {
    const a = vid(i), b = vid(i + 3), c = vid(i + 6); parent[find(b)] = find(a); parent[find(c)] = find(a); tris.push(a);
  }
  // Wandflächen (gleiche Ebene): Breite, Fußpunkt und Traufhöhe bestimmen
  const faces = new Map(), face = [];
  for (let i = 0, t = 0; i < walls.length; i += 9, t++) {
    const ux = walls[i + 3] - walls[i], uy = walls[i + 4] - walls[i + 1], uz = walls[i + 5] - walls[i + 2];
    const vx = walls[i + 6] - walls[i], vy = walls[i + 7] - walls[i + 1], vz = walls[i + 8] - walls[i + 2];
    let nx = uy * vz - uz * vy, nz = ux * vy - uy * vx; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (nx < -1e-3 || (Math.abs(nx) <= 1e-3 && nz < 0)) { nx = -nx; nz = -nz; }
    const b = find(tris[t]), key = `${b},${Math.round(Math.atan2(nz, nx) * 20)},${Math.round((walls[i] * nx + walls[i + 2] * nz) * 2)}`;
    let f = faces.get(key);
    if (!f) faces.set(key, f = { b, tx: -nz, tz: nx, min: 1e9, max: -1e9, lo: 1e9, ys: [] });
    for (let k = 0; k < 9; k += 3) { const u = walls[i + k] * f.tx + walls[i + k + 2] * f.tz; f.min = Math.min(f.min, u); f.max = Math.max(f.max, u); f.lo = Math.min(f.lo, walls[i + k + 1]); f.ys.push(walls[i + k + 1]); }
    face.push(f);
  }
  for (const f of faces.values()) { const high = f.ys.filter(y => y > f.lo + 2.2); f.eave = high.length ? Math.min(...high) : f.lo; }
  const palette = [0xf3ead7, 0xead9ae, 0xf7f5ef, 0xdcb998, 0xc9d3cd, 0xe9cdbd, 0xf0dfa0, 0xbfc9d6, 0xd8a48a, 0xe6e2d6].map(c => new THREE.Color(c));
  const n = walls.length / 3, col = new Float32Array(n * 3), aF = new Float32Array(n * 4), aS = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    const f = face[v / 3 | 0], s = rnd(f.b % 9973);
    palette[Math.floor(rnd(s * 57) * palette.length)].toArray(col, v * 3);
    aF.set([walls[v * 3] * f.tx + walls[v * 3 + 2] * f.tz - f.min, f.max - f.min, walls[v * 3 + 1] - f.lo, f.eave - f.lo], v * 4);
    aS[v] = s;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(walls, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aF', new THREE.BufferAttribute(aF, 4)); geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.glow = glow;
    sh.vertexShader = 'attribute vec4 aF; attribute float aS; varying vec4 vF; varying float vS;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aF; vS = aS;');
    sh.fragmentShader = `uniform float glow; varying vec4 vF; varying float vS;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float box(vec2 p, vec2 half_) { vec2 d = abs(p) - half_; vec2 w = fwidth(p) + 1e-4; vec2 a = 1.0 - smoothstep(-w, w, d); return a.x * a.y; }
` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  float u = vF.x, W = vF.y, h = vF.z, eave = vF.w, seed = floor(vS * 1000.0 + 0.5) / 1000.0;
  // realistische Fensterachsen: etwa alle 3,4 m, Fenster rund 1,0 x 1,3 m, manche Achse bleibt Wand
  float cols = floor(W / 3.4), cw = W / max(cols, 1.0), ci = floor(clamp(u, 0.0, W - 0.01) / cw), fl = floor(h / 2.8);
  vec2 p = vec2(u - (ci + 0.5) * cw, h - fl * 2.8 - 1.55);
  float used = step(0.22, hash(vec2(ci + floor(seed * 91.0), floor(W * 3.0))));
  float inWall = step(1.0, cols) * used * step(3.0, eave) * step(fl * 2.8 + 2.35, eave + 0.15) * step(0.0, h);
  float ww = 0.47 + 0.08 * fract(seed * 13.0), wh = 0.62 + 0.08 * fract(seed * 29.0);
  float gable = step(eave + 0.3, h) * step(6.0, W) * step(3.0, eave);
  if (gable > 0.5) { p = vec2(u - W * 0.5, h - eave - 1.15); ww = 0.4; wh = 0.48; inWall = 1.0; ci = 99.0; }
  float door = step(fl, 0.5) * step(3.4, W) * step(3.0, eave) * step(fract(seed * 71.0 + W), 0.4) * step(abs(ci - floor(fract(seed * 7.0 + W * 0.13) * cols)), 0.1) * (1.0 - gable);
  vec3 wall = diffuseColor.rgb * (0.94 + 0.12 * hash(floor(vec2(u, h) * 6.0)) * (1.0 - smoothstep(0.05, 0.25, fwidth(u))));
  // Fachwerk in den oberen Stockwerken
  if (fract(seed * 43.0) < 0.2 && h > 2.8) {
    float q = u - ci * cw; if (gable > 0.5) q = fract(u / 1.6) * 1.6;
    float beam = max(1.0 - step(0.09, min(q, abs(cw - q))), 1.0 - step(0.14, mod(h, 2.8)));
    if (mod(ci, 2.0) < 0.5 || cols < 2.0) beam = max(beam, (1.0 - step(0.07, abs(mod(h, 2.8) / 2.8 - q / cw) * 2.4)) * (1.0 - box(p, vec2(ww + 0.1, wh + 0.1))));
    wall = mix(vec3(0.86, 0.82, 0.72), vec3(0.19, 0.09, 0.05), clamp(beam, 0.0, 1.0));
  }
  wall = mix(wall, vec3(0.27, 0.25, 0.23) * (0.85 + 0.3 * hash(floor(vec2(u * 2.0, h * 4.0)))), 1.0 - step(0.55, h)); // Sockel
  wall *= 1.0 - 0.25 * smoothstep(0.5, 0.0, eave - h) * step(h, eave); // Schatten unter der Traufe
  float frame = box(p, vec2(ww + 0.09, wh + 0.09)) * inWall * (1.0 - door);
  float glass = box(p, vec2(ww, wh)) * inWall * (1.0 - door);
  float bars = max(box(p, vec2(0.035, wh)), box(p - vec2(0.0, wh * 0.35), vec2(ww, 0.03)));
  float sill = box(p - vec2(0.0, -wh - 0.15), vec2(ww + 0.16, 0.06)) * inWall * (1.0 - door);
  float shutter = box(vec2(abs(p.x) - ww - 0.34, p.y), vec2(0.2, wh + 0.04)) * inWall * step(fract(seed * 17.0), 0.35) * step(ww + 0.6, cw * 0.5) * (1.0 - door) * (1.0 - gable);
  vec3 shutterCol = fract(seed * 97.0) < 0.5 ? vec3(0.08, 0.2, 0.12) : vec3(0.35, 0.1, 0.07);
  vec3 glassCol = mix(vec3(0.05, 0.07, 0.1), vec3(0.32, 0.43, 0.55), clamp(0.5 + p.y * 0.5 + 0.25 * (hash(vec2(ci, fl) + seed) - 0.5), 0.0, 1.0));
  wall = mix(wall, vec3(0.9, 0.89, 0.85), frame);
  wall = mix(wall, glassCol, glass); wall = mix(wall, vec3(0.88), bars * glass);
  wall = mix(wall, vec3(0.55, 0.52, 0.47), sill);
  wall = mix(wall, shutterCol * (0.8 + 0.4 * step(0.5, fract(p.y * 9.0))), shutter);
  if (door > 0.5) {
    vec2 d = vec2(p.x, h - 1.1);
    wall = mix(wall, vec3(0.72, 0.7, 0.65), box(d, vec2(0.66, 1.16)));
    wall = mix(wall, shutterCol * 0.8 + vec3(0.06, 0.03, 0.01), box(d, vec2(0.52, 1.05)));
    wall = mix(wall, vec3(0.75, 0.65, 0.3), box(d - vec2(0.34, -0.05), vec2(0.05, 0.05)));
  }
  if (eave < 3.0 && W > 3.0 && fract(seed * 7.0 + W * 0.37) < 0.45) { // Garagentor an Schuppen und Garagen
    vec2 d = vec2(u - W * 0.5, h - 1.05);
    wall = mix(wall, vec3(0.5, 0.5, 0.48) * (0.85 + 0.15 * step(0.12, fract(h / 0.45))), box(d, vec2(min(1.25, W * 0.5 - 0.3), 1.05)));
  }
  float lit = glass * step(0.62, hash(vec2(ci * 7.0 + seed * 91.0, fl)));
  diffuseColor.rgb = wall;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0, 0.72, 0.32) * lit * glow * (1.0 - bars);');
  };
  scene.add(new THREE.Mesh(geo, mat));

  // Dächer mit Ziegelreihen
  const rc = [0xa8503c, 0x8f3f30, 0xb5654a, 0x7a4a3c, 0x4f4d4f, 0x9b4a34].map(c => new THREE.Color(c)), roofCol = new Float32Array(roofs.length);
  for (let i = 0; i < roofs.length; i += 9) {
    const s = rnd(Math.round((roofs[i] + roofs[i + 3] + roofs[i + 6]) / 36) * 12.9 + Math.round((roofs[i + 2] + roofs[i + 5] + roofs[i + 8]) / 36) * 78.2);
    for (let k = 0; k < 9; k += 3) rc[Math.floor(s * rc.length)].toArray(roofCol, i + k);
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(roofs, 3)); rg.setAttribute('color', new THREE.BufferAttribute(roofCol, 3)); rg.computeVertexNormals();
  const rm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  rm.onBeforeCompile = sh => {
    sh.uniforms.snow = snow;
    sh.vertexShader = 'varying vec3 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    sh.fragmentShader = 'uniform float snow; varying vec3 vP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float near = 1.0 - smoothstep(0.04, 0.16, fwidth(vP.y));
  float row = fract(vP.y / 0.28), tile = fract((vP.x + vP.z) / 0.3 + step(0.5, fract(vP.y / 0.56)) * 0.5);
  diffuseColor.rgb *= 1.0 - near * (0.3 * step(row, 0.18) + 0.14 * step(tile, 0.12));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.98), snow * 0.8);`);
  };
  scene.add(new THREE.Mesh(rg, rm));
}

// feines Korn für Boden und Straßen, damit es aus der Nähe nicht verschwimmt
export const snow = { value: 0 };
export function grain(material, strength, cover = 0.85) {
  material.onBeforeCompile = sh => {
    sh.uniforms.snow = snow;
    sh.vertexShader = 'varying vec3 vG;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = position;');
    sh.fragmentShader = `uniform float snow; varying vec3 vG;
float gh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float gf = 1.0 - smoothstep(0.03, 0.25, fwidth(vG.x) + fwidth(vG.z));
  diffuseColor.rgb *= 1.0 + gf * ${strength.toFixed(2)} * (gn(vG.xz * 9.0) + gn(vG.xz * 2.3) - 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.97), snow * ${cover.toFixed(2)} * (0.9 + 0.2 * gn(vG.xz * 0.15)));`);
  };
  material.customProgramCacheKey = () => 'grain' + strength + '/' + cover;
  return material;
}
