// The station box fitted out, and the test train.
import * as THREE from "three";
import { lit, box, patch, shadowed, AMBER, STEEL } from "./kit.js";
import { AXIS, STATION, FLOOR, STATE, TRAIN, train, mix, smooth, clamp01 } from "./state.js";

export function makeStation(scene) {
  const [A, B] = STATION, L = B - A, mid = (A + B) / 2, PLAT = AXIS - 1.05, MEZZ = -7.2, wall = lit(0xb9c3c9), pale = lit(0xd5dbde), steel = lit(0x6f8291);
  // columns and the mezzanine go in from the surface
  const frame = new THREE.Group();
  for (let x = A + 5; x < B; x += 7.5) frame.add(box(0.7, MEZZ - FLOOR, 0.7, wall, x, (MEZZ + FLOOR) / 2, -8.6));
  frame.add(box(L, 0.55, 6.6, wall, mid, MEZZ, -8.6));
  // platform, stairs and the entrance come after the machine has left
  const fit = new THREE.Group();
  fit.add(box(L, PLAT - FLOOR, 9.9, pale, mid, (PLAT + FLOOR) / 2, -7.0), box(L, 0.04, 0.3, lit(AMBER), mid, PLAT + 0.03, -2.4));
  const flight = (x0, y0, x1, y1, z, n) => { for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; fit.add(box(Math.abs(x1 - x0) / n + 0.03, 0.42, 2.2, pale, mix(x0, x1, k), mix(y0, y1, k), z)); } const r = box(Math.hypot(x1 - x0, y1 - y0), 0.1, 0.08, steel, (x0 + x1) / 2, (y0 + y1) / 2 + 1.15, z + 1.1); r.rotation.z = Math.atan2(y1 - y0, x1 - x0); fit.add(r);
    const s = box(Math.hypot(x1 - x0, y1 - y0), 0.3, 2.3, steel, (x0 + x1) / 2, (y0 + y1) / 2 - 0.36, z); s.rotation.z = r.rotation.z; fit.add(s); };
  flight(A + 10.5, PLAT, A + 3.6, MEZZ, -4.1, 13);
  flight(A + 3.4, MEZZ, A + 11.6, 0, -3.6, 15);
  fit.add(box(3.4, 0.5, 2.6, wall, A + 2.2, MEZZ, -4.2));
  const kiosk = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: 0x9fd0ea, transparent: true, opacity: 0.42, roughness: 0.2 });
  kiosk.add(box(5.4, 0.25, 3.4, lit(0x24506e), 0, 3.3, 0), box(5.0, 3.1, 0.1, glass, 0, 1.6, -1.5), box(0.1, 3.1, 3, glass, -2.5, 1.6, 0));
  for (const x of [-2.5, 2.5]) for (const z of [-1.5, 1.5]) kiosk.add(box(0.16, 3.2, 0.16, steel, x, 1.6, z));
  const sign = box(1.5, 1.5, 0.16, lit(0x1f7fc0, { emissive: 0x1f7fc0, emissiveIntensity: 0.5 }), 3.4, 4.6, 1.2), m = [[-0.42, 0, 0.16, 0.9, 0], [0.42, 0, 0.16, 0.9, 0], [-0.2, 0.12, 0.15, 0.68, 0.55], [0.2, 0.12, 0.15, 0.68, -0.55]];
  kiosk.add(sign, box(0.16, 4, 0.16, steel, 3.4, 2, 1.2));
  for (const [x, y, w, h, r] of m) { const b = box(w, h, 0.06, new THREE.MeshBasicMaterial({ color: 0xffffff }), 3.4 + x, 4.6 + y, 1.31); b.rotation.z = r; kiosk.add(b); }
  kiosk.position.set(A + 11.5, 0, -3.2);
  fit.add(kiosk);
  const lamps = new THREE.MeshBasicMaterial({ color: 0xfff0d2 });
  for (let x = A + 3; x < B; x += 5) fit.add(box(3, 0.08, 0.35, lamps, x, MEZZ - 0.36, -6.2));
  // people waiting, once the line is open (not during the test run)
  const crowd = new THREE.Group();
  fit.add(crowd);
  for (let i = 0; i < 9; i++) { const g = new THREE.Group(), x = i < 4 ? A + 0.7 + i * 0.85 : A + 12.5 + i * 2.1, c = [0x2f7fb5, 0xc9583f, 0x4c9a86, 0xe3d7c2, 0x55616c][i % 5]; g.add(Object.assign(new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.85, 4, 10), lit(c)), {}), new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), lit(0xd9a784))); g.children[0].position.y = 0.72; g.children[1].position.y = 1.56; g.position.set(x, PLAT, -3.2 - (i % 3) * 1.1); crowd.add(g); }
  scene.add(shadowed(frame), shadowed(fit));

  // ---- test train: three cars, its nose towards +x like the machine before it
  const cars = new THREE.Group(), CAR = TRAIN / 3;
  const shell = patch(lit(0xffffff, { roughness: 0.35, metalness: 0.15 }), {
    key: "train", vertexHead: "varying vec3 vP;", vertex: "vP = position;", head: "varying vec3 vP; float win = 0.;",
    color: `{ float y = vP.y, u = fract((vP.x + 6.) / 2.05); vec3 c = vec3(.72,.77,.80); if (y < -.62) c = vec3(.95,.55,.13); if (y < -.86) c = vec3(.10,.14,.18);
      float side = step(1.33, abs(vP.z)); win = side * step(-.05, y) * step(y, .86) * step(.10, u) * step(u, .90) * step(abs(vP.x), 5.9);
      if (win > .5) c = vec3(.5,.36,.2); diffuseColor.rgb = c; }`,
    glow: "totalEmissiveRadiance += win * vec3(1., .74, .40) * .75;",
  });
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group();
    c.add(new THREE.Mesh(new THREE.BoxGeometry(CAR - 0.45, 2.75, 2.7), shell));
    for (const x of [-4.2, 4.2]) c.add(box(2.4, 0.5, 2.0, lit(0x1a232b), x, -1.5, 0));
    c.position.x = -CAR * (i + 0.5);
    cars.add(c);
  }
  const front = lit(0x101c28, { roughness: 0.2 }), beam = new THREE.MeshBasicMaterial({ color: 0xfff6dc });
  cars.add(box(0.08, 1.1, 2.2, front, -0.2, 0.55, 0), box(0.1, 0.22, 0.5, beam, -0.18, -0.75, 0.85), box(0.1, 0.22, 0.5, beam, -0.18, -0.75, -0.85));
  // a detailed nose, only for the cover: the film sees the train from the side
  const nose = new THREE.Group(), white = lit(0xe9eef1, { roughness: 0.3 }), glassy = lit(0x0d1a26, { roughness: 0.12, metalness: 0.3 });
  const rounded = (w, h, r, d, material, y, x) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }).rotateY(Math.PI / 2), material); m.position.set(x, y, 0); nose.add(m); };
  rounded(2.62, 2.7, 0.35, 0.3, white, 0, -0.25);
  rounded(2.2, 1.25, 0.22, 0.06, glassy, 0.38, 0.1);
  rounded(2.5, 0.2, 0.08, 0.05, lit(AMBER), -0.72, 0.1);
  rounded(2.3, 0.3, 0.1, 0.16, lit(0x1a232b), -1.2, 0.05);
  for (const z of [-0.95, 0.95]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), beam); l.scale.x = 0.4; l.position.set(0.16, -0.46, z); nose.add(l); }
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 32).rotateZ(Math.PI / 2), lit(0x1f7fc0, { emissive: 0x1f7fc0, emissiveIntensity: 0.4 }));
  badge.position.set(0.2, -0.42, 0); nose.add(badge);
  for (const [z, y, w, h, r] of [[0.17, 0, 0.07, 0.38, 0], [-0.17, 0, 0.07, 0.38, 0], [0.08, 0.05, 0.065, 0.29, 0.55], [-0.08, 0.05, 0.065, 0.29, -0.55]]) { const b = box(0.03, h, w, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.26, -0.42 + y, z); b.rotation.x = r; nose.add(b); }
  nose.visible = false;
  nose.name = "nose";
  cars.add(nose);
  cars.position.set(0, AXIS + 0.02, 0);
  scene.add(shadowed(cars));

  return (t) => {
    const k = STATE.frame(t), f = STATE.fit(t);
    frame.visible = k > 0.01;
    frame.scale.y = Math.max(0.01, k); frame.position.y = FLOOR * (1 - k);
    fit.visible = f > 0.01;
    fit.scale.y = Math.max(0.01, f); fit.position.y = FLOOR * (1 - f);
    crowd.visible = t > 113.2;
    crowd.children.forEach((g, i) => g.scale.setScalar(Math.max(0.01, smooth(113.2 + i * 0.1, 113.6 + i * 0.1, t))));
    const x = train(t);
    cars.position.x = x;
    cars.visible = t > 107.6 && x > -20 && x < 99;
  };
}
