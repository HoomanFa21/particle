// One thick slab of food on a plate. Its colour is its schematic temperature.
import * as THREE from "three";
import { NX, NZ, REACH, CX, CY, CUT, CUT_FPS, CUTS, clamp01, mix } from "./physics.js";
import { lit, patch, NOISE, RAMP } from "./kit.js";
export const SIZE = { a: 8.6, b: 6.2, h: 5.6, n: 5 }, BASE = 2.75;
const AROUND = 120, SIDE = 10, RINGS = 26;

// Height of the top at u = 0 in the middle, 1 at the rim, and how far the side is out at that point.
export function makeFood(scene) {
  const texture = (w, h) => { const t = new THREE.DataTexture(new Float32Array(w * h), w, h, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; return t; };
  const top = texture(NX, NZ), cut = texture(CX, CY), frames = CUTS(2 * SIZE.a, SIZE.h);
  const u = { uTop: { value: top }, uCutT: { value: cut }, uTint: { value: 1 }, uSect: { value: 0 }, uHalf: { value: 0 }, uH: { value: SIZE.h }, uA: { value: SIZE.a } };
  const head = `uniform sampler2D uTop, uCutT; uniform float uTint, uSect, uHalf, uH, uA;
    float heatAt(vec3 p){
      float t = texture2D(uTop, p.xz / ${(2 * REACH).toFixed(1)} + .5).r;
      float k = clamp(p.y / uH, 0., 1.);
      t *= mix(.72, 1., smoothstep(0., .8, k));
      float s = texture2D(uCutT, vec2(p.x / (2. * uA) + .5, k)).r;
      return mix(t, s, uSect); }
    vec3 bake(vec3 p, float topness){
      float k = p.y / uH, w = .035 * (vn(p.xz * .7 + p.y) - .5) + .02 * (vn(vec2(p.x * 1.7, p.z * 1.7 + 4.)) - .5);
      float l = fract((k + w) * 5.);
      vec3 cream = vec3(.86,.74,.52), sauce = vec3(.62,.30,.13);
      vec3 side = mix(sauce, cream, smoothstep(.20,.30,l) * (1. - smoothstep(.90,.99,l))) * (.82 + .3 * vn(vec2((p.x + p.z) * 2.6, p.y * 5.)));
      float n = .6 * vn(p.xz * .85 + 3.) + .4 * vn(p.xz * 2.3);
      vec3 cap = mix(vec3(.90,.69,.36), vec3(.52,.24,.08), smoothstep(.5,.78,n));
      return mix(side, cap, topness); }`;
  const color = (topness) => `{ vec3 f = bake(vL, ${topness}); float g = dot(f, vec3(.36,.5,.14)); float T = heatAt(vL);
      vec3 r = ramp(T) * mix(.72, 1.28, smoothstep(.12, .85, g)); diffuseColor.rgb = mix(f, r, uTint); }`;
  const glow = "totalEmissiveRadiance += ramp(heatAt(vL)) * uTint * (.10 + .34 * smoothstep(.4, 1., heatAt(vL)));";
  const skin = patch(lit(0xffffff, { roughness: 0.72 }), { uniforms: u, head, discard: "uHalf > .5 && vL.z > .001", color: color("smoothstep(.86, .97, vL.y / uH)"), glow, key: "food" });
  const face = patch(lit(0xffffff, { roughness: 0.85, side: THREE.DoubleSide }), { uniforms: u, head, color: color("smoothstep(.95, .99, vL.y / uH)"), glow, key: "face" });

  const count = (RINGS + 1 + SIDE) * (AROUND + 1), pos = new Float32Array(count * 3), index = [];
  for (let r = 0; r < RINGS + SIDE; r++) for (let i = 0; i < AROUND; i++) { const a = r * (AROUND + 1) + i, b = a + AROUND + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geometry.setIndex(index);
  const body = new THREE.Mesh(geometry, skin);
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;
  const M = 60, cg = new THREE.BufferGeometry(), cpos = new Float32Array((M + 1) * 6), ci = [];
  for (let i = 0; i < M; i++) ci.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  cg.setAttribute("position", new THREE.BufferAttribute(cpos, 3));
  cg.setIndex(ci);
  const section = new THREE.Mesh(cg, face);
  section.receiveShadow = true; section.frustumCulled = false;
  const bump = (x, z) => 0.16 * Math.sin(x * 1.1 + 0.6) * Math.cos(z * 1.3) + 0.1 * Math.sin(x * 2.3 + z * 1.9);
  // a superellipse with a rounded upper edge
  const rim = (phi, n) => { const c = Math.cos(phi), s = Math.sin(phi); return (Math.abs(c) ** n + Math.abs(s) ** n) ** (-1 / n); };
  const E = 0.9;
  const lid = (k, reach) => { const d = Math.max(0, E - (1 - k) * reach); return -(E - Math.sqrt(Math.max(0, E * E - d * d))); };
  let last = "";
  function shape(s) {
    const key = JSON.stringify(s);
    if (key === last) return;
    last = key;
    let q = 0;
    for (let r = 0; r <= RINGS + SIDE; r++) for (let i = 0; i <= AROUND; i++) {
      const phi = (i / AROUND) * 2 * Math.PI, R = rim(phi, s.n), ux = R * Math.cos(phi) * s.a, uz = R * Math.sin(phi) * s.b, reach = Math.hypot(ux, uz);
      const k = r <= RINGS ? Math.sin((r / RINGS) * Math.PI * 0.5) : 1, f = r <= RINGS ? 1 : 1 - (r - RINGS) / SIDE;
      const x = ux * k, z = uz * k, y = (s.h + lid(k, reach) + bump(x, z) * (1 - k ** 6)) * 1;
      pos[q++] = x; pos[q++] = r <= RINGS ? y : (s.h - E) * f; pos[q++] = z;
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    q = 0;
    for (let i = 0; i <= M; i++) {
      const x = -Math.cos((i / M) * Math.PI), k = Math.abs(x), y = s.h + lid(k, s.a) + bump(x * s.a, 0) * (1 - k ** 6);
      cpos[q++] = x * s.a; cpos[q++] = 0; cpos[q++] = 0; cpos[q++] = x * s.a; cpos[q++] = y; cpos[q++] = 0;
    }
    cg.attributes.position.needsUpdate = true;
    cg.computeVertexNormals();
    u.uH.value = s.h; u.uA.value = s.a;
  }
  shape(SIZE);
  const plate = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [7.6, 0], [8.4, 0.12], [11.4, 1.15], [11.8, 1.2], [11.9, 1.38], [11.4, 1.42], [8.2, 0.45], [0, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)), 96), lit(0xd9dee0, { roughness: 0.32, side: THREE.DoubleSide }));
  plate.castShadow = plate.receiveShadow = true;
  plate.position.y = 1.85;
  const lump = new THREE.Group(); // the food itself, so it can move on the plate
  lump.position.y = 2.3;
  lump.add(body, section);
  const group = new THREE.Group();
  group.add(plate, lump);
  scene.add(group);
  return {
    group, lump, plate, u, shape, heat: top.image.data, section,
    top: (s = SIZE) => 2.3 + s.h,
    update() { top.needsUpdate = true; },
    cutHeat(t) {
      const f = clamp01((t - CUT[0]) / (CUT[1] - CUT[0])) * (frames.length - 1), i = Math.min(frames.length - 2, Math.floor(f)), k = f - i;
      for (let n = 0; n < CX * CY; n++) cut.image.data[n] = mix(frames[i][n], frames[i + 1][n], k);
      cut.needsUpdate = true;
    },
  };
}
