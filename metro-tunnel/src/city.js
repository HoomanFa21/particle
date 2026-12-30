// The living city above: houses, trees, lamps and traffic that never stops.
import * as THREE from "three";
import { patch, lit, box, merge, seeded, shadowed, AMBER } from "./kit.js";
import { SHAFT, STATION, STATE, mix, smooth } from "./state.js";

export function makeCity(scene) {
  const rnd = seeded(77), m4 = new THREE.Matrix4(), c = new THREE.Color();
  // ---- houses
  const cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), list = [];
  const COLORS = [0xb9a48e, 0x8fa1ad, 0xc9bfae, 0x73899a, 0xa88672, 0xd2cabd, 0x5f7688];
  for (const [z, lo, hi, depth] of [[-15, 8, 17, 9], [-27, 14, 27, 10], [-41, 20, 40, 12]]) {
    for (let x = -88; x < 118; ) { const w = 6 + rnd() * 6; list.push([x + w / 2, z - depth / 2, w - (rnd() < 0.3 ? 1.6 : 0.25), Math.round(mix(lo, hi, rnd() ** 1.3) / 3) * 3 + 1, depth, COLORS[Math.floor(rnd() * COLORS.length)]]); x += w; }
  }
  const houses = new THREE.InstancedMesh(cube, patch(lit(0xffffff, { roughness: 0.85 }), {
    key: "house", vertexHead: "varying vec3 vN; varying float vSeed;", vertex: "vN = normal; vSeed = instanceMatrix[3].x;",
    head: "varying vec3 vN; varying float vSeed; float lamp = 0.;",
    color: `if (abs(vN.y) < .5) { vec2 p = vec2(abs(vN.z) > .5 ? vW.x : vW.z, vW.y); vec2 q = vec2((p.x - vSeed) / 1.5, (p.y - .6) / 3.), i = floor(q), e = abs(fract(q) - .5);
        float glass = step(e.x, .30) * step(e.y, .29); if (p.y < 3.4) glass = step(e.x, .44) * step(.6, p.y) * step(p.y, 2.7);
        float on = step(.70, h21(i + floor(vSeed * 3.))) ; lamp = glass * on;
        diffuseColor.rgb = mix(diffuseColor.rgb * (.86 + .1 * vn(p * 2.)) * (1. - .2 * step(.46, e.y)), vec3(.045,.085,.13), glass); } else diffuseColor.rgb *= .55;`,
    glow: "totalEmissiveRadiance += lamp * vec3(1., .62, .26) * .75;",
  }), list.length);
  list.forEach(([x, z, w, h, d, color], i) => { houses.setMatrixAt(i, m4.makeScale(w, h, d).setPosition(x, 0, z)); houses.setColorAt(i, c.set(color)); });
  houses.castShadow = houses.receiveShadow = true;
  houses.frustumCulled = false;
  scene.add(houses);
  // roof boxes
  const roofs = new THREE.InstancedMesh(cube, lit(0x4c5b67), list.length);
  list.forEach(([x, z, w, h], i) => roofs.setMatrixAt(i, m4.makeScale(w * 0.3, 1.2, 2.4).setPosition(x + (i % 3 - 1) * w * 0.2, h, z)));
  roofs.frustumCulled = false;
  scene.add(roofs);

  // ---- trees and lamps
  const inPit = (x) => (x > SHAFT[0] - 2 && x < SHAFT[1] + 2) || (x > STATION[0] - 2 && x < STATION[1] + 2);
  const spots = [];
  for (let x = -70; x < 100; x += 6.4) { if (!inPit(x) && Math.round(x / 6.4) % 2) spots.push([x + rnd() * 1.5, -2.6, 0.72]); spots.push([x + 3 + rnd() * 1.5, -13.2, 0.8]); }
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.5, 1), lit(0xffffff, { flatShading: true, roughness: 1 }), spots.length * 2);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.18, 2.2, 7).translate(0, 1.1, 0), lit(0x5b4433), spots.length);
  spots.forEach(([x, z, s], i) => {
    trunk.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(x, 0, z));
    crown.setMatrixAt(2 * i, m4.makeScale(s, s * 1.1, s).setPosition(x, 3.2 * s, z));
    crown.setMatrixAt(2 * i + 1, m4.makeScale(s * 0.7, s * 0.75, s * 0.7).setPosition(x + 0.5, 4.6 * s, z - 0.2));
    for (const k of [0, 1]) crown.setColorAt(2 * i + k, c.setRGB(0.10 + 0.05 * rnd(), 0.24 + 0.08 * rnd(), 0.13));
  });
  for (const m of [crown, trunk]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }
  const lamp = merge([new THREE.CylinderGeometry(0.06, 0.09, 5.6, 6).translate(0, 2.8, 0), new THREE.BoxGeometry(0.12, 0.1, 1.7).translate(0, 5.6, -0.7)]);
  const posts = [], N = 15;
  const post = new THREE.InstancedMesh(lamp, lit(0x35434f), N), bulb = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.12, 0.6), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), N);
  for (let i = 0; i < N; i++) { const x = -68 + i * 11.6; posts.push(x); post.setMatrixAt(i, m4.makeTranslation(x, 0, -4.7)); bulb.setMatrixAt(i, m4.makeTranslation(x, 5.5, -6.2)); }
  for (const m of [post, bulb]) { m.frustumCulled = false; scene.add(m); }

  // ---- traffic
  const bodyG = merge([new THREE.BoxGeometry(4.3, 0.72, 1.8).translate(0, 0.68, 0), new THREE.BoxGeometry(2.3, 0.2, 1.5).translate(-0.2, 1.62, 0)]);
  const glassG = new THREE.BoxGeometry(2.5, 0.55, 1.6).translate(-0.2, 1.28, 0);
  const wheelG = merge([[-1.35, 0.85], [1.35, 0.85], [-1.35, -0.85], [1.35, -0.85]].map(([x, z]) => new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12).rotateX(Math.PI / 2).translate(x, 0.36, z)));
  const lightG = merge([-0.6, 0.6].map((z) => new THREE.BoxGeometry(0.08, 0.2, 0.4).translate(2.16, 0.78, z)));
  const tailG = merge([-0.6, 0.6].map((z) => new THREE.BoxGeometry(0.08, 0.2, 0.4).translate(-2.16, 0.78, z)));
  const shadeG = new THREE.PlaneGeometry(4.9, 2.3).rotateX(-Math.PI / 2).translate(0, 0.02, 0);
  const CARS = 30, SPAN = 190;
  const parts = [[bodyG, lit(0xffffff, { roughness: 0.4 })], [glassG, lit(0x16222e, { roughness: 0.25 })], [wheelG, lit(0x11161b)], [lightG, new THREE.MeshBasicMaterial({ color: 0xfff1cf })], [tailG, new THREE.MeshBasicMaterial({ color: 0xff4a36 })], [shadeG, new THREE.MeshBasicMaterial({ color: 0x02060c, transparent: true, opacity: 0.45, depthWrite: false })]]
    .map(([g, m]) => { const i = new THREE.InstancedMesh(g, m, CARS); i.frustumCulled = false; scene.add(i); return i; });
  const paint = [0xe9edf0, 0x2f7fb5, 0xc23f35, 0xdfe3e6, 0x3a4752, 0x4c9a86, 0xb9c3ca];
  const cars = Array.from({ length: CARS }, (_, i) => ({ dir: i % 2 ? 1 : -1, at: (Math.floor(i / 2) + 0.15 + 0.5 * rnd()) * (SPAN / (CARS / 2)), big: i % 9 === 4 }));
  cars.forEach((k, i) => parts[0].setColorAt(i, c.set(k.big ? 0xd9dfe3 : paint[i % paint.length])));

  // ---- the site above the shaft: hoarding, portal crane, soil hopper
  const amber = lit(AMBER), site = new THREE.Group(), cx = (SHAFT[0] + SHAFT[1]) / 2;
  const crane = new THREE.Group();
  for (const z of [0.9, -5.0]) for (const x of [-10.6, 10.6]) crane.add(box(0.5, 11, 0.5, amber, x, 5.5, z));
  for (const z of [0.9, -5.0]) crane.add(box(22, 0.7, 0.6, amber, 0, 11.2, z));
  for (const x of [-10.6, 10.6]) crane.add(box(0.5, 0.6, 6.4, amber, x, 11.2, -2));
  const crane2 = crane.clone();
  crane.position.x = cx;
  crane2.position.x = STATION[0] + 6.5;
  site.add(crane);
  for (let x = SHAFT[0]; x <= SHAFT[1] + 0.1; x += 3) site.add(box(2.8, 1.1, 0.08, lit(0xd9dfe2), x, 0.6, -5.1));
  scene.add(shadowed(site), shadowed(crane2));

  return (t, s) => {
    cars.forEach((k, i) => {
      const u = (((k.at + s * (k.dir > 0 ? 6.2 : 5.4)) % SPAN) + SPAN) % SPAN, x = 12 + k.dir * (u - SPAN / 2);
      m4.makeRotationY(k.dir > 0 ? 0 : Math.PI);
      if (k.big) m4.scale(new THREE.Vector3(1.7, 1.55, 1.15));
      m4.setPosition(x, 0, k.dir > 0 ? -7.05 : -9.95);
      parts.forEach((p) => p.setMatrixAt(i, m4));
    });
    parts.forEach((p) => (p.instanceMatrix.needsUpdate = true));
    const up = STATE.shaft(t);
    site.visible = up > 0.01;
    site.scale.y = Math.max(0.01, smooth(0.0, 0.5, up));
    const lift = smooth(97.6, 99, t) * (1 - smooth(101.6, 102.6, t));
    crane2.visible = lift > 0.01;
    crane2.scale.y = Math.max(0.01, lift);
  };
}
