import { tex, DET, SLOPE_UV, addRelief } from './textures.js';
// Fassaden und Dächer: je Gebäude eigene Farbe und Stil, Fenster sauber auf jede Wand verteilt
export function facades({ THREE, scene, walls, roofs, glow, styles = [], roofColors }) {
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
    if (!f) faces.set(key, f = { b, nx, nz, d: walls[i] * nx + walls[i + 2] * nz, tx: -nz, tz: nx, min: 1e9, max: -1e9, lo: 1e9, ys: [] });
    for (let k = 0; k < 9; k += 3) { const u = walls[i + k] * f.tx + walls[i + k + 2] * f.tz; f.min = Math.min(f.min, u); f.max = Math.max(f.max, u); f.lo = Math.min(f.lo, walls[i + k + 1]); f.ys.push(walls[i + k + 1]); }
    face.push(f);
  }
  for (const f of faces.values()) { const high = f.ys.filter(y => y > f.lo + 2.2); f.eave = high.length ? Math.min(...high) : f.lo; }
  // nachgebaute Häuser: das kleinste Gebäude, in oder neben dem der Adresspunkt liegt
  const boxes = new Map();
  for (const f of faces.values()) { const o = boxes.get(f.b) || boxes.set(f.b, { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, h: 0 }).get(f.b);
    for (const u of [f.min, f.max]) { const x = f.nx * f.d + f.tx * u, z = f.nz * f.d + f.tz * u; o.x0 = Math.min(o.x0, x); o.x1 = Math.max(o.x1, x); o.z0 = Math.min(o.z0, z); o.z1 = Math.max(o.z1, z); } o.h = Math.max(o.h, f.eave - f.lo); }
  const styled = new Map();
  for (const s of styles) { const [x, z] = [s.p[0], -s.p[1]]; let best = null;
    for (const [b, o] of boxes) { const d = Math.max(o.x0 - x, x - o.x1, o.z0 - z, z - o.z1, 0), c = Math.hypot((o.x0 + o.x1) / 2 - x, (o.z0 + o.z1) / 2 - z); if ((s.kind && s.kind !== 'haus' && c > 3.2) || d > (s.kind && s.kind !== 'haus' ? 1 : 6) || ((!s.kind || s.kind === 'haus') && o.h < 2.5) || (s.kind && s.kind !== 'haus' && styled.has(b))) continue; const q = d * 3 + c; if (!best || q < best[0]) best = [q, b, o]; }
    if (best) { styled.set(best[1], s); s.box = best[2]; } }
  for (const f of faces.values()) f.style = styled.get(f.b);
  const C = new THREE.Color();
  const palette = [0xf3ead7, 0xead9ae, 0xf7f5ef, 0xdcb998, 0xc9d3cd, 0xe9cdbd, 0xf0dfa0, 0xbfc9d6, 0xd8a48a, 0xe6e2d6].map(c => new THREE.Color(c));
  const n = walls.length / 3, col = new Float32Array(n * 3), aF = new Float32Array(n * 4), aS = new Float32Array(n), aLow = new Float32Array(n * 4), aTim = new Float32Array(n * 4), aShu = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    const f = face[v / 3 | 0], s = rnd(f.b % 9973);
    palette[Math.floor(rnd(s * 57) * palette.length)].toArray(col, v * 3);
    const k = f.style?.floor ? 2.8 / f.style.floor : 1, lo = f.style?.top && f.eave - f.lo > 3 ? f.eave - f.style.top : f.lo; // floor = Stockwerkshöhe, top = Fassadenhöhe ab Traufe
    aF.set([walls[v * 3] * f.tx + walls[v * 3 + 2] * f.tz - f.min, f.max - f.min, (walls[v * 3 + 1] - lo) * k, (f.eave - lo) * k], v * 4);
    aS[v] = s; const y = f.style; // w: unter aLow.w die Sockelfarbe, ab aTim.w Fachwerk, aShu.w Fensterabstand (0 = gewürfelt, negativ = ohne Läden)
    if (y) {
      C.set(y.wall).toArray(col, v * 3);
      if (y.low) { C.set(y.low[0]).toArray(aLow, v * 4); aLow[v * 4 + 3] = y.low[1]; }
      if (y.timber) { C.set(y.timber[0]).toArray(aTim, v * 4); aTim[v * 4 + 3] = y.timber[1]; } else aTim[v * 4 + 3] = { garage: -3, wood: -2, scheune: -4, haus: 98 }[y.kind] || 99;
      if (y.shutter != null) C.set(y.shutter).toArray(aShu, v * 4); aShu[v * 4 + 3] = (y.shutter != null ? 1 : -1) * y.axis;
    } else if (Math.hypot(walls[v * 3] - 2285, walls[v * 3 + 2] + 1690) > 300 && rnd(s * 77) > .06) aTim[v * 4 + 3] = -9; // außerhalb des alten Kerns kaum Fachwerk
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(walls, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aF', new THREE.BufferAttribute(aF, 4)); geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  geo.setAttribute('aLow', new THREE.BufferAttribute(aLow, 4)); geo.setAttribute('aTim', new THREE.BufferAttribute(aTim, 4)); geo.setAttribute('aShu', new THREE.BufferAttribute(aShu, 4));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.glow = glow; sh.uniforms.tPutz = tex(THREE, 'putz'); sh.uniforms.tHolz = tex(THREE, 'holz'); sh.uniforms.tStein = tex(THREE, 'bruchstein');
    sh.vertexShader = 'attribute vec4 aF, aLow, aTim, aShu; attribute float aS; varying vec4 vF, vLow, vTim, vShu; varying float vS;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aF; vS = aS; vLow = aLow; vTim = aTim; vShu = aShu;');
    sh.fragmentShader = `${DET}uniform sampler2D tPutz, tHolz, tStein; uniform float glow; varying vec4 vF, vLow, vTim, vShu; varying float vS;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float box(vec2 p, vec2 half_) { vec2 d = abs(p) - half_; vec2 w = fwidth(p) + 1e-4; vec2 a = 1.0 - smoothstep(-w, w, d); return a.x * a.y; }
` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  float u = vF.x, W = vF.y, h = vF.z, eave = vF.w, seed = floor(vS * 1000.0 + 0.5) / 1000.0;
  // realistische Fensterachsen: etwa alle 3,4 m, Fenster rund 1,0 x 1,3 m, manche Achse bleibt Wand
  bool own = vShu.w != 0.0;
  float cols = floor(W / (own ? abs(vShu.w) : 3.4)), cw = W / max(cols, 1.0), ci = floor(clamp(u, 0.0, W - 0.01) / cw), fl = floor(h / 2.8);
  vec2 p = vec2(u - (ci + 0.5) * cw, h - fl * 2.8 - 1.55);
  float used = own ? 1.0 : step(0.22, hash(vec2(ci + floor(seed * 91.0), floor(W * 3.0))));
  float inWall = step(1.0, cols) * used * step(3.0, eave) * step(fl * 2.8 + 2.35, eave + 0.15) * step(0.0, h);
  float ww = 0.47 + 0.08 * fract(seed * 13.0), wh = 0.62 + 0.08 * fract(seed * 29.0);
  float gable = step(eave + 0.3, h) * step(6.0, W) * step(3.0, eave);
  if (abs(vShu.w) > 50.0) gable = 0.0; // Scheunen, Schuppen, Garagen ohne Giebelfenster
  if (gable > 0.5) { p = vec2(u - W * 0.5, h - eave - 1.15); ww = 0.4; wh = 0.48; inWall = 1.0; ci = 99.0; }
  float door = step(fl, 0.5) * step(3.4, W) * step(3.0, eave) * step(fract(seed * 71.0 + W), 0.4) * step(abs(ci - floor(fract(seed * 7.0 + W * 0.13) * cols)), 0.1) * (1.0 - gable) * step(0.5, abs(vTim.w - 98.0)); // 98: Haustür kommt aus strassen.js
  vec2 pu = vec2(u + floor(seed * 50.0) * 0.37, h); vec3 dPutz = det(tPutz, pu / 2.3), dHolz = det(tHolz, pu / 1.1); float nearW = fine(pu / 2.3);
  vec3 wall = (h < vLow.w ? vLow.rgb : diffuseColor.rgb) * mix(vec3(1.0), dPutz * dPutz, 0.85) * (0.97 + 0.06 * hash(floor(vec2(u, h) * 90.0)) * nearW);
  gBump = nearW * (0.010 * dPutz.g * dPutz.g + 0.0012 * hash(floor(vec2(u, h) * 90.0)));
  wall *= 1.0 - 0.16 * smoothstep(1.3, 0.3, h) * (0.5 + 0.5 * dPutz.r); // Spritzwasser und Schmutz unten
  // Fachwerk in den oberen Stockwerken
  float tFrom = own ? vTim.w : (vTim.w > -8.0 && fract(seed * 43.0) < 0.24 ? 2.8 : 99.0);
  if (tFrom > 0.0 && h > tFrom) { // Schwelle, Ständer, Riegel in Brüstungs- und Sturzhöhe, Streben
    float fh = mod(h, 2.8), q = u - ci * cw, e = min(q, abs(cw - q)), side = abs(p.x) - ww - 0.16;
    if (gable > 0.5) { q = mod(u - W * 0.5 + 0.8, 1.6); e = min(q, 1.6 - q); side = 1.0; }
    float aa = fwidth(u) + 1e-3, ah = fwidth(h) + 1e-3;
    float beam = 1.0 - smoothstep(0.09, 0.09 + aa, e);
    beam = max(beam, 1.0 - smoothstep(0.13, 0.13 + ah, min(fh, 2.8 - fh)));
    beam = max(beam, 1.0 - smoothstep(0.065, 0.065 + ah, abs(fh - 0.78)));
    beam = max(beam, (1.0 - smoothstep(0.06, 0.06 + ah, abs(fh - 2.28))) * step(gable, 0.5));
    if (gable < 0.5) beam = max(beam, 1.0 - smoothstep(0.07, 0.07 + aa, abs(side)));
    float edge = min(u, W - u); // Streben an den Hausecken und in jeder dritten Achse
    if (edge < 1.3 || (gable > 0.5 && mod(floor((u - W * 0.5 + 0.8) / 1.6), 3.0) < 0.5)) { float k = edge < 1.3 ? edge / 1.2 : q / 1.6; beam = max(beam, 1.0 - smoothstep(0.075, 0.075 + aa, abs(k - fh / 2.8) * 1.2)); }
    wall = mix(own ? wall : vec3(0.86, 0.82, 0.72), (own ? vTim.rgb : vec3(0.19, 0.09, 0.05)) * mix(vec3(1.0), det(tHolz, pu.yx / 1.3), 0.9), clamp(beam, 0.0, 1.0)); gBump = mix(gBump, 0.012 * nearW, clamp(beam, 0.0, 1.0));
  }
  wall = mix(wall, (own ? vec3(0.42, 0.39, 0.34) : vec3(0.27, 0.25, 0.23)) * det(tStein, pu / 1.7), 1.0 - step(0.55, h)); // Sockel
  wall *= 1.0 - 0.25 * smoothstep(0.5, 0.0, eave - h) * step(h, eave); // Schatten unter der Traufe
  float frame = box(p, vec2(ww + 0.09, wh + 0.09)) * inWall * (1.0 - door);
  float glass = box(p, vec2(ww, wh)) * inWall * (1.0 - door);
  float bars = max(box(p, vec2(0.035, wh)), box(p - vec2(0.0, wh * 0.35), vec2(ww, 0.03)));
  float sill = box(p - vec2(0.0, -wh - 0.15), vec2(ww + 0.16, 0.06)) * inWall * (1.0 - door);
  float shutter = box(vec2(abs(p.x) - ww - 0.34, p.y), vec2(0.2, wh + 0.04)) * inWall * (own ? step(0.0, vShu.w) : step(fract(seed * 17.0), 0.35)) * step(ww + 0.6, cw * 0.5) * (1.0 - door) * (1.0 - gable);
  vec3 shutterCol = own && vShu.w > 0.0 ? vShu.rgb : fract(seed * 97.0) < 0.5 ? vec3(0.08, 0.2, 0.12) : vec3(0.35, 0.1, 0.07);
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
  if (own && abs(vTim.w + 4.0) < 0.3) { // Scheune: unten verputzt mit Brettertor, oben verschalt
    vec3 brett = vec3(0.30, 0.20, 0.13) * (0.75 + 0.5 * fract(seed * 31.0)) * dHolz * (0.88 + 0.24 * hash(vec2(floor(u / 0.17), 5.0)));
    float tor = W > 6.0 && fract(seed * 7.0 + W * 0.37) < 0.5 ? box(vec2(u - W * 0.5, h - 1.6), vec2(1.55, 1.6)) : 0.0, holz = max(step(3.6, h), tor);
    wall = mix(wall, brett * (1.0 - 0.6 * tor * step(abs(u - W * 0.5), 0.03)), holz); gBump = mix(gBump, 0.02 * dHolz.g * nearW, holz);
  }
  if (own && abs(vTim.w + 2.0) < 0.3) { float pl = fract(u / 0.16); wall = diffuseColor.rgb * dHolz * (0.9 + 0.2 * hash(vec2(floor(u / 0.14), 3.0))); gBump = 0.02 * dHolz.g * nearW; } // Holzschalung
  if (eave < 3.6 && W > 2.4 && W < 7.5 && own && abs(vTim.w + 3.0) < 0.3) { vec2 d = vec2(u - W * 0.5, h - 1.05); wall = mix(wall, vec3(0.62, 0.63, 0.62) * (0.85 + 0.15 * step(0.1, fract(h / 0.5))), box(d, vec2(min(1.3, W * 0.5 - 0.25), 1.05))); }
  if (!own && eave < 3.0 && W > 3.0 && fract(seed * 7.0 + W * 0.37) < 0.45) { // Garagentor an Schuppen und Garagen
    vec2 d = vec2(u - W * 0.5, h - 1.05);
    wall = mix(wall, vec3(0.5, 0.5, 0.48) * (0.85 + 0.15 * step(0.12, fract(h / 0.45))), box(d, vec2(min(1.25, W * 0.5 - 0.3), 1.05)));
  }
  gBump *= 1.0 - glass; gBump += 0.03 * max(frame - glass, shutter) * nearW;
  float lit = glass * step(0.62, hash(vec2(ci * 7.0 + seed * 91.0, fl)));
  diffuseColor.rgb = wall;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = relief(-vViewPosition, normal, gBump);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0, 0.72, 0.32) * lit * glow * (1.0 - bars);');
  };
  scene.add(new THREE.Mesh(geo, mat));

  // Dächer mit Ziegelreihen
  const rc = [0xa8503c, 0x8f3f30, 0xb5654a, 0x7a4a3c, 0x4f4d4f, 0x9b4a34].map(c => new THREE.Color(c)), roofCol = new Float32Array(roofs.length);
  for (let i = 0; i < roofs.length; i += 9) {
    const s = rnd(Math.round((roofs[i] + roofs[i + 3] + roofs[i + 6]) / 36) * 12.9 + Math.round((roofs[i + 2] + roofs[i + 5] + roofs[i + 8]) / 36) * 78.2);
    const mx = (roofs[i] + roofs[i + 3] + roofs[i + 6]) / 3, mz = (roofs[i + 2] + roofs[i + 5] + roofs[i + 8]) / 3;
    const y = styles.find(q => q.box && mx > q.box.x0 - .5 && mx < q.box.x1 + .5 && mz > q.box.z0 - .5 && mz < q.box.z1 + .5);
    if (y?.roof != null) { C.set(y.roof); y.ridge = Math.max(y.ridge || 0, roofs[i + 1], roofs[i + 4], roofs[i + 7]); }
    else if (roofColors?.(roofs, i)) { // echte Dachfarbe aus dem Luftbild, Dunst herausgerechnet
      const [r, g, b] = roofColors(roofs, i), l = (r + g + b) / 3, f = v => Math.max(18, Math.min(215, (l + (v - l) * 1.9) * .86 - 12)) / 255;
      C.setRGB(f(r), f(g), f(b), THREE.SRGBColorSpace);
    } else C.copy(rc[Math.floor(s * rc.length)]);
    for (let k = 0; k < 9; k += 3) C.toArray(roofCol, i + k);
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(roofs, 3)); rg.setAttribute('color', new THREE.BufferAttribute(roofCol, 3)); rg.computeVertexNormals();
  const rm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  rm.onBeforeCompile = sh => {
    sh.uniforms.snow = snow;
    sh.uniforms.tZ = tex(THREE, 'ziegel'); sh.uniforms.tB = tex(THREE, 'biber'); sh.uniforms.tK = tex(THREE, 'kies');
    sh.vertexShader = 'varying vec2 vR; varying float vFlat;\n' + SLOPE_UV + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = slopeUV(position, normal); vFlat = length(normal.xz);');
    sh.fragmentShader = 'uniform float snow; uniform sampler2D tZ, tB, tK; varying vec2 vR; varying float vFlat;\n' + DET + addRelief(sh.fragmentShader).replace('#include <color_fragment>', `#include <color_fragment>
  float kind = fract(dot(vColor.rgb, vec3(91.7, 47.3, 23.1))), keep = fine(vR / 2.1);
  vec3 d = vFlat < 0.1 ? det(tK, vR / 2.0) : kind < 0.35 ? det(tB, vR / 2.6) : det(tZ, vR / vec2(2.2, 2.05));
  diffuseColor.rgb *= mix(vec3(1.0), d, 0.95); gBump = keep * 0.05 * d.g;
  diffuseColor.rgb *= 0.9 + 0.2 * texture2D(tK, vR / 37.0).r; // Wetterflecken
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.98), snow * 0.8);`);
  };
  scene.add(new THREE.Mesh(rg, rm));
  faces.roofCol = roofCol; faces.roofMat = rm;
  return faces;
}

// feines Korn für Boden und Straßen, damit es aus der Nähe nicht verschwimmt
export const snow = { value: 0 };
export function grain(material, strength, cover = 0.85, photo = null, size = 2, THREE = null) { // photo: Textur aus data/tex, size: Kantenlänge in Metern
  material.onBeforeCompile = sh => {
    sh.uniforms.snow = snow; if (photo) sh.uniforms.tD = tex(THREE, photo);
    sh.vertexShader = 'varying vec3 vG;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = position;');
    sh.fragmentShader = `uniform float snow; varying vec3 vG;${photo ? 'uniform sampler2D tD;' : ''}${DET}
float gh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }
` + addRelief(sh.fragmentShader).replace('#include <color_fragment>', `#include <color_fragment>
  float gf = 1.0 - smoothstep(0.03, 0.25, fwidth(vG.x) + fwidth(vG.z));
  ${photo ? `vec2 gp = vG.xz / ${size.toFixed(2)}; vec3 gd = det(tD, gp); diffuseColor.rgb *= mix(vec3(1.0), gd * mix(vec3(1.0), det(tD, gp.yx * 0.23 + 0.31), 0.5), 0.95); gBump = fine(gp) * ${(size * .012).toFixed(4)} * gd.g;
  diffuseColor.rgb *= 0.9 + 0.2 * gn(vG.xz * 0.35);` : `diffuseColor.rgb *= 1.0 + gf * ${strength.toFixed(2)} * (gn(vG.xz * 9.0) + gn(vG.xz * 2.3) - 1.0);`}
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.97), snow * ${cover.toFixed(2)} * (0.9 + 0.2 * gn(vG.xz * 0.15)));`);
  };
  material.customProgramCacheKey = () => 'grain' + strength + '/' + cover + '/' + photo + size;
  return material;
}
