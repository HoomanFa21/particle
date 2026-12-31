// Shared bits: materials that can be cut open, boxes, the heat colours.
import * as THREE from "three";
export const lit = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
export const box = (w, h, d, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); return m; };
export const shadowed = (g) => { g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };
export const NOISE = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
// Deep blue, cream like the rice itself, saffron, orange, red. A colour scale without numbers.
export const RAMP = `vec3 ramp(float t){ t = clamp(t, 0., 1.); vec3 a = vec3(.001,.045,.42), b = vec3(.012,.17,.66), c = vec3(.93,.72,.40), d = vec3(1.,.33,.012), e = vec3(.96,.045,.006);
  return t < .24 ? mix(a, b, t / .24) : t < .46 ? mix(b, c, smoothstep(.24, .46, t)) : t < .70 ? mix(c, d, smoothstep(.46, .70, t)) : mix(d, e, smoothstep(.70, .98, t)); }`;
// A lit material that can drop pixels and recolour itself; vW is the place in the world, vL on the object.
export function patch(material, { uniforms = {}, discard = "false", color = "", glow = "", head = "", key }) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW, vL; varying float vSeed;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        { vec4 q = vec4(transformed, 1.); vSeed = .5;
        #ifdef USE_INSTANCING
          q = instanceMatrix * q; vSeed = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        #endif
        vL = q.xyz; vW = (modelMatrix * q).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW, vL; varying float vSeed;\n${NOISE}\n${RAMP}\n${head}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\nif (${discard}) discard;`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${color}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${glow}`);
  };
  material.customProgramCacheKey = () => key;
  return material;
}
export const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
