// Foto-Texturen (Poly Haven, CC0) als neutrale Detailkacheln: 0.5 lässt die Farbe unverändert
const made = new Map(); let blank = null;
export function tex(THREE, name) {
  if (made.has(name)) return made.get(name);
  if (!blank) { blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); blank.needsUpdate = true; }
  const u = { value: blank }; made.set(name, u);
  new THREE.TextureLoader().load(`data/tex/${name}.jpg`, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = matchMedia('(pointer: coarse)').matches ? 4 : 12; u.value = t; });
  return u;
}
// det: Farbfaktor, relief: Normale aus der Helligkeit der Textur kippen
export const DET = `
float gBump = 0.0;
vec3 det(sampler2D t, vec2 p) { return pow(texture2D(t, p).rgb * 2.0, vec3(1.5)); }
float fine(vec2 p) { return 1.0 - smoothstep(0.004, 0.03, max(fwidth(p.x), fwidth(p.y))); }
vec3 relief(vec3 sp, vec3 N, float h) { vec3 a = dFdx(sp), b = dFdy(sp), r1 = cross(b, N), r2 = cross(N, a); float d = dot(a, r1); vec2 g = vec2(dFdx(h), dFdy(h)); return normalize(abs(d) * N - sign(d) * (g.x * r1 + g.y * r2) + 1e-9 * N); }
`;
export const addRelief = shader => shader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = relief(-vViewPosition, normal, gBump);');
// Koordinaten auf geneigten und senkrechten Flächen: x entlang der Traufe, y die Schräge hinauf (in Metern)
export const SLOPE_UV = `
vec2 slopeUV(vec3 p, vec3 n) { float h = length(n.xz); if (h < 0.08) return p.xz; vec2 t = vec2(n.z, -n.x) / h; return vec2(dot(p.xz, t), p.y / h); }
`;
