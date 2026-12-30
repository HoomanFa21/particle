// The tunnel wall: concrete rings, the hero ring that is built piece by piece, and what is fitted inside later.
import * as THREE from "three";
import { patch, lit, box, arc, merge, shadowed, CONCRETE, AMBER, STEEL } from "./kit.js";
import { AXIS, RING, RINGS, R_IN, R_OUT, HERO, ringStart, SHAFT, STATION, STATE, face, BUILD, clamp01, mix, smooth } from "./state.js";

const KEY = 24, SEG = (360 - KEY) / 7, KEY_AT = 52;
export const PIECES = [...Array.from({ length: 7 }, (_, i) => KEY_AT + KEY / 2 + SEG * (i + 0.5)), KEY_AT]; // centre angles, key last
export const ORDER = [4, 3, 5, 2, 6, 1, 0, 7];
const half = (i) => (i === 7 ? KEY : SEG) / 2;

const glow = { uJoint: { value: 0 }, uFlash: { value: 0 } };
const concrete = (open, key, flash = "0.") => patch(lit(CONCRETE, { roughness: 0.82, side: THREE.DoubleSide }), {
  uniforms: { uOpen: open, ...glow }, key: `ring-${key}`,
  vertexHead: "attribute vec3 aS; varying vec3 vS;", vertex: "vS = aS;",
  head: "uniform float uOpen, uJoint, uFlash; varying vec3 vS; float seam = 0., ringSeam = 0.;",
  discard: "vW.z > uOpen",
  color: `{ float w = ${RING.toFixed(2)}; float a = min(vS.x, vS.z - vS.x), b = min(vS.y, w - vS.y);
      ringSeam = 1. - smoothstep(.035, .06, b); seam = max(1. - smoothstep(.03, .05, a), ringSeam);
      diffuseColor.rgb *= (.90 + .16 * vn(vec2(vS.x, vS.y) * 2.4)) * (1. - .72 * seam); }`,
  glow: `totalEmissiveRadiance += vec3(1., .70, .26) * ringSeam * uJoint * 1.3 + vec3(1., .93, .8) * ${flash} * .13;`,
});

export function makeLining(scene) {
  const whole = merge(PIECES.map((a, i) => arc(a - half(i), a + half(i), R_IN, R_OUT, RING)));
  const cut = { value: 0 };
  const rings = new THREE.InstancedMesh(whole, concrete(cut, "std"), RINGS);
  // the cut edge of each ring, on the section plane
  const edgeG = merge([1, -1].map((s) => { const g = new THREE.PlaneGeometry(RING - 0.05, R_OUT - R_IN); g.translate(RING / 2, (s * (R_IN + R_OUT)) / 2, 0.012); return g; }));
  const edges = new THREE.InstancedMesh(edgeG, lit(0xd9dfe2, { roughness: 0.9 }), RINGS);
  const m4 = new THREE.Matrix4(), turn = [0, 38, -30, 62, 14, -52];
  for (const m of [rings, edges]) { m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }

  // ---- hero ring
  const open = { value: 4 }, hero = new THREE.Group();
  const pieces = PIECES.map((a, i) => { const m = new THREE.Mesh(arc(-half(i), half(i), R_IN, R_OUT, RING), concrete(open, "hero", "uFlash")); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; hero.add(m); return m; });
  hero.position.set(ringStart(HERO), AXIS, 0);
  scene.add(hero);
  const rad = Math.PI / 180, IN = -1.0;
  // pose of the piece in work: turn about the axis, reach inwards, slide along x
  const pose = (n, k) => {
    const goal = PIECES[ORDER[n]], start = -90, d = ((goal - start + 540) % 360) - 180, last = n === 7;
    const u = smooth(0, 0.28, k), v = smooth(0.24, last ? 0.58 : 0.7, k), w = smooth(last ? 0.56 : 0.68, last ? 0.76 : 0.97, k), x = last ? smooth(0.78, 0.98, k) : 1;
    return { goal, d, angle: start + d * v, reach: mix(IN, 0, w), slide: mix(-9, 0, u) + (last ? 0.32 * (1 - x) * smooth(0.2, 0.5, k) : 0) };
  };
  let arm = { angle: -90, reach: IN, slide: 0 };

  // ---- fitted after digging: floor, rails, power, duct, signals
  const X = STATION[1], L = X - SHAFT[1], mid = (X + SHAFT[1]) / 2, uGrow = {};
  const grown = (name, material, extra = "") => { uGrow[name] = { value: 0 }; return patch(material, { uniforms: { uTo: uGrow[name] }, head: "uniform float uTo;", discard: "vW.x > uTo", key: `grow${extra}`, color: extra }); };
  const fit = new THREE.Group(), slab = grown("floor", lit(0x8f999f)), rail = grown("rail", lit(0xdfe7ec, { roughness: 0.3, metalness: 0.4 })), tie = grown("tie", lit(0x59646d), "if (fract(vW.x / .9) > .42) discard;");
  const power = grown("power", lit(AMBER, { emissive: 0xf0a93c, emissiveIntensity: 0.55 })), duct = grown("duct", lit(STEEL, { roughness: 0.45 }));
  fit.add(box(L, 0.5, 3.6, slab, mid, -2.35, -0.95), box(L, 0.12, 2.3, tie, mid, -2.06, 0));
  for (const z of [-0.72, 0.72]) fit.add(box(L, 0.17, 0.1, rail, mid, -1.92, z));
  fit.add(box(L, 0.09, 0.09, power, mid, 2.25, 0));
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, STATION[0] - SHAFT[1], 20).rotateZ(Math.PI / 2), duct);
  pipe.position.set((STATION[0] + SHAFT[1]) / 2, 1.55, -2.05);
  fit.add(pipe);
  const signals = [];
  for (const x of [3.4, 14.2, 21.4]) {
    const g = new THREE.Group(), light = new THREE.MeshBasicMaterial({ color: 0x57f0a0 });
    g.add(box(0.36, 0.95, 0.22, lit(0x1b2630)), box(0.12, 1.4, 0.12, lit(0x44525d), 0, -1.1, 0), Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), light), {}));
    g.children[2].position.set(0, 0.2, 0.14);
    g.position.set(x, 0.1, -2.3);
    fit.add(g);
    signals.push(g);
  }
  fit.position.y = AXIS;
  scene.add(shadowed(fit));

  let last = "";
  return {
    pose: () => arm,
    set(t) {
      const n = STATE.rings(t), on = STATE.heroOn(t), key = `${n}${on}`;
      if (key !== last) {
        last = key;
        for (let j = 0; j < RINGS; j++) {
          const show = j < n && !(on && j === HERO);
          m4.makeRotationX(-turn[j % 6] * rad);
          if (!show) m4.makeScale(0, 0, 0);
          rings.setMatrixAt(j, m4.setPosition(ringStart(j), AXIS, 0));
          m4.identity(); if (!show) m4.makeScale(0, 0, 0);
          edges.setMatrixAt(j, m4.setPosition(ringStart(j) + 0.025, AXIS, 0));
        }
        rings.instanceMatrix.needsUpdate = edges.instanceMatrix.needsUpdate = true;
      }
      glow.uJoint.value = STATE.joints(t);
      glow.uFlash.value = STATE.ringFlash(t);
      hero.visible = on;
      open.value = STATE.heroOpen(t);
      arm = { angle: -90, reach: IN, slide: 0 };
      if (on) ORDER.forEach((p, i) => {
        const k = STATE.hero(t, i), m = pieces[p], q = pose(i, k);
        m.visible = k > 0;
        m.rotation.x = -q.angle * rad; // +angle runs from +z upwards
        m.position.set(q.slide, q.reach * Math.sin(q.angle * rad), q.reach * Math.cos(q.angle * rad));
        if (k <= 0) return;
        const back = i ? smooth(0, 0.22, k) : 1, before = i ? pose(i - 1, 1) : q; // first the arm returns for the next block
        arm = k < 0.24 ? { angle: -90 + before.d * (1 - back), reach: mix(0, IN, clamp01(back * 2)), slide: 0 } : { angle: q.angle, reach: q.reach, slide: q.slide };
      });
      if (t > 70.4) { const q = pose(7, 1), k = smooth(71, 73.4, t); arm = { angle: -90 + q.d * (1 - k), reach: mix(0, IN, smooth(70.4, 71.2, t)), slide: 0 }; }
      const to = (k) => mix(SHAFT[1], X, k), r = STATE.rails(t);
      fit.visible = r > 0;
      uGrow.floor.value = to(Math.min(1, r * 1.15)); uGrow.tie.value = to(r); uGrow.rail.value = to(clamp01(r * 1.2 - 0.2));
      uGrow.power.value = to(STATE.power(t)); uGrow.duct.value = to(STATE.air(t));
      signals.forEach((g, i) => { const k = clamp01(STATE.signal(t) * 3 - i); g.visible = k > 0.01; g.scale.setScalar(Math.max(0.01, k)); });
    },
  };
}
