// Grafik: Schatten um die Figur, Himmelsverlauf, runde Baumkronen in der Nähe
export function createGfx({ THREE, scene, renderer, sun, mobile, trees, crown, crownMat, terrainMat }) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const R = mobile ? 70 : 130, size = mobile ? 1024 : 2048;
  sun.castShadow = true; sun.shadow.mapSize.set(size, size);
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 700 });
  sun.shadow.bias = -0.0007; sun.shadow.normalBias = 0.07;
  scene.add(sun.target);

  // Himmel: oben tiefer blau, am Horizont so hell wie der Dunst
  const uni = { low: { value: new THREE.Color() }, high: { value: new THREE.Color() } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({
    uniforms: uni, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: 'uniform vec3 low, high; varying float h; void main(){ gl_FragColor = vec4(mix(low, high, pow(clamp(h, 0.0, 1.0), 0.6)), 1.0);\n#include <colorspace_fragment>\n}' }));
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);

  // Kronen direkt vor der Kamera ausblenden, sonst sieht man die Figur nicht
  crownMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  if (vViewPosition.z < 7.0 && vViewPosition.z < 3.0 + 4.0 * fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453)) discard;'); };

  // runde Kronen: mehrere Kugeln je Baum, nur für die nächsten Bäume
  const blobs = [[0, 0, 0, 0.82], [0.48, -0.18, 0.12, 0.55], [-0.45, -0.1, -0.2, 0.58], [0.05, 0.5, -0.1, 0.55], [-0.1, -0.15, 0.5, 0.52], [0.12, 0.05, -0.5, 0.5]];
  const pos = [], nor = [];
  for (const [x, y, z, r] of blobs) {
    const g = new THREE.IcosahedronGeometry(1, mobile ? 1 : 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i), b = p.getY(i), c = p.getZ(i), q = 1 + 0.16 * Math.sin(a * 11 + x * 7) * Math.sin(b * 13 + z * 5) * Math.sin(c * 9);
      pos.push(x + a * r * q, y + b * r * q, z + c * r * q);
      const nx = a + x * 0.7, ny = b + y * 0.7 + 0.25, nz = c + z * 0.7, l = Math.hypot(nx, ny, nz); nor.push(nx / l, ny / l, nz / l);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const max = mobile ? 220 : 900, reach = mobile ? 75 : 160;
  // innen dunkler Kern, außen Blattbüschel aus gezeichneten Blättern
  const fade = (sh, extra = '') => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
  ${extra} if (vViewPosition.z < 7.0 && vViewPosition.z < 3.0 + 4.0 * fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453)) discard;`); };
  const coreMat = new THREE.MeshLambertMaterial(); coreMat.color = crownMat.color; coreMat.onBeforeCompile = sh => fade(sh, 'diffuseColor.rgb *= 0.5;'); coreMat.customProgramCacheKey = () => 'kern';
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c2 = cv.getContext('2d');
  for (let i = 0; i < 95; i++) { const a = i * 2.4, r = Math.sqrt(i / 95) * 104, l = 150 + (i * 37 % 100), w = 13 + i % 7; c2.save(); c2.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); c2.rotate((Math.abs(Math.sin(i * 78.2)) * 43758.5 % 1) * 6.283);
    c2.fillStyle = `rgb(${l * .92 | 0},${l},${l * .8 | 0})`; c2.beginPath(); c2.moveTo(-w, 0); c2.quadraticCurveTo(0, -w * .75, w, 0); c2.quadraticCurveTo(0, w * .75, -w, 0); c2.fill(); c2.strokeStyle = `rgba(255,255,235,.35)`; c2.beginPath(); c2.moveTo(-w, 0); c2.lineTo(w, 0); c2.stroke(); c2.restore(); }
  const leafTex = new THREE.CanvasTexture(cv); leafTex.colorSpace = THREE.SRGBColorSpace; leafTex.anisotropy = 4;
  const leafMat = new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: .42, side: THREE.DoubleSide }); leafMat.color = crownMat.color;
  leafMat.onBeforeCompile = sh => { fade(sh, 'diffuseColor.rgb *= 1.55;'); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; leafMat.customProgramCacheKey = () => 'blatt';
  const lp = [], ln = [], lu = [], rr = n => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1, per = mobile ? 16 : 26; let sd = 1;
  for (const [x, y, z, r] of blobs) for (let i = 0; i < per; i++) { const u = rr(sd++) * 2 - 1, a = rr(sd++) * 6.283, q = Math.sqrt(1 - u * u), d = new THREE.Vector3(q * Math.cos(a), u, q * Math.sin(a)), c = d.clone().multiplyScalar(r * (.82 + rr(sd++) * .28)).add(new THREE.Vector3(x, y, z));
    const f = d.clone().add(new THREE.Vector3(rr(sd++) - .5, rr(sd++) - .5, rr(sd++) - .5).multiplyScalar(1.5)).normalize(), t = new THREE.Vector3(0, 1, 0).cross(f).normalize(), b = f.clone().cross(t), s = .3 + rr(sd++) * .16, nn = c.clone().normalize().multiplyScalar(.8).add(new THREE.Vector3(0, .35, 0)).normalize();
    const v = (i, j) => c.clone().addScaledVector(t, i * s).addScaledVector(b, j * s); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const w = v(i, j); lp.push(w.x, w.y, w.z); ln.push(nn.x, nn.y, nn.z); lu.push((i + 1) / 2, (j + 1) / 2); } }
  const leafGeo = new THREE.BufferGeometry(); leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); leafGeo.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3)); leafGeo.setAttribute('uv', new THREE.Float32BufferAttribute(lu, 2));
  const near = new THREE.InstancedMesh(geo.scale(.88, .88, .88), coreMat, max), leaf = new THREE.InstancedMesh(leafGeo, leafMat, max); leaf.instanceMatrix = near.instanceMatrix; leaf.frustumCulled = false; leaf.castShadow = leaf.receiveShadow = true; leaf.count = 0; scene.add(leaf); near.frustumCulled = false; near.castShadow = near.receiveShadow = true; near.count = 0; scene.add(near);

  const cells = new Map(), C = 50, cell = (x, z) => Math.floor(x / C) * 1000 + Math.floor(-z / C);
  for (let i = 0; i < trees.length / 4; i++) { const k = cell(trees[i * 4], trees[i * 4 + 2]); (cells.get(k) || cells.set(k, []).get(k)).push(i); }
  const m = new THREE.Matrix4(), hidden = new THREE.Matrix4().makeScale(0, 0, 0), saved = new Map();
  let last = null;
  const pick = (cx, cz) => {
    for (const [i, old] of saved) crown.setMatrixAt(i, old);
    saved.clear();
    const found = [], span = Math.ceil(reach / C);
    for (let dx = -span; dx <= span; dx++) for (let dz = -span; dz <= span; dz++)
      for (const i of cells.get(cell(cx + dx * C, cz + dz * C)) || []) { const d = Math.hypot(trees[i * 4] - cx, trees[i * 4 + 2] - cz); if (d < reach) found.push([d, i]); }
    found.sort((a, b) => a[0] - b[0]);
    near.count = leaf.count = Math.min(max, found.length);
    for (let k = 0; k < near.count; k++) {
      const i = found[k][1], [x, y, z, h] = trees.subarray(i * 4, i * 4 + 4);
      near.setMatrixAt(k, m.makeRotationY(i * 2.4).scale(new THREE.Vector3(h * 0.29, h * 0.38, h * 0.29)).setPosition(x, y + h * 0.62, z));
      const old = new THREE.Matrix4(); crown.getMatrixAt(i, old); saved.set(i, old); crown.setMatrixAt(i, hidden);
    }
    near.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true;
  };

  // alles Feste wirft und empfängt Schatten; Flaches (Gelände, Straßen) empfängt nur
  const box = new THREE.Box3(), flags = () => scene.traverse(o => {
    if (!o.isMesh || o === dome || o === near || o === leaf || !o.material?.isMeshLambertMaterial) return;
    o.receiveShadow = true;
    if (o.isInstancedMesh) { o.castShadow = !!o.userData.cast && o.count < 3000; return; }
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox);
    const flat = box.max.y - box.min.y < 0.02, land = o.material === terrainMat;
    o.castShadow = !flat && !land && !o.material.polygonOffset && !o.material.transparent;
  });

  // ruckelt das Handy, gehen die Schatten wieder aus
  let t0 = 0, frames = 0, slow = 0;
  const watch = () => {
    const t = performance.now(); if (!t0) t0 = t; frames++;
    if (t - t0 < 3000) return;
    slow = frames / (t - t0) < 0.022 && document.visibilityState === 'visible' ? slow + 1 : 0; t0 = t; frames = 0;
    if (slow === 3 && !location.search.includes('test')) sun.castShadow = false;
  };

  return {
    flags,
    update(at) {
      watch();
      if (!last || Math.hypot(at.x - last.x, at.z - last.z) > 12) { last = { x: at.x, z: at.z }; pick(at.x, at.z); }
      const dir = sun.userData.dir; // Schattenkamera folgt in 2-m-Schritten, damit nichts flimmert
      if (dir) { sun.target.position.set(Math.round(at.x / 2) * 2, at.y, Math.round(at.z / 2) * 2); sun.position.copy(sun.target.position).addScaledVector(dir, 300); }
      uni.low.value.copy(scene.fog.color); uni.high.value.copy(scene.fog.color).offsetHSL(0.015, 0.08, -0.2);
    },
  };
}
