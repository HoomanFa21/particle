// The direct-drive generator in its own units (outer radius 4.9), axis along z, open side
// facing -z (into the nacelle). Outer ring with magnets turns; the wound stator is fixed.
import * as THREE from "three";
import { mergeGeometries } from "../node_modules/three/examples/jsm/utils/BufferGeometryUtils.js";
import { C, std, flat, box } from "./look.js";

export const POLES = 32;
export const COILS = 24;

const ring = (r0, r1, depth, material, bevel = 0) => {
  const s = new THREE.Shape().absarc(0, 0, r1 - bevel, 0, Math.PI * 2);
  s.holes.push(new THREE.Path().absarc(0, 0, r0 + bevel, 0, Math.PI * 2, true));
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 120 }), material);
};

export function makeGenerator() {
  const rotor = new THREE.Group();
  const stator = new THREE.Group();

  // --- turning
  const yoke = ring(4.46, 4.9, 1.0, std(C.steel), 0.04);
  yoke.position.z = 0.04;
  rotor.add(yoke);
  const mats = [std(C.north, { metalness: 0.15, roughness: 0.38 }), std(C.south, { metalness: 0.15, roughness: 0.38 })];
  for (let i = 0; i < POLES; i++) {
    const holder = new THREE.Group();
    holder.rotation.z = (i / POLES) * Math.PI * 2;
    holder.add(box(0.66, 0.36, 0.86, mats[i % 2], 0, 4.27, 0.5));
    rotor.add(holder);
  }
  const dish = ring(0.9, 4.6, 0.08, std(0x1a2b38, { roughness: 0.75 }));
  dish.position.z = 1.02;
  rotor.add(dish);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    g.rotation.z = (i * Math.PI * 2) / 3;
    g.add(box(0.62, 3.6, 0.16, std(C.steelMid), 0, 2.7, 0.95));
    rotor.add(g);
  }
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 1.2, 48), std(C.steel));
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.55;
  rotor.add(shaft, box(0.16, 0.62, 0.06, std(C.north), 0, 0.5, -0.07));

  // --- fixed
  const core = std(C.steelDark, { roughness: 0.6 });
  stator.add(ring(2.25, 2.95, 0.72, core, 0.03), ring(1.12, 1.42, 0.5, core, 0.02));
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    g.rotation.z = ((i + 0.5) / 6) * Math.PI * 2;
    g.add(box(0.24, 0.9, 0.34, core, 0, 1.83, 0.25));
    stator.add(g);
  }
  const coils = [];
  for (let i = 0; i < COILS; i++) {
    const g = new THREE.Group();
    g.rotation.z = (i / COILS) * Math.PI * 2;
    const copper = std(C.copper, { metalness: 0.75, roughness: 0.34, emissive: 0xe08a2c, emissiveIntensity: 0 });
    g.add(box(0.26, 1.04, 0.66, std(C.steelMid), 0, 3.46, 0.4), box(0.5, 0.1, 0.66, std(C.steelMid), 0, 3.96, 0.4));
    const turns = [];
    for (let k = 0; k < 6; k++) {
      const wire = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.42, 4, 10), copper);
      wire.rotation.z = Math.PI / 2;
      wire.position.set(0, 3.12 + k * 0.143, 0.02);
      const back = wire.clone();
      back.position.z = 0.78;
      turns.push(wire, back, box(0.1, 0.12, 0.74, copper, -0.27, 3.12 + k * 0.143, 0.4), box(0.1, 0.12, 0.74, copper, 0.27, 3.12 + k * 0.143, 0.4));
    }
    g.add(new THREE.Mesh(mergeGeometries(turns.map((m) => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); })), copper));
    // flux through this tooth: length and direction follow the magnet in front of it
    const arrow = new THREE.Group();
    const white = flat(0xf2fbfd, { transparent: true });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 10), white);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 16), white);
    tip.position.y = 0.36;
    arrow.add(stem, tip);
    arrow.position.set(0, 3.47, -0.14);
    g.add(arrow);
    coils.push({ copper, arrow, white, angle: g.rotation.z });
    stator.add(g);
  }
  const all = new THREE.Group();
  all.add(rotor, stator);
  all.traverse((m) => { if (m.isMesh && !m.material.isMeshBasicMaterial) m.castShadow = m.receiveShadow = true; });
  return { all, rotor, stator, coils };
}

// electrical angle at a coil for rotor angle th: flux = cos, induced voltage = its rate of change
export const electrical = (th, coilAngle) => (POLES / 2) * (th - coilAngle);
