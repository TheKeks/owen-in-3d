// Macht die Szene schlank: Festes mit gleichem Material wird zusammengefasst, Serienobjekte werden in Felder geteilt und nur in der Nähe gezeichnet
export function createBake({ THREE, scene, mobile }) {
  const list = [], fields = [];
  const build = fn => { const had = new Set(scene.children), r = fn(); for (const c of scene.children) if (!had.has(c)) list.push(c); return r; };
  const merge = () => {
    const groups = new Map(), gone = [];
    scene.updateMatrixWorld(true);
    for (const root of list) root.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.material.isMeshLambertMaterial) return;
      const g = o.geometry, e = o.matrixWorld.elements; if (!g.attributes.normal || g.attributes.position.count > 20000) return;
      const k = `${o.material.uuid},${Math.floor(e[12] / 500)},${Math.floor(e[14] / 500)}`; (groups.get(k) || groups.set(k, []).get(k)).push(o);
    });
    for (const set of groups.values()) {
      if (set.length < 2) continue;
      const mat = set[0].material, uv = !!mat.map, vc = mat.vertexColors, pos = [], nor = [], tex = [], col = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
      if (set.some(o => (uv && !o.geometry.attributes.uv) || (vc && !o.geometry.attributes.color))) continue;
      for (const o of set) { const g = o.geometry, a = g.attributes, ix = g.index, n = ix ? ix.count : a.position.count, flip = o.matrixWorld.determinant() < 0; nm.getNormalMatrix(o.matrixWorld);
        for (let i = 0; i < n; i++) { const j0 = flip ? i - i % 3 + 2 - i % 3 : i, j = ix ? ix.getX(j0) : j0;
          v.fromBufferAttribute(a.position, j).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, j).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
          if (uv) tex.push(a.uv.getX(j), a.uv.getY(j)); if (vc) col.push(a.color.getX(j), a.color.getY(j), a.color.getZ(j)); }
        gone.push(o); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); if (vc) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, mat); m.renderOrder = set[0].renderOrder; scene.add(m);
    }
    for (const o of gone) { o.parent.remove(o); o.geometry.dispose(); }
  };
  const split = (inst, far) => { // Felder von 200 m, sichtbar bis zur Entfernung far
    const cells = new Map(), m = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < inst.count; i++) { inst.getMatrixAt(i, m); const k = `${Math.floor(m.elements[12] / 200)},${Math.floor(m.elements[14] / 200)}`; (cells.get(k) || cells.set(k, []).get(k)).push(i); }
    for (const [k, ids] of cells) { const q = new THREE.InstancedMesh(inst.geometry, inst.material, ids.length), [a, b] = k.split(',').map(Number);
      ids.forEach((id, i) => { inst.getMatrixAt(id, m); q.setMatrixAt(i, m); if (inst.instanceColor) { inst.getColorAt(id, c); q.setColorAt(i, c); } });
      q.userData = { ...inst.userData }; q.computeBoundingSphere(); scene.add(q); fields.push([q, (a + .5) * 200, (b + .5) * 200, far]); }
    inst.parent.remove(inst); inst.dispose();
  };
  return { build,
    finish(extra = []) { merge(); const insts = []; for (const r of list) r.traverse(o => o.isInstancedMesh && insts.push(o));
      for (const o of insts) split(o, mobile ? 260 : 500); for (const o of extra) split(o, mobile ? 420 : 900); },
    update(x, z) { for (const [q, cx, cz, far] of fields) q.visible = Math.hypot(cx - x, cz - z) < far + 140; } };
}
