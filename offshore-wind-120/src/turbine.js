// The turbine used in every shot: jacket foundation, tower, direct-drive nacelle and a
// three-bladed upwind rotor. 1 unit is roughly 10 m; sea level y = 0; the wind comes from +z.
import * as THREE from "three";
import { C, std, box } from "./look.js";

export const HUB_Y = 15;
export const SEABED_Y = -4;
export const GEN_Z = 0.62; // rear face of the generator
export const GEN_SCALE = 0.265;

export function strut(a, b, radius, material) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), 10), material);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

export function airfoil(chord, thickness, camber = 0.03, n = 28) {
  const up = [];
  const down = [];
  for (let i = 0; i <= n; i++) {
    const u = (1 - Math.cos((i / n) * Math.PI)) / 2;
    const half = 5 * thickness * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
    const mid = 4 * camber * u * (1 - u);
    up.push([(u - 0.35) * chord, (mid + half) * chord]);
    down.push([(u - 0.35) * chord, (mid - half) * chord]);
  }
  return [...up, ...down.reverse().slice(1, -1)];
}

export function bladeGeometry(length) {
  // span fraction, chord, thickness ratio, twist (rad)
  const key = [
    [0.04, 0.55, 0.9, 0.32], [0.14, 0.95, 0.5, 0.3], [0.25, 1.35, 0.3, 0.22],
    [0.45, 1.05, 0.22, 0.12], [0.7, 0.7, 0.19, 0.06], [0.9, 0.45, 0.17, 0.02], [1.0, 0.1, 0.16, 0],
  ];
  const curve = [1, 2, 3].map((c) => new THREE.SplineCurve(key.map((k) => new THREE.Vector2(k[0], k[c]))));
  const rings = Array.from({ length: 37 }, (_, i) => {
    const [p, t, w] = curve.map((s) => s.getPoint(i / 36));
    return airfoil(p.y, t.y).map(([x, z]) => [x * Math.cos(w.y) - z * Math.sin(w.y), p.x * length, x * Math.sin(w.y) + z * Math.cos(w.y)]);
  });
  const n = rings[0].length;
  const index = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const a = r * n + i;
      const b = r * n + ((i + 1) % n);
      index.push(a, a + n, b, b, a + n, b + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(rings.flat(2), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const BLADE = bladeGeometry(11.5);

// Half of the nacelle cover, as a thick shell, on the side given by sign (+1 is +x).
function coverHalf(sign, material) {
  const h = 1.18, r = 0.5, t = 0.09, L = 4.0;
  const s = new THREE.Shape();
  s.moveTo(0, h).lineTo(h - r, h).absarc(h - r, h - r, r, Math.PI / 2, 0, true).lineTo(h, -(h - r))
    .absarc(h - r, -(h - r), r, 0, -Math.PI / 2, true).lineTo(0, -h).lineTo(0, -h + t).lineTo(h - r, -h + t)
    .absarc(h - r, -(h - r), r - t, -Math.PI / 2, 0, false).lineTo(h - t, h - r)
    .absarc(h - r, h - r, r - t, 0, Math.PI / 2, false).lineTo(0, h - t).closePath();
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false, curveSegments: 72 }), material);
  wall.position.z = GEN_Z - 0.05 - L;
  const capShape = new THREE.Shape().moveTo(0, h).lineTo(h - r, h).absarc(h - r, h - r, r, Math.PI / 2, 0, true)
    .lineTo(h, -(h - r)).absarc(h - r, -(h - r), r, 0, -Math.PI / 2, true).lineTo(0, -h).closePath();
  const cap = new THREE.Mesh(new THREE.ExtrudeGeometry(capShape, { depth: t, bevelEnabled: false, curveSegments: 72 }), material);
  cap.position.z = GEN_Z - 0.05 - L - t;
  const g = new THREE.Group();
  g.add(wall, cap);
  g.scale.x = sign;
  return g;
}

const group = (...m) => { const g = new THREE.Group(); g.add(...m); return g; };

// detailed: opening covers, split tower and room for the generator (the hero turbine)
export function makeTurbine(detailed = false) {
  const root = new THREE.Group();
  const paint = () => std(C.steel, { side: THREE.DoubleSide });
  const shared = paint();
  const steel = std(C.jacket, { roughness: 0.6 });
  const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const at = (leg, y) => {
    const half = 1.9 - ((y - SEABED_Y) / (2 - SEABED_Y)) * 0.95;
    return new THREE.Vector3(leg[0] * half, y, leg[1] * half);
  };
  const levels = [SEABED_Y, -1.9, 0.2, 2];
  for (let i = 0; i < 4; i++) {
    const a = legs[i];
    const b = legs[(i + 1) % 4];
    root.add(strut(at(a, SEABED_Y - 0.3), at(a, 2), 0.14, steel));
    for (let k = 0; k < levels.length - 1; k++) {
      root.add(strut(at(a, levels[k]), at(b, levels[k + 1]), 0.06, steel), strut(at(b, levels[k]), at(a, levels[k + 1]), 0.06, steel));
    }
  }
  root.add(box(2.4, 0.16, 2.4, steel, 0, 2.05, 0));
  const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.85, 0.5, 40, 1, true), steel);
  tp.position.y = 2.35;

  const parts = { root };
  const towerHalf = (start, mat) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.62, HUB_Y - 3.32, 40, 1, true, start, Math.PI), mat);
    m.position.y = 2.08 + (HUB_Y - 3.32) / 2;
    return m;
  };
  parts.towerNear = towerHalf(0, detailed ? paint() : shared); // +x half
  root.add(towerHalf(Math.PI, shared), parts.towerNear, detailed ? new THREE.Group() : tp);

  const yaw = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.1, 40), std(C.steelDark));
  yaw.position.y = HUB_Y - 1.23;
  root.add(yaw);

  const nacelle = new THREE.Group();
  nacelle.position.y = HUB_Y;
  parts.coverNear = coverHalf(1, detailed ? paint() : shared);
  parts.coverFar = coverHalf(-1, detailed ? paint() : shared);
  nacelle.add(parts.coverNear, parts.coverFar);
  root.add(nacelle);

  // everything here turns together: blades, hub, front dish and the generator drum
  const rotor = new THREE.Group();
  rotor.position.set(0, HUB_Y, 0);
  const spinner = new THREE.Group();
  spinner.position.z = 2.05;
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.8, 40, 28), shared);
  hub.scale.z = 1.25;
  spinner.add(hub);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(BLADE, shared);
    blade.rotation.z = (i * Math.PI * 2) / 3;
    spinner.add(blade);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.3, 0.72, 56, 1, true), shared);
  neck.rotation.x = Math.PI / 2;
  neck.position.z = GEN_Z + 0.3 + 0.36;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.305, 1.305, 0.3, 72, 1, true), shared);
  drum.rotation.x = Math.PI / 2;
  drum.position.z = GEN_Z + 0.15;
  rotor.add(spinner, neck, drum);
  root.add(rotor);
  Object.assign(parts, { rotor, spinner, nacelle });
  root.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  // a curved shell lit at a grazing angle bands with shadow maps
  if (detailed) parts.coverFar.traverse((m) => (m.receiveShadow = false));
  return parts;
}

// Fade a set of objects that own their materials.
export function setOpacity(objects, k) {
  for (const o of objects) {
    o.visible = k > 0.004;
    o.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = k > 0.5;
      const next = k < 0.996;
      if (m.material.transparent !== next) { m.material.transparent = next; m.material.needsUpdate = true; }
      m.material.opacity = k;
    });
  }
}
