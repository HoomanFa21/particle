// Shared bits: maths, the wave clock, materials that live under water.
import * as THREE from "three";
import { CUE_LENGTH } from "./timeline.js";

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
export const fade = (t, a, b, d = 0.6) => Math.min(smooth(a, a + d, t), 1 - smooth(b - d, b, t));
export const rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

// ---- the wave clock: one wave every 4 s, much faster inside the two time jumps ----
export const PERIOD = 4;
export const JUMPS = [[56.9, 59.7], [74.2, 76.9]];
export const jump = (t) => Math.max(...JUMPS.map(([a, b]) => fade(t, a, b, 0.7)));
const STEP = 1 / 240, N = Math.ceil((CUE_LENGTH + 1) / STEP), turns = new Float64Array(N + 1);
for (let i = 1; i <= N; i++) turns[i] = turns[i - 1] + STEP * (1 / PERIOD + 4.6 * jump((i - 0.5) * STEP));
export const phase = (t) => { const x = Math.max(0, t) / STEP, i = Math.min(N - 1, Math.floor(x)); return 2 * Math.PI * (turns[i] + (turns[i + 1] - turns[i]) * (x - i)); };
// Stress at the weld, 0..1, as the chart shows it, and as the eye sees it: steady while time rushes.
export const stress = (t) => 0.5 + 0.5 * Math.sin(phase(t));
export const seen = (t) => mix(stress(t), 0.55, jump(t));

// ---- shared uniforms ----
export const U = { uTime: { value: 0 }, uUnder: { value: 0 }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uGrow: { value: 0 } };
export const NOISE = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ return .5 * vn(p) + .27 * vn(p * 2.03 + 7.1) + .15 * vn(p * 4.1 + 3.7) + .08 * vn(p * 8.3); }
  float caustic(vec2 p, float t){ vec2 q = mod(p, 6.2832) - 250.; vec2 i = q; float c = 1.;
    for (int n = 0; n < 3; n++) { float k = t * (1. - 3.5 / float(n + 1)); i = q + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x)); c += 1. / length(vec2(q.x / (sin(i.x + k) / .005), q.y / (cos(i.y + k) / .005))); }
    c = 1.17 - pow(c / 3., 1.4); return clamp(pow(abs(c), 8.), 0., 1.5); }`;
// A lit material with caustics under water and a skin of sea life that grows with the years.
// vL is the place on the object before it moves, vW in the world.
export function wet(material, { head = "", color = "", glow = "", uniforms = {}, grow = "1.", rough = "", key = "wet" } = {}) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vL, vW;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        { vec4 q = vec4(transformed, 1.); vL = q.xyz;
        #ifdef USE_INSTANCING
          q = instanceMatrix * q;
        #endif
        vW = (modelMatrix * q).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vL, vW; uniform float uTime, uUnder, uGrow; uniform vec3 uUp;\n${NOISE}\n${head}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float lifeK = 0.;
        { float below = smoothstep(1.5, -1.5, vW.y);
          vec2 p = vec2(atan(vL.z, vL.x) * 2., vL.y) * 1.6;
          float n = fbm(p * 1.3) + .25 * vn(p * 7.);
          lifeK = below * (${grow}) * smoothstep(.74 - uGrow * .22, 1.0 - uGrow * .22, n);
          if (lifeK > .002) { vec3 life = mix(vec3(.030, .135, .105), vec3(.145, .150, .070), smoothstep(.3, .7, vn(p * 2.7 + 9.))) * (.5 + .9 * vn(p * 17.) * vn(p * 41.) * 1.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, life, lifeK * .82); }
          diffuseColor.rgb *= .91 + .15 * vn(p * 4.); }
        ${color}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .95, lifeK);\n${rough}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float below = smoothstep(.5, -1.5, vW.y) * uUnder; if (below > .01) {
          float lit = .22 + .78 * max(0., dot(normal, uUp));
          totalEmissiveRadiance += diffuseColor.rgb * vec3(.62, 1., .95) * caustic(vW.xz * .8 + vW.y * .35, uTime * .55) * lit * below * 1.5 * exp(vW.y * .035); } }
        ${glow}`);
  };
  material.customProgramCacheKey = () => key;
  return material;
}
export const steel = (color = 0x8ba0ab, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.46, metalness: 0.3, ...extra });
export function tube(a, b, r, material, seg = 28) {
  const dir = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), seg), material);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}
