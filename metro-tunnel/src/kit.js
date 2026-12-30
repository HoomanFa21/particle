// Shared bits: materials that can be cut open, boxes, and arcs of concrete.
import * as THREE from "three";
export const AMBER = 0xf0a93c, STEEL = 0x9fb2c0, DARK = 0x2a3947, CONCRETE = 0xbcc5ca;
export const lit = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });
export const box = (w, h, d, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); return m; };
export const shadowed = (g) => { g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };
export const NOISE = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
// A lit material that can drop pixels (discard) and recolour itself (color) from the world position vW.
export function patch(material, { uniforms = {}, discard = "false", color = "", glow = "", head = "", vertexHead = "", vertex = "", key }) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vW; ${vertexHead}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        { vec4 q = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          q = instanceMatrix * q;
        #endif
        vW = (modelMatrix * q).xyz; } ${vertex}`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW;\n${NOISE}\n${head}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\nif (${discard}) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${color}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${glow}`);
  };
  material.customProgramCacheKey = () => key;
  return material;
}
export const openable = (material, open, key) => patch(material, { uniforms: { uOpen: open }, head: "uniform float uOpen;", discard: "vW.z > uOpen", key: `open-${key ?? ""}` });

// A block of a ring: angles in degrees from the viewer's side (+z) upwards, x from 0 to w.
// aS holds the place on the block (along the arc, along x, arc length), to draw its joints.
export function arc(a0, a1, r0, r1, w, steps = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 5))) {
  const p = [], s = [], normals = [], index = [], rad = Math.PI / 180, L = (a1 - a0) * rad * r1;
  const P = (a, r, x) => [x, r * Math.sin(a), r * Math.cos(a)];
  const quad = (q, m, dir) => { q.forEach((v) => normals.push(...(dir.length ? dir : [0, (dir.out * v[1]) / Math.hypot(v[1], v[2]), (dir.out * v[2]) / Math.hypot(v[1], v[2])]))); const n = p.length / 3; q.forEach((v) => p.push(...v)); m.forEach((v) => s.push(...v, L)); index.push(n, n + 2, n + 1, n, n + 3, n + 2); };
  for (let i = 0; i < steps; i++) {
    const a = (a0 + ((a1 - a0) * i) / steps) * rad, b = (a0 + ((a1 - a0) * (i + 1)) / steps) * rad, u = (L * i) / steps, v = (L * (i + 1)) / steps;
    quad([P(a, r1, 0), P(b, r1, 0), P(b, r1, w), P(a, r1, w)], [[u, 0], [v, 0], [v, w], [u, w]], { out: 1 });
    quad([P(b, r0, 0), P(a, r0, 0), P(a, r0, w), P(b, r0, w)], [[v, 0], [u, 0], [u, w], [v, w]], { out: -1 });
    quad([P(b, r0, 0), P(b, r1, 0), P(a, r1, 0), P(a, r0, 0)], [[v, 0.2], [v, 0.2], [u, 0.2], [u, 0.2]], [-1, 0, 0]);
    quad([P(a, r0, w), P(a, r1, w), P(b, r1, w), P(b, r0, w)], [[u, 0.2], [u, 0.2], [v, 0.2], [v, 0.2]], [1, 0, 0]);
  }
  for (const [a, flip] of [[a0 * rad, false], [a1 * rad, true]]) {
    const q = [P(a, r0, 0), P(a, r1, 0), P(a, r1, w), P(a, r0, w)];
    const n = flip ? 1 : -1;
    quad(flip ? q : q.reverse(), [[L / 2, w / 2], [L / 2, w / 2], [L / 2, w / 2], [L / 2, w / 2]], [0, n * Math.cos(a), -n * Math.sin(a)]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("aS", new THREE.Float32BufferAttribute(s, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(index);
  return g;
}
export function merge(list) {
  const p = [], n = [], s = [], index = [];
  let base = 0;
  for (const g of list) {
    p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); if (g.attributes.aS) s.push(...g.attributes.aS.array);
    index.push(...Array.from(g.index.array, (i) => i + base));
    base += g.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  if (s.length) g.setAttribute("aS", new THREE.Float32BufferAttribute(s, 3));
  g.setIndex(index);
  return g;
}
export const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
