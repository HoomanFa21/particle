// The one turbine used in every shot: jacket foundation, tower, direct-drive
// nacelle and a three-bladed upwind rotor. 1 unit is roughly 10 m; sea level y = 0.
import * as THREE from "three";

export const HUB_Y = 15;
export const SEABED_Y = -4;

const std = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25, ...extra });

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

function bladeGeometry(length) {
  // span fraction, chord, thickness ratio, twist (rad)
  const stations = [
    [0.04, 0.55, 0.9, 0.32], [0.14, 0.95, 0.5, 0.3], [0.25, 1.35, 0.3, 0.22],
    [0.45, 1.05, 0.22, 0.12], [0.7, 0.7, 0.19, 0.06], [0.9, 0.45, 0.17, 0.02], [1.0, 0.1, 0.16, 0],
  ];
  const rings = stations.map(([s, chord, t, twist]) =>
    airfoil(chord, t).map(([x, z]) => [
      x * Math.cos(twist) - z * Math.sin(twist),
      s * length,
      x * Math.sin(twist) + z * Math.cos(twist),
    ]),
  );
  const n = rings[0].length;
  const positions = rings.flat(2);
  const index = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const a = r * n + i;
      const b = r * n + ((i + 1) % n);
      index.push(a, a + n, b, b, a + n, b + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const BLADE = bladeGeometry(11.5);

export function makeTurbine() {
  const root = new THREE.Group();
  const paint = std(0xdfe7ee, { side: THREE.DoubleSide });
  const jacket = std(0xe0b64a);
  const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const at = (leg, y) => {
    const half = 1.9 - ((y - SEABED_Y) / (2 - SEABED_Y)) * 0.95;
    return new THREE.Vector3(leg[0] * half, y, leg[1] * half);
  };
  const levels = [SEABED_Y, -1.9, 0.2, 2];
  for (let i = 0; i < 4; i++) {
    const a = legs[i];
    const b = legs[(i + 1) % 4];
    root.add(strut(at(a, SEABED_Y), at(a, 2), 0.14, jacket));
    for (let k = 0; k < levels.length - 1; k++) {
      root.add(strut(at(a, levels[k]), at(b, levels[k + 1]), 0.065, jacket));
      root.add(strut(at(b, levels[k]), at(a, levels[k + 1]), 0.065, jacket));
    }
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.4, 2.3), jacket);
  deck.position.y = 2.2;
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.62, HUB_Y - 3, 40), paint);
  tower.position.y = 2.4 + (HUB_Y - 3) / 2;
  root.add(deck, tower);

  const nacelle = new THREE.Group();
  nacelle.position.y = HUB_Y;
  const shell = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.45, 2.4), paint);
  shell.position.z = -0.6;
  const generator = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.6, 48), paint);
  generator.rotation.x = Math.PI / 2;
  generator.position.z = 0.9;
  nacelle.add(shell, generator);
  root.add(nacelle);

  const rotor = new THREE.Group();
  rotor.position.set(0, HUB_Y, 1.65);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.72, 32, 24), paint);
  hub.scale.z = 1.25;
  rotor.add(hub);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(BLADE, paint);
    blade.rotation.z = (i * Math.PI * 2) / 3;
    rotor.add(blade);
  }
  root.add(rotor);
  return { root, rotor };
}
