// The turbine on its three-legged jacket. Metres; the sea is at y = 0, the camera's side is +z.
import * as THREE from "three";
import { steel, wet, tube } from "./kit.js";
import { makeJoint, r as BRACE } from "./joint.js";
import { BED } from "./sea.js";

export const HUB = 84, TOP = 13;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const spread = (y) => 14.5 + ((y - BED) / (TOP - BED)) * (8 - 14.5);
const LEGS = [[-Math.sqrt(3) / 2, 0.5], [Math.sqrt(3) / 2, 0.5], [0, -1]];
const at = (i, y) => V(LEGS[i][0] * spread(y), y, LEGS[i][1] * spread(y));

function airfoil(chord, thickness, camber = 0.03, n = 22) {
  const up = [], down = [];
  for (let i = 0; i <= n; i++) {
    const u = (1 - Math.cos((i / n) * Math.PI)) / 2, half = 5 * thickness * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4), mid = 4 * camber * u * (1 - u);
    up.push([(u - 0.35) * chord, (mid + half) * chord]); down.push([(u - 0.35) * chord, (mid - half) * chord]);
  }
  return [...up, ...down.reverse().slice(1, -1)];
}
function blade(length) {
  const key = [[0.03, 2.6, 0.95, 0.32], [0.14, 4.4, 0.5, 0.3], [0.25, 5.6, 0.3, 0.22], [0.45, 4.4, 0.22, 0.12], [0.7, 3, 0.19, 0.06], [0.9, 2, 0.17, 0.02], [1, 0.5, 0.16, 0]];
  const curve = [1, 2, 3].map((c) => new THREE.SplineCurve(key.map((k) => new THREE.Vector2(k[0], k[c]))));
  const rings = Array.from({ length: 33 }, (_, i) => { const [p, t, w] = curve.map((s) => s.getPoint(i / 32)); return airfoil(p.y, t.y).map(([x, z]) => [x * Math.cos(w.y) - z * Math.sin(w.y), p.x * length, x * Math.sin(w.y) + z * Math.cos(w.y)]); });
  const n = rings[0].length, index = [];
  for (let a = 0; a < 32; a++) for (let i = 0; i < n; i++) { const p = a * n + i, q = a * n + ((i + 1) % n); index.push(p, p + n, q, q, p + n, q + n); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(rings.flat(2), 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

export function makeStructure(scene) {
  const root = new THREE.Group(); root.matrixAutoUpdate = false;
  const metal = wet(steel()), thin = wet(steel(0x8096a2)), white = new THREE.MeshStandardMaterial({ color: 0xe9eef0, roughness: 0.42, metalness: 0.1, side: THREE.DoubleSide });
  const LEVELS = [-36, -21.5, -7.2, 10], GAP = 0.95, HERO = [0, 1, 2]; // leg 0, towards leg 1, third bay

  // the joint of the main shot, set into leg 0
  const node = at(0, LEVELS[2] + GAP), far = at(1, LEVELS[3] - GAP), up = at(0, TOP).sub(at(0, BED)).normalize();
  const dir = far.clone().sub(node), length = dir.length(); dir.normalize();
  const theta = Math.acos(dir.dot(up)), ex = dir.clone().addScaledVector(up, -Math.cos(theta)).normalize(), ez = new THREE.Vector3().crossVectors(ex, up);
  const below = 7, above = 7, joint = makeJoint(theta, length, below, above);
  joint.group.matrixAutoUpdate = false;
  joint.group.matrix.makeBasis(ex, up, ez).setPosition(node);
  root.add(joint.group);

  LEGS.forEach((_, i) => {
    const a = at(i, BED - 2), b = at(i, TOP);
    if (i === 0) root.add(tube(a, node.clone().addScaledVector(up, -below), 0.9, metal, 48), tube(node.clone().addScaledVector(up, above), b, 0.9, metal, 48));
    else root.add(tube(a, b, 0.9, metal, 48));
    root.add(tube(at(i, BED - 1), at(i, BED + 2.6), 1.45, metal, 48)); // pile sleeve
    const j = (i + 1) % 3;
    for (let k = 0; k < 3; k++) {
      const [lo, hi] = [LEVELS[k] + GAP, LEVELS[k + 1] - GAP];
      if (!(i === HERO[0] && j === HERO[1] && k === HERO[2])) root.add(tube(at(i, lo), at(j, hi), BRACE, thin));
      root.add(tube(at(j, lo), at(i, hi), BRACE, thin));
    }
    for (const y of [-30, -27.4, -14, -11.6]) { const p = at(i, y), m = tube(V(p.x * 1.075, y - 0.6, p.z * 1.075), V(p.x * 1.075, y + 0.6, p.z * 1.075), 0.15, white, 12); root.add(m); } // anodes
  });

  // deck, transition piece, tower, nacelle, rotor
  const tri = new THREE.Shape(); [0, 1, 2].forEach((i) => { const p = at(i, TOP); i ? tri.lineTo(p.x * 1.3, -p.z * 1.3) : tri.moveTo(p.x * 1.3, -p.z * 1.3); }); tri.closePath();
  const deck = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.7, bevelEnabled: false }).rotateX(-Math.PI / 2), metal); deck.position.y = TOP; root.add(deck);
  for (let i = 0; i < 3; i++) root.add(tube(at(i, TOP), V(0, TOP + 7, 0).add(V(LEGS[i][0] * 2, 0, LEGS[i][1] * 2)), 0.75, metal));
  const cyl = (r1, r2, h, y, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 64), m); c.position.y = y + h / 2; root.add(c); return c; };
  cyl(3, 3.2, 8, TOP, white); cyl(3.5, 3.5, 0.4, TOP + 8, metal); cyl(1.9, 2.9, HUB - TOP - 10, TOP + 8.4, white);
  for (let i = 0; i < 3; i++) for (const k of [0, 1, 2, 3, 4, 5]) { const a = at(i, TOP).multiplyScalar(1.26), b = at((i + 1) % 3, TOP).multiplyScalar(1.26), p = a.lerp(b, k / 6); p.y = TOP + 0.7; root.add(tube(p, V(p.x, TOP + 1.9, p.z), 0.05, white, 6)); }
  for (let i = 0; i < 3; i++) { const a = at(i, TOP).multiplyScalar(1.26), b = at((i + 1) % 3, TOP).multiplyScalar(1.26); a.y = b.y = TOP + 1.9; root.add(tube(a, b, 0.06, white, 6)); }
  const nac = new THREE.Mesh(new THREE.CapsuleGeometry(2.5, 7.5, 12, 32).rotateX(Math.PI / 2), white); nac.scale.set(1, 1.05, 1); nac.position.set(0, HUB, -1.5); root.add(nac);
  const rotor = new THREE.Group(); rotor.position.set(0, HUB, 5.4);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(2.2, 32, 24), white); hub.scale.z = 1.35; rotor.add(hub);
  const bg = blade(56); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(bg, white); m.rotation.z = (i * 2 * Math.PI) / 3; rotor.add(m); }
  root.add(rotor);
  root.traverse((m) => { if (m.isMesh && !m.material.transparent) m.castShadow = m.receiveShadow = true; });
  joint.flow.traverse((m) => { m.castShadow = false; });
  scene.add(root);

  // the whole frame leans a little with every wave, more at the top; drawn larger than life
  const shear = new THREE.Matrix4();
  return { root, rotor, joint, at, node,
    lean(k) { shear.set(1, k, 0, -k * BED, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); root.matrix.copy(shear); root.matrixWorldNeedsUpdate = true; },
    place: (p) => joint.group.localToWorld(p.clone()), still: (x, y, z) => V(x, y, z).applyMatrix4(joint.group.matrix) };
}
