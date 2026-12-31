// The oven: metal cavity, housing with door, waveguide, magnetron, turntable. The roof, the front
// and the door are cut away by a plane that sweeps from the front to the back.
import * as THREE from "three";
import { HALF } from "./physics.js";
import { box, lit, patch, shadowed } from "./kit.js";
export const TOP = 21, PORT = { x: 17, y: 14.5, z: -3 }, MAG = [26.4, 14.5, -3], RIGHT = 35;

export function makeOven(scene) {
  const cut = { value: 99 };
  const open = (m, key) => patch(m, { uniforms: { uCut: cut }, head: "uniform float uCut;", discard: "vW.z > uCut", key: `open-${key}` });
  const enamel = lit(0x39434f, { roughness: 0.4, metalness: 0.4, envMapIntensity: 0.6 }), shell = lit(0x123050, { roughness: 0.36, metalness: 0.45, envMapIntensity: 0.55 });
  const gold = lit(0xffb347, { roughness: 0.22, metalness: 1, emissive: 0x7a3f05, emissiveIntensity: 0.5 });
  const g = new THREE.Group();
  const W = 0.7;
  // cavity: floor, back, left wall, right wall with the opening of the waveguide
  g.add(box(2 * HALF + 2 * W, W, 2 * HALF + W, enamel, 0, -W / 2, -W / 2), box(2 * HALF + 2 * W, TOP, W, enamel, 0, TOP / 2, -HALF - W / 2), box(W, TOP, 2 * HALF, enamel, -HALF - W / 2, TOP / 2, 0));
  // a gold line along the cut edges, so the box reads at once
  g.add(box(2 * HALF + 2 * W, 0.22, W, gold, 0, TOP + 0.11, -HALF - W / 2), box(W, 0.22, 2 * HALF, gold, -HALF - W / 2, TOP + 0.11, 0), box(W, 0.22, 2 * HALF, gold, HALF + W / 2, TOP + 0.11, 0), box(2 * HALF + 2 * W, 0.3, 0.3, gold, 0, 0.1, HALF + 0.1));
  const px = HALF + W / 2, [p0, p1, q0, q1] = [PORT.y - 3, PORT.y + 3, PORT.z - 4.5, PORT.z + 4.5];
  g.add(box(W, p0, 2 * HALF, enamel, px, p0 / 2, 0), box(W, TOP - p1, 2 * HALF, enamel, px, (TOP + p1) / 2, 0), box(W, p1 - p0, q0 + HALF, enamel, px, PORT.y, (q0 - HALF) / 2), box(W, p1 - p0, HALF - q1, enamel, px, PORT.y, (HALF + q1) / 2));
  // housing
  const L = -HALF - 2.2, R = RIGHT, F = HALF + 0.2, w = R - L, cx = (R + L) / 2;
  g.add(box(w, 1.2, 2 * HALF + 3, shell, cx, -1.6, -1), box(0.8, TOP + 3, 2 * HALF + 3, shell, L, TOP / 2 - 0.2, -1), box(0.8, TOP + 3, 2 * HALF + 3, shell, R, TOP / 2 - 0.2, -1), box(w, TOP + 3, 0.8, shell, cx, TOP / 2 - 0.2, -HALF - 2.2));
  const roofM = open(shell.clone(), "a"), inner = open(enamel.clone(), "b"), black = open(lit(0x0a1018, { roughness: 0.25, metalness: 0.3 }), "a"), trim = open(lit(0xd9a24e, { roughness: 0.25, metalness: 1 }), "a"), glowing = open(lit(0x120a02, { emissive: 0xffa02e, emissiveIntensity: 1.6 }), "a");
  const roof = new THREE.Group();
  roof.add(box(w + 0.8, 0.9, 2 * HALF + 3.2, roofM, cx, TOP + 1.6, -1), box(2 * HALF + 2, W, 2 * HALF, inner, 0, TOP + W / 2, 0));
  // front frame and control panel
  const pw = R - HALF - 1;
  roof.add(box(pw, TOP + 3, 0.9, roofM, HALF + 1 + pw / 2, TOP / 2 - 0.2, F + 0.5), box(w, 1.4, 0.9, roofM, cx, TOP + 0.9, F + 0.5), box(w, 1.6, 0.9, roofM, cx, -1.2, F + 0.5), box(pw - 4, 4.4, 0.4, black, HALF + 1 + pw / 2, TOP - 3, F + 1.1));
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) roof.add(box(2.6, 1.7, 0.4, trim, HALF + 5.8 + i * 3.9, 12.4 - j * 2.7, F + 1.05));
  const SEG = { a: [0, 1.6, 1], b: [0.8, 0.8, 0], c: [0.8, -0.8, 0], d: [0, -1.6, 1], e: [-0.8, -0.8, 0], f: [-0.8, 0.8, 0], g: [0, 0, 1] }; // the clock says 2:00
  [["abged", -3.1], ["abcdef", 0.4], ["abcdef", 3.0]].forEach(([on, x0]) => { for (const k of on) { const [x, y, flat] = SEG[k]; roof.add(box(flat ? 1.2 : 0.24, flat ? 0.24 : 1.2, 0.1, glowing, HALF + 1 + pw / 2 + x0 + x * 0.9, TOP - 3 + y * 0.8, F + 1.36)); } });
  for (const y of [-0.6, 0.6]) roof.add(box(0.28, 0.28, 0.1, glowing, HALF + 1 + pw / 2 - 1.35, TOP - 3 + y, F + 1.36));
  // door, open to the left
  const door = new THREE.Group(), dw = 2 * HALF + 2.6;
  door.add(box(dw, 3, 1.4, roofM, dw / 2, TOP - 0.6, 0), box(dw, 3, 1.4, roofM, dw / 2, 0, 0), box(3.4, TOP + 2, 1.4, roofM, 1.7, TOP / 2 - 0.3, 0), box(3.4, TOP + 2, 1.4, roofM, dw - 1.7, TOP / 2 - 0.3, 0), box(dw - 6, TOP - 3, 0.5, black, dw / 2, TOP / 2 - 0.3, 0), box(0.8, TOP - 4, 1.2, trim, dw - 1.6, TOP / 2, 1.6));
  door.position.set(L, 0, F + 1);
  door.rotation.y = -1.95;
  roof.add(door);
  g.add(roof);

  // waveguide: a metal duct, open at the top towards us
  const duct = lit(0x7f909c, { roughness: 0.35, metalness: 0.6 }), m = new THREE.Group();
  const d0 = HALF + W, d1 = MAG[0] - 1.6, dl = d1 - d0 + 3.2, dx = d0 + dl / 2;
  m.add(box(dl, 0.4, 9.4, duct, dx, PORT.y - 3.2, PORT.z), box(dl, 6.4, 0.4, duct, dx, PORT.y, PORT.z - 4.7), box(dl, 2.2, 0.4, duct, dx, PORT.y - 2.1, PORT.z + 4.7), box(0.4, 6.4, 9.4, duct, d0 + dl, PORT.y, PORT.z));
  // magnetron: body between cooling fins, magnets, and the antenna that reaches into the duct
  const copper = lit(0xc98a4b, { roughness: 0.35, metalness: 0.75 }), steel = lit(0xa3b1bc, { roughness: 0.35, metalness: 0.7 }), pink = lit(0xe3d2c2, { roughness: 0.5 }), magnet = lit(0x3b4652, { roughness: 0.6 });
  const mag = new THREE.Group(), cyl = (r, h, mat, x) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40), mat); c.rotation.z = Math.PI / 2; c.position.x = x; return c; };
  mag.add(cyl(1.75, 6, copper, 3.4), cyl(3.1, 1.0, magnet, 0.8), cyl(3.1, 1.0, magnet, 6.0), cyl(0.75, 2.6, pink, -1.1), cyl(0.62, 1.1, copper, -2.7));
  for (let i = 0; i < 6; i++) mag.add(box(0.16, 5.6, 6.6, steel, 1.75 + i * 0.68, 0, 0));
  mag.add(box(6.6, 0.3, 7, steel, 3.4, -3.3, 0), box(0.3, 6.6, 7, steel, 6.75, 0, 0), box(1.2, 2.4, 3, magnet, 7.4, 0, 0));
  mag.position.set(MAG[0] - 1, MAG[1], MAG[2]);
  m.add(mag, box(9, 7.5, 9, magnet, 27.5, 2.8, 6), box(6.4, 5, 9.8, copper, 27.5, 3.2, 6), box(12, 0.4, 24, shell, 27, -0.7, 0));
  g.add(m);
  // turntable
  const glass = new THREE.MeshStandardMaterial({ color: 0x7fd0e6, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.26, depthWrite: false });
  const table = new THREE.Group(), disc = new THREE.Mesh(new THREE.CylinderGeometry(15.6, 15.2, 0.6, 96), glass), rim = new THREE.Mesh(new THREE.TorusGeometry(15.5, 0.28, 10, 96), glass.clone());
  rim.material.opacity = 0.7; rim.rotation.x = Math.PI / 2; rim.position.y = 0.4;
  table.add(disc, rim);
  for (let i = 0; i < 12; i++) { const r = box(2.4, 0.18, 0.28, rim.material, 13.6, 0.38, 0), k = new THREE.Group(); k.add(r); k.rotation.y = (i * Math.PI) / 6; table.add(k); }
  table.position.y = 1.5;
  g.add(cylinder(2.2, 1.2, magnet, 0.6));
  shadowed(g);
  scene.add(g, table);
  return { cut, table, roof, group: g };
}
function cylinder(r, h, mat, y) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32), mat); c.position.y = y; return c; }
