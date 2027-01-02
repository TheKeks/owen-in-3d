import { tex } from './textures.js';
// Scharfer Boden: 25-cm-Luftbildkacheln um die Figur, dazu Grashalme auf grünen Flächen
const T = 256;
export function createBoden({ THREE, scene, material, map, ground, built, key, mobile }) {
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const uni = { t0: { value: blank }, t1: { value: blank }, t2: { value: blank }, t3: { value: blank }, rect: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, here: { value: new THREE.Vector2() } };
  const before = material.onBeforeCompile, cache = material.customProgramCacheKey;
  material.onBeforeCompile = (sh, r) => {
    before(sh, r); Object.assign(sh.uniforms, uni, { tGras: tex(THREE, 'gras'), tErde: tex(THREE, 'erde') });
    const s = i => `{ vec2 q = vec2(vG.x - rect[${i}].x, -vG.z - rect[${i}].y) / ${T}.0; if (q.x >= 0.0 && q.y >= 0.0 && q.x < 1.0 && q.y < 1.0) sharp = vec4(textureGrad(t${i}, clamp(q, 0.0006, 0.9994), gx, gy).rgb, rect[${i}].z); }`;
    sh.fragmentShader = 'uniform sampler2D t0, t1, t2, t3, tGras, tErde; uniform vec4 rect[4]; uniform vec2 here;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  vec2 gx = dFdx(vec2(vG.x, -vG.z)) / ${T}.0, gy = dFdy(vec2(vG.x, -vG.z)) / ${T}.0; vec4 sharp = vec4(0.0);
  ${[0, 1, 2, 3].map(s).join('\n  ')}
  diffuseColor.rgb = mix(diffuseColor.rgb, sharp.rgb, sharp.a * (1.0 - smoothstep(85.0, 125.0, distance(vG.xz, here))));
  diffuseColor.rgb = pow(diffuseColor.rgb, vec3(0.88)) * 1.25; float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = max(mix(vec3(lum), diffuseColor.rgb, 1.35), 0.0);
  float close = 1.0 - smoothstep(0.01, 0.09, fwidth(vG.x) + fwidth(vG.z)), leaf = smoothstep(0.0, 0.03, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
  vec2 tp = vG.xz / 2.2; vec3 gG = det(tGras, tp) * det(tGras, tp.yx * 0.31 + 0.2), gE = det(tErde, tp * 0.8); float clod = gn(vG.xz * 1.7);
  vec3 dd = mix(gE, gG, leaf); float show = 1.0 - smoothstep(0.05, 0.5, fwidth(vG.x) + fwidth(vG.z));
  diffuseColor.rgb *= mix(vec3(1.0), dd * (0.85 + 0.3 * clod), show); gBump = close * mix(0.03, 0.05, leaf) * dd.g;`);
  };
  material.customProgramCacheKey = () => cache.call(material) + 'boden';
  material.needsUpdate = true;

  const index = new Set(), slots = [0, 1, 2, 3].map(() => ({ id: null, img: null })), loader = new THREE.TextureLoader();
  fetch('data/boden/index.json').then(r => r.ok ? r.json() : []).then(l => l.forEach(k => index.add(k))).catch(() => {});
  const tiles = (x, n) => {
    const i = Math.round(x / T), j = Math.round(n / T), want = [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]].filter(([a, b]) => index.has(`${a}_${b}`)).map(k => k.join('_'));
    for (const id of want) {
      if (slots.some(s => s.id === id)) continue;
      const k = slots.findIndex(s => !want.includes(s.id)), s = slots[k]; if (k < 0) break;
      const [a, b] = id.split('_').map(Number), old = uni['t' + k].value;
      s.id = id; s.img = null; uni.rect.value[k].set(a * T, b * T, 0, 0); uni['t' + k].value = blank; if (old !== blank) old.dispose();
      loader.load(`data/boden/${id}.jpg`, tex => {
        if (s.id !== id) { tex.dispose(); return; }
        tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = mobile ? 4 : 8; uni['t' + k].value = tex; s.img = tex.image; s.a = a * T; s.b = b * T; uni.rect.value[k].z = 0.01; last = null;
      }, undefined, () => { if (s.id === id) s.id = null; });
    }
  };

  // Gras: nicht auf Wegen, Wasser und Häusern, nur wo das Luftbild grün ist
  const G = 2000, paved = new Uint8Array(G * G), W = { primary: 9.5, secondary: 9, tertiary: 8.5, residential: 7.6, unclassified: 6.5, service: 4, track: 3, footway: 2.6, path: 1.6, steps: 2.4 };
  for (const [list, wide] of [[map.roads, 0], [map.water, 5], [map.rails || [], 5]]) for (const w of list) { const h = (wide || W[w.t] || 3) / 2 + .5;
    for (let i = 1; i < w.p.length; i++) { const [a, c] = w.p[i - 1], [e, f] = w.p[i], l = Math.ceil(Math.hypot(e - a, f - c));
      for (let s = 0; s <= l; s++) { const x = a + (e - a) * s / (l || 1), n = c + (f - c) * s / (l || 1);
        for (let p = -h; p <= h; p += 1.5) for (let q = -h; q <= h; q += 1.5) { const u = (x + p) / 2 | 0, v = (n + q) / 2 | 0; if (u >= 0 && v >= 0 && u < G && v < G) paved[v * G + u] = 1; } } } }
  const R = mobile ? 15 : 26, step = mobile ? .46 : .4, max = Math.ceil(Math.PI * R * R / step / step), pos = [], nor = [], col = [];
  for (let b = 0; b < 9; b++) { const a = b * 2.4, r = .06 + (b % 3) * .06, x = Math.cos(a) * r, z = Math.sin(a) * r, dx = Math.cos(a + 1.3) * .03, dz = Math.sin(a + 1.3) * .03, h = .15 + (b * 7 % 5) * .03;
    pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x * 1.9, h, z * 1.9); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); col.push(.55, .55, .55, .55, .55, .55, 1.25, 1.25, 1.1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const blade = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  blade.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; // Halme von beiden Seiten gleich hell
  const grass = new THREE.InstancedMesh(geo, blade, max); grass.frustumCulled = false; grass.receiveShadow = true; grass.count = 0;
  grass.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); scene.add(grass);
  const P = 64, cv = document.createElement('canvas'); cv.width = cv.height = P; const cx = cv.getContext('2d', { willReadFrequently: true }), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), c3 = new THREE.Color();
  const rnd = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const grow = (x, n) => {
    cx.clearRect(0, 0, P, P); // 64 x 64 m um die Figur, 1 m je Pixel
    for (const s of slots) if (s.img) { const k = s.img.width / T; cx.drawImage(s.img, s.a - (x - P / 2), (n + P / 2) - (s.b + T), T, T); }
    const d = cx.getImageData(0, 0, P, P).data; let c = 0;
    const i0 = Math.floor((x - R) / step), j0 = Math.floor((n - R) / step), k = Math.ceil(2 * R / step);
    for (let i = i0; i <= i0 + k; i++) for (let j = j0; j <= j0 + k && c < max; j++) {
      const gx = (i + rnd(i, j)) * step, gn = (j + rnd(j, i + 7)) * step, dist = Math.hypot(gx - x, gn - n); if (dist > R) continue;
      const px = ((n + P / 2 - gn) | 0) * P + ((gx - x + P / 2) | 0), r = d[px * 4], g = d[px * 4 + 1], b = d[px * 4 + 2];
      if (!d[px * 4 + 3] || g < r * 1.06 || g < b * 1.12 || g < 45) continue;
      if (paved[((gn / 2) | 0) * G + ((gx / 2) | 0)] || built.has(key(gx, -gn))) continue;
      const h = (.75 + rnd(i + 3, j) * .8) * Math.min(1, (R - dist) / 4);
      m.compose(v3.set(gx, ground(gx, -gn) - .01, -gn), q.setFromAxisAngle(up, rnd(i, j + 3) * 6.3), s3.set(h * 1.2, h, h * 1.2)); grass.setMatrixAt(c, m);
      c3.setRGB(r / 255 * .9, g / 255 * 1.25, b / 255 * .7, THREE.SRGBColorSpace).multiplyScalar(1.15); grass.setColorAt(c++, c3);
    }
    grass.count = c; grass.instanceMatrix.needsUpdate = grass.instanceColor.needsUpdate = true;
  };
  let last = null, lastTile = null;
  return {
    update(at, high, green = true, dt = 0.016) {
      const n = -at.z; uni.here.value.set(at.x, at.z);
      for (const r of uni.rect.value) if (r.z > 0 && r.z < 1) r.z = Math.min(1, r.z + dt * 2);
      if (index.size && (!lastTile || Math.hypot(at.x - lastTile[0], n - lastTile[1]) > 10)) { lastTile = [at.x, n]; tiles(at.x, n); }
      grass.visible = high < 25 && green;
      if (grass.visible && (!last || Math.hypot(at.x - last[0], n - last[1]) > 3)) { last = [at.x, n]; grow(at.x, n); }
    }, grass,
  };
}
