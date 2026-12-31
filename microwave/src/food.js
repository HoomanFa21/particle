// A whole roast chicken on a plate (and, for a few seconds, a drumstick and a flat fillet).
// The skin carries the schematic temperature; the food's own colours stay visible under it.
import * as THREE from "three";
import { NX, NZ, REACH, CX, CY, CUT, CUTS, clamp01, mix } from "./physics.js";
import { lit, patch } from "./kit.js";
import { SOLIDS, mesh, halfAt } from "./chicken.js";
export { topOf } from "./chicken.js";
export const SIZE = { a: 8.6, b: 6.4, h: 7.2 };
// half length, half width, height of each piece
export const PIECES = { whole: SIZE, leg: { a: 6.6, b: 3.2, h: 5.2 }, fillet: { a: 7.4, b: 4.4, h: 1.9 } };
const SLICE = 1.7, WIDE = 10; // the cut goes through one breast; the cut's grid is 2 * WIDE long

export function makeFood(scene) {
  const texture = (w, h) => { const t = new THREE.DataTexture(new Float32Array(w * h), w, h, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const top = texture(NX, NZ), cut = texture(CX, CY), solid = (x, y) => halfAt(x, y, SLICE), frames = CUTS(WIDE, SIZE.h, solid);
  const u = { uTop: { value: top }, uCutT: { value: cut }, uNatural: { value: 0 }, uCold: { value: 1 }, uSheen: { value: 1 }, uTint: { value: 1 }, uSect: { value: 0 }, uHalf: { value: 0 }, uH: { value: SIZE.h } };
  const head = `uniform sampler2D uTop, uCutT; uniform float uNatural, uCold, uSheen, uTint, uSect, uHalf, uH;
    float heatAt(vec3 p){
      float t = texture2D(uTop, p.xz / ${(2 * REACH).toFixed(1)} + .5).r, k = clamp(p.y / uH, 0., 1.);
      t *= mix(.72, 1., smoothstep(0., .7, k)) * (1. - .6 * smoothstep(7.6, 8.8, p.x)); // dry bone ends hardly heat
      return mix(t, texture2D(uCutT, vec2(p.x / ${(2 * WIDE).toFixed(1)} + .5, k)).r, uSect); }
    float hotAt(float T){ return smoothstep(.36, .60, T); }
    float coldAt(float T){ return (1. - smoothstep(.12, .38, T)) * (1. - uNatural); }
    float coldSkin(vec3 p){ return uCold * (1. - smoothstep(.16, .42, heatAt(p))); }
    vec3 ember(float T){ return mix(vec3(1.,.24,.010), vec3(.95,.02,.006), smoothstep(.48, .80, T)); }
    vec3 warm(vec3 own, vec3 p, float cold, float light){ // the food keeps its colour: a blue cast where cold, orange to red where hot
      float T = heatAt(p), g = dot(own, vec3(.3,.5,.2));
      vec3 c = mix(own, mix(own, vec3(.025,.17,.85) * (.25 + 1. * g), cold), coldAt(T) * uTint); // cold 0: chilled() and the sheen do it; 1: plain blue
      return mix(c, ember(T) * light, .93 * hotAt(T) * uTint); }
    // cold leftover skin: dull, paler, with a little set fat
    vec3 chilled(vec3 own, vec3 p, float n){ float g = dot(own, vec3(.3,.5,.2)); vec3 c = mix(own, vec3(.54,.365,.215) * (.42 + 1.7 * g), .74);
      c = mix(c, vec3(.62,.47,.31), .42 * smoothstep(.40, .80, n));
      return mix(own, c, coldSkin(p)); }
    float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float n3(vec3 p){ p += 40.; vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(1., 0.);
      return mix(mix(mix(h31(i), h31(i + o.xyy), f.x), mix(h31(i + o.yxy), h31(i + o.xxy), f.x), f.y), mix(mix(h31(i + o.yyx), h31(i + o.xyx), f.x), mix(h31(i + o.yxx), h31(i + o.xxx), f.x), f.y), f.z); }
    float skin(vec3 p){ return .55 * n3(p * .55) + .28 * n3(p * 1.5) + .17 * n3(p * 5.); }`;
  // hot places glow; cold ones get a blue sheen along the edges
  const glow = (k, sheen) => `{ float T = heatAt(vL), f = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.4); totalEmissiveRadiance += uTint * (ember(T) * hotAt(T) * ${k.toFixed(2)} * (.35 + .65 * smoothstep(.5, .9, T)) + vec3(.01,.22,1.) * uSheen * coldAt(T) * f * ${sheen.toFixed(2)}); }`;
  // golden skin: browner on top and where the noise says so, paler in the folds; cream bone ends
  const skinM = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.34, envMapIntensity: 0.9 }), {
    uniforms: u, head, discard: `uHalf > .5 && vL.z > ${SLICE.toFixed(2)}`, key: "skin",
    color: `{ float open = vColor.r, bone = vColor.g, n = skin(vL);
      vec3 own = mix(vec3(.74,.36,.085), vec3(.52,.165,.026), smoothstep(.30, .62, n));
      own = mix(own, vec3(.20,.045,.009), .9 * smoothstep(.45, .85, n + .26 * smoothstep(.35, 1., vL.y / uH) - .05));
      own = chilled(own, vL, .6 * n3(vL * 1.3 + 9.) + .4 * n3(vL * 4.));
      own = mix(own, vec3(.86,.80,.66) * mix(1., .82, coldSkin(vL)), bone);
      float shade = mix(.42, 1.08, smoothstep(.35, .95, open));
      diffuseColor.rgb = warm(own, vL, .0, mix(.62, 1.15, smoothstep(.3, .7, n))) * shade; }`,
    glow: `{ vec3 q = vL * 5.; float e = .12, b = n3(q) + .5 * n3(q * 2.7), w = 1. - vColor.g;
      vec3 d = vec3(n3(q + vec3(e,0,0)) + .5 * n3((q + vec3(e,0,0)) * 2.7), n3(q + vec3(0,e,0)) + .5 * n3((q + vec3(0,e,0)) * 2.7), n3(q + vec3(0,0,e)) + .5 * n3((q + vec3(0,0,e)) * 2.7)) - b;
      roughnessFactor = mix(roughnessFactor, .62, uTint * hotAt(heatAt(vL))); // the heat view is less shiny
      roughnessFactor = mix(roughnessFactor, .97, coldSkin(vL));
      normal = normalize(normal - .11 * w / e * (mat3(viewMatrix) * d)); }${glow(0.42, 2.4)}` });
  // the cut face: pale meat with fibres, a brown line of skin round it
  const FW = 200, FH = 80, outline = texture(FW, FH);
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) outline.image.data[j * FW + i] = solid(-WIDE + (2 * WIDE * (i + 0.5)) / FW, (SIZE.h * 1.05 * (j + 0.5)) / FH);
  u.uOutline = { value: outline };
  const side = `texture2D(uOutline, vec2(vL.x / ${(2 * WIDE).toFixed(1)} + .5, vL.y / ${(SIZE.h * 1.05).toFixed(3)})).r`;
  const faceM = patch(lit(0xffffff, { roughness: 0.75, side: THREE.DoubleSide }), { uniforms: u, head: `uniform sampler2D uOutline;${head}`, discard: `${side} > 0.`, key: "face",
    color: `{ float e = ${side}, f = vn(vec2(vL.x * 1.1 + vL.y * .5, vL.y * 6. - vL.x * 1.6)), g = vn(vL.xy * 5.); vec3 own = mix(vec3(.74,.52,.33), vec3(.90,.74,.54), .7 * f + .3 * g);
      diffuseColor.rgb = mix(warm(own, vL, .9, mix(.72, 1.2, .7 * f + .3 * g)), vec3(.40,.11,.018), smoothstep(-.24, -.14, e)); }`, glow: glow(0.45, 0) });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2 * WIDE, SIZE.h * 1.05).translate(0, SIZE.h * 0.525, SLICE), faceM), section = new THREE.Group();
  section.add(face);

  // a deep blue glazed plate with a gold rim
  const lathe = (list, material) => new THREE.Mesh(new THREE.LatheGeometry(list.map(([x, y]) => new THREE.Vector2(x, y)), 128), material);
  const plate = lathe([[0, 0], [8.4, 0], [9.2, 0.12], [11.9, 1.05], [12.1, 1.2], [11.8, 1.26], [9.2, 0.46], [0, 0.42]], new THREE.MeshStandardMaterial({ color: 0x0a2f5e, roughness: 0.22, metalness: 0.15, envMapIntensity: 0.45, side: THREE.DoubleSide }));
  const gold = new THREE.Mesh(new THREE.TorusGeometry(12.0, 0.17, 12, 128).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffb347, roughness: 0.24, metalness: 1 }));
  gold.position.y = 1.22;
  plate.add(gold);
  plate.position.y = 1.85;
  const lump = new THREE.Group(), pieces = Object.fromEntries(Object.entries(SOLIDS).map(([k, s]) => [k, new THREE.Mesh(mesh(s), skinM)]));
  lump.position.y = 2.3;
  lump.add(...Object.values(pieces), section);
  const all = new THREE.Group(), group = new THREE.Group();
  all.add(plate, lump);
  group.add(all);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = o !== face; o.receiveShadow = true; o.frustumCulled = false; } });
  scene.add(group);
  return {
    group, all, u, heat: top.image.data, section,
    // how much of each piece is on the plate, 0..1 each
    show(parts, h) { for (const k in pieces) { const v = parts[k] ?? 0; pieces[k].visible = v > 0.01; pieces[k].scale.setScalar(Math.max(v, 0.01)); } u.uH.value = h; },
    update() { top.needsUpdate = true; },
    cutHeat(t) {
      const f = clamp01((t - CUT[0]) / (CUT[1] - CUT[0])) * (frames.length - 1), i = Math.min(frames.length - 2, Math.floor(f)), k = f - i;
      for (let n = 0; n < CX * CY; n++) cut.image.data[n] = mix(frames[i][n], frames[i + 1][n], k);
      cut.needsUpdate = true;
    },
  };
}
