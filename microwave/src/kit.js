// Shared bits: materials that can be cut open, boxes, the heat colours.
import * as THREE from "three";
export const lit = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
export const box = (w, h, d, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); return m; };
export const shadowed = (g) => { g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };
export const NOISE = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
// Cold slate blue, pale, orange, red. A colour scale without numbers.
export const RAMP = `vec3 ramp(float t){ t = clamp(t, 0., 1.); vec3 a = vec3(.085,.175,.40), b = vec3(.60,.50,.42), c = vec3(1.,.36,.045), d = vec3(.93,.055,.012);
  return t < .40 ? mix(a, b, smoothstep(0., .40, t)) : t < .66 ? mix(b, c, smoothstep(.40, .66, t)) : mix(c, d, smoothstep(.66, 1., t)); }`;
// A lit material that can drop pixels and recolour itself; vW is the place in the world, vL on the object.
export function patch(material, { uniforms = {}, discard = "false", color = "", glow = "", head = "", key }) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW, vL;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvL = transformed; vW = (modelMatrix * vec4(transformed, 1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW, vL;\n${NOISE}\n${RAMP}\n${head}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\nif (${discard}) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${color}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${glow}`);
  };
  material.customProgramCacheKey = () => key;
  return material;
}
export const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
