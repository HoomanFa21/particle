// The one valley of the film: terrain, the cut through the right bank, and the tunnel.
// The river runs along +z (upstream is far away and up in the frame, downstream near and low).
import * as THREE from "three";

export const X0 = -26, X1 = 26, Z0 = -62, Z1 = 36, GRID = 0.25;
export const CUT_Y = 2.95, NO_CUT = 14;
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const center = (z) => 0.9 * Math.sin(z * 0.085) * smooth(4, 26, Math.abs(z)); // straight past the site

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
};
const fbm = (x, y) => 0.5 * noise(x, y) + 0.25 * noise(x * 2.1 + 5, y * 2.1) + 0.125 * noise(x * 4.3, y * 4.3 + 9) + 0.0625 * noise(x * 8.7, y * 8.7);

// ---- tunnel: its plan, and the floor it follows -------------------------
export const TUNNEL_R = 1.25, TUNNEL_Y = 2.9;
const PLAN = [[0.6, -17.2], [3, -15], [5.7, -13], [8.9, -10], [11, -5], [11.4, 0], [11, 5], [8.9, 10], [5.7, 13], [3, 15], [0.6, 17.2]];
export const plan = new THREE.CatmullRomCurve3(PLAN.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
export const PLAN_LENGTH = plan.getLength();
const N = 400;
const samples = Array.from({ length: N + 1 }, (_, i) => plan.getPointAt(i / N));
const uOf = (z) => { let best = 0; samples.forEach((p, i) => { if (Math.abs(p.z - z) < Math.abs(samples[best].z - z)) best = i; }); return best / N; };
export const U_IN = uOf(-13), U_OUT = uOf(13); // the two portals along the plan
function nearest(x, z) {
  let d = 1e9, k = 0;
  if (x > -3 && Math.abs(z) < 22) for (let i = 0; i <= N; i++) { const p = samples[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; k = i; } }
  return [Math.sqrt(d), k / N];
}

function rawHeight(x, z) {
  const wobble = (fbm(x * 0.32 + 3, z * 0.32) - 0.47) * 2;
  const d = Math.abs(x - center(z)) + wobble * 0.75 * smooth(2.2, 5, Math.abs(x));
  const bed = 0.32 * fbm(x * 0.9 + 40, z * 0.55) - 0.1 + 0.1 * smooth(1, 2.6, d);
  if (d < 2.6) return bed;
  const e = d - 2.6;
  const ledge = 0.35 * Math.sin(e * 2.6 + 3 * fbm(x * 0.2, z * 0.2 + 7)) * smooth(0.4, 1.4, e) * (1 - smooth(3, 7, e));
  return bed + 8.6 * (1 - Math.exp(-e / 3.1)) + ledge + 0.16 * Math.max(0, e - 5) + 3.2 * fbm(x * 0.17 + 11, z * 0.17) * smooth(5, 12, e)
    + 3.2 * fbm(x * 0.09, z * 0.09 + 31) * smooth(8, 20, e);
}

const nx = Math.round((X1 - X0) / GRID) + 1, nz = Math.round((Z1 - Z0) / GRID) + 1;
const heights = new Float32Array(nx * nz);
const field = new Float32Array(nx * nz * 4);
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
  const x = X0 + i * GRID, z = Z0 + j * GRID, k = j * nx + i;
  let h = rawHeight(x, z);
  const [d, u] = nearest(x, z);
  // an open approach at each end, a short ramp of rock, then a spur high enough to hold the tunnel
  const depth = Math.min(u - U_IN, U_OUT - u), open = 1.8 + 1.8 * smooth(0.03, 0.09, -depth), approach = Math.min(h, mix(1.5, h, smooth(open, open + 1, d)));
  h = mix(approach, Math.max(h, mix(5.2, 0, smooth(1.4, 6, d))), smooth(0, 0.024, depth));
  heights[k] = h;
  field.set([h, d, u, 0], k * 4);
}
export function heightAt(x, z) {
  const a = Math.min(nx - 1.001, Math.max(0, (x - X0) / GRID)), b = Math.min(nz - 1.001, Math.max(0, (z - Z0) / GRID));
  const i = Math.floor(a), j = Math.floor(b), k = j * nx + i;
  return mix(mix(heights[k], heights[k + 1], a - i), mix(heights[k + nx], heights[k + nx + 1], a - i), b - j);
}
export const fieldMap = new THREE.DataTexture(field, nx, nz, THREE.RGBAFormat, THREE.FloatType);
fieldMap.minFilter = fieldMap.magFilter = THREE.LinearFilter;
fieldMap.needsUpdate = true;

export const uniforms = { uField: { value: fieldMap }, uCut: { value: NO_CUT }, uBore: { value: 0 }, uWet: { value: 0 } };
// The cut keeps a buttress of rock beside the dam, so the dam still has a wall to lean on.
export const cutEdge = (z) => 2 + 7.6 * (1 - smooth(3.4, 6.6, Math.abs(z)));
export const GLSL = `
  uniform sampler2D uField; uniform float uCut, uBore, uWet;
  float edgeAt(float z){ return 2. + 7.6 * (1. - smoothstep(3.4, 6.6, abs(z))); }
  bool bored(vec4 l, vec3 w){ return l.y < ${TUNNEL_R + 0.04} && l.z > ${(U_IN - 0.012).toFixed(4)} && l.z < min(uBore, ${(U_OUT + 0.012).toFixed(4)}) && w.y < ${(TUNNEL_Y + TUNNEL_R).toFixed(2)}; }
  bool removed(vec3 w){ return w.y > uCut && w.z > -20. && w.x > edgeAt(w.z); }
  vec4 landAt(vec2 p){ return texture2D(uField, (vec2((p.x - ${X0.toFixed(1)}) / ${GRID}, (p.y - (${Z0.toFixed(1)})) / ${GRID}) + .5) / vec2(${nx}., ${nz}.)); }
  float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
`;
// Any lit material: drops what the cut removes, and may recolour itself from the world position.
export function cuttable(material, { discard = "removed(vW)", color = "", key = "" } = {}) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        { vec4 q = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          q = instanceMatrix * q;
        #endif
        vW = (modelMatrix * q).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW;\n${GLSL}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\nif (${discard}) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${color}`);
  };
  material.customProgramCacheKey = () => discard + color + key;
  return material;
}
export const shadowMaterial = (discard) => cuttable(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { discard, key: "depth" });

const ROCK = `
  { vec3 g = normalize(cross(dFdx(vW), dFdy(vW))); float flatness = smoothstep(.62, .93, abs(g.y));
    float band = vn(vec2(vW.y * 2.6 + vn(vW.xz * .35) * 2.2, 3.)) * .6 + vn(vec2(vW.y * 7. + vn(vW.xz * .5) * 3., 9.)) * .4;
    vec3 cliff = mix(vec3(.150,.165,.200), vec3(.400,.350,.315), band);
    vec3 top = mix(vec3(.085,.170,.160), vec3(.150,.235,.190), vn(vW.xz * .8) * .6 + vn(vW.xz * 3.1) * .4);
    vec3 c = mix(cliff, top, flatness * smoothstep(2.6, 5.2, vW.y));
    float bedK = 1. - smoothstep(.45, 1.5, vW.y);
    float stones = vn(vW.xz * 2.6) * .5 + vn(vW.xz * 7.) * .5;
    vec3 bed = mix(vec3(.330,.275,.215), vec3(.560,.480,.375), stones) * mix(1., .56, uWet * smoothstep(.62, .30, vn(vW.xz * .7) + vW.y * .5));
    diffuseColor.rgb = mix(c, bed, bedK); }`;
const SECTION = `
  { vec2 q = SECTION_UV; float line = smoothstep(.10, .03, abs(fract((q.x + q.y) * .62) - .5));
    float speck = vn(q * 1.4) * .6 + vn(q * 4.5) * .4;
    diffuseColor.rgb = mix(vec3(.300,.262,.250), vec3(.385,.335,.305), speck) - line * .045; }`;

export function makeLand(scene) {
  const geometry = new THREE.BufferGeometry();
  const position = new Float32Array(nx * nz * 3), index = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    position.set([X0 + i * GRID, heights[k], Z0 + j * GRID], k * 3);
    if (i < nx - 1 && j < nz - 1) index.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(geometry, cuttable(new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }), { discard: "removed(vW) || bored(landAt(vW.xz), vW)", color: ROCK }));
  ground.castShadow = ground.receiveShadow = true;
  ground.customDepthMaterial = shadowMaterial("removed(vW)");

  // the level face of the cut
  const cap = new THREE.Mesh(new THREE.PlaneGeometry(26, 58).rotateX(-Math.PI / 2).translate(14, 0, 8), cuttable(new THREE.MeshStandardMaterial({ roughness: 1 }), {
    discard: `vW.x < edgeAt(vW.z) || landAt(vW.xz).x < uCut - .02 || (landAt(vW.xz).y < ${TUNNEL_R} && landAt(vW.xz).z > ${U_IN.toFixed(4)} && landAt(vW.xz).z < min(uBore, ${U_OUT.toFixed(4)}) && uCut < ${(TUNNEL_Y + TUNNEL_R).toFixed(2)})`,
    color: `${SECTION.replace("SECTION_UV", "vW.xz")}
      { vec4 l = landAt(vW.xz); float rim = smoothstep(.20, .12, l.y - ${TUNNEL_R}) * step(l.z, uBore) * step(${U_IN.toFixed(4)}, l.z) * step(l.z, ${U_OUT.toFixed(4)}) * step(${(TUNNEL_R - 0.06).toFixed(2)}, l.y) * (1. - smoothstep(3.3, 4., uCut));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .62, .16), rim * .85);
        diffuseColor.rgb += vec3(.55,.36,.14) * smoothstep(.16, .0, l.x - uCut) * .5; }`,
  }));
  cap.receiveShadow = true;

  // the upright faces the cut leaves behind
  const line = [];
  for (let x = X1; x > 2; x -= 0.25) line.push([x, -20]);
  for (let z = -20; z <= Z1 - 0.1; z += 0.125) line.push([cutEdge(z), z]);
  const wallPos = [], wallIdx = [];
  line.forEach(([x, z], i) => {
    wallPos.push(x, 0, z, x, heightAt(x, z), z);
    if (i) wallIdx.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
  });
  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute("position", new THREE.Float32BufferAttribute(wallPos, 3));
  wallGeo.setIndex(wallIdx);
  wallGeo.computeVertexNormals();
  const walls = new THREE.Mesh(wallGeo, cuttable(new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), { discard: "vW.y < uCut", color: SECTION.replace("SECTION_UV", "vec2(vW.x + vW.z, vW.y)"), key: "wall" }));
  walls.receiveShadow = true;
  scene.add(ground, cap, walls);

  // tunnel lining, seen from inside
  const inner = new THREE.CatmullRomCurve3(Array.from({ length: 81 }, (_, i) => plan.getPointAt(mix(U_IN, U_OUT, i / 80)).setY(TUNNEL_Y)), false, "centripetal");
  const lining = new THREE.Mesh(new THREE.TubeGeometry(inner, 160, TUNNEL_R, 28), cuttable(new THREE.MeshStandardMaterial({ color: 0x8d9aa3, roughness: 0.85, side: THREE.BackSide }), {
    discard: "removed(vW) || landAt(vW.xz).z > uBore",
  }));
  lining.receiveShadow = true;
  scene.add(lining);

  // portal frames
  const portals = [U_IN, U_OUT].map((u) => {
    const shape = new THREE.Shape([[-2.4, -2.3], [2.4, -2.3], [2.4, 2.0], [-2.4, 2.0]].map((p) => new THREE.Vector2(...p)));
    const hole = new THREE.Path();
    hole.absarc(0, 0, TUNNEL_R, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -0.45), cuttable(new THREE.MeshStandardMaterial({ color: 0xc3ccd1, roughness: 0.8 })));
    const p = plan.getPointAt(u), d = plan.getTangentAt(u);
    m.position.set(p.x, TUNNEL_Y, p.z);
    m.rotation.y = Math.atan2(d.x, d.z);
    m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = shadowMaterial("removed(vW)");
    const apron = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.1, 1.7).translate(0, 1.5 - TUNNEL_Y, u < 0.5 ? 0.5 : -0.5), new THREE.MeshStandardMaterial({ color: 0x9a8b7d, roughness: 1 }));
    apron.receiveShadow = true;
    m.add(apron);
    scene.add(m);
    return m;
  });

  // low trees on the gentle ground
  const spots = [];
  for (let i = 0; spots.length < 620 && i < 9000; i++) {
    const x = X0 + 1 + hash(i, 1) * 50, z = Z0 + 4 + hash(i, 2) * 96, y = heightAt(x, z);
    const slope = Math.hypot(heightAt(x + 0.4, z) - heightAt(x - 0.4, z), heightAt(x, z + 0.4) - heightAt(x, z - 0.4)) / 0.8;
    if (y > 5.6 && slope < 0.62 && noise(x * 0.3, z * 0.3) > 0.42 && !(Math.abs(z) < 3.4 && Math.abs(x) < 11)) spots.push([x, y, z, 0.6 + 0.6 * hash(i, 3)]);
  }
  const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(0.3, 1.0, 7).translate(0, 0.45, 0), cuttable(new THREE.MeshStandardMaterial({ color: 0x2f6a58, roughness: 1, flatShading: true }), { key: "tree" }), spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach(([x, y, z, s], i) => { dummy.position.set(x, y, z); dummy.scale.setScalar(s); dummy.updateMatrix(); trees.setMatrixAt(i, dummy.matrix); });
  trees.castShadow = true;
  trees.customDepthMaterial = shadowMaterial("removed(vW)");
  scene.add(trees);
  return { portals, cap };
}
