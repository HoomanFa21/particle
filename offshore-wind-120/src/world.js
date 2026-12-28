// The one continuous world: hero turbine, seabed, wind farm, substations, coast and town.
// The cable runs from the hero turbine (origin) along +z to the shore.
import * as THREE from "three";
import { C, std, flat, box, makeSky, makeWater, powerLine, windLine, curveOf } from "./look.js";
import { makeTurbine, strut, HUB_Y, SEABED_Y, GEN_Z, GEN_SCALE } from "./turbine.js";
import { makeGenerator } from "./generator.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const STATION_Z = 46; // offshore substation
export const COAST_Z = 97;
export const SUB_Z = 108; // onshore substation
export const TOWN_Z = 146;
const BED = SEABED_Y + 0.16;

const rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export function makeWorld(env) {
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.62;
  scene.fog = new THREE.Fog(0x12414e, 90, 420);
  const sky = makeSky();
  const water = makeWater();
  water.uniforms.uShore.value = COAST_Z + 1.2;
  scene.add(sky, water.mesh);

  // --- seabed with soft ripples
  const bedGeo = new THREE.PlaneGeometry(260, 300, 260, 300);
  const p = bedGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, 0.05 * Math.sin(x * 1.3 + 0.8 * Math.sin(y * 0.35)) + 0.1 * Math.sin(y * 0.21 + x * 0.13));
  }
  bedGeo.computeVertexNormals();
  const bed = new THREE.Mesh(bedGeo, std(C.seabed, { roughness: 0.95, metalness: 0 }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(0, SEABED_Y, 20);
  bed.receiveShadow = true;
  scene.add(bed);

  // --- hero turbine, its generator and the equipment behind it
  const hero = makeTurbine(true);
  scene.add(hero.root);
  const gen = makeGenerator();
  gen.all.scale.setScalar(GEN_SCALE);
  gen.all.position.set(0, HUB_Y, GEN_Z);
  scene.add(gen.all);

  const eq = new THREE.Group();
  const cabinet = std(0x4c6473, { roughness: 0.5 });
  const dark = std(C.steelDark);
  eq.add(box(1.5, 0.14, 3.5, dark, -0.1, 13.98, -1.35));
  eq.add(box(1.0, 1.35, 1.05, cabinet, -0.05, 14.78, -0.85)); // converter
  for (const dz of [-0.26, 0.26]) eq.add(box(0.03, 1.15, 0.47, std(0x5d7686), 0.46, 14.78, -0.85 + dz));
  const sine = (z0, amp, n) => new THREE.Mesh(new THREE.TubeGeometry(curveOf(Array.from({ length: 25 }, (_, i) => [0.5, 14.86 + amp * Math.sin((i / 24) * Math.PI * 2 * n), z0 - (i / 24) * 0.34])), 60, 0.016, 8), std(0xe6eef1));
  // uneven in, steady out
  const ragged = new THREE.Mesh(new THREE.TubeGeometry(curveOf(Array.from({ length: 37 }, (_, i) => { const u = i / 36; return [0.5, 14.86 + (0.05 + 0.11 * Math.abs(Math.sin(u * 4.1))) * Math.sin(u * u * 17), -0.42 - u * 0.34]; })), 90, 0.016, 8), std(0xe6eef1));
  eq.add(ragged, sine(-0.94, 0.13, 2));
  // transformer: a core with two windings, the second with more turns
  const tz = -2.35;
  for (const [y, z, h, d] of [[14.2, tz, 0.16, 1.15], [15.4, tz, 0.16, 1.15], [14.8, tz + 0.47, 1.2, 0.2], [14.8, tz - 0.47, 1.2, 0.2]]) eq.add(box(0.5, h, d, dark, 0, y, z));
  const copper = std(C.copper, { metalness: 0.75, roughness: 0.34 });
  for (const [z, turns, r] of [[tz + 0.47, 5, 0.03], [tz - 0.47, 12, 0.02]]) {
    for (let k = 0; k < turns; k++) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.31, r, 10, 40), copper);
      loop.rotation.x = Math.PI / 2;
      loop.position.set(0.02, 14.42 + (0.76 * k) / (turns - 1), z);
      eq.add(loop);
    }
  }
  eq.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.castShadow = m.receiveShadow = true; } });
  scene.add(eq);

  // --- the power route, in order
  const o = { spacing: 0.9, speed: 0.9, halo: 2.4 };
  const lines = {
    toConverter: powerLine([[0.42, 14.86, GEN_Z - 0.02], [0.42, 14.86, 0.2], [0.42, 14.86, -0.32]], 0.04, o),
    toTransformer: powerLine([[0.42, 14.86, -1.38], [0.42, 14.86, -1.6], [0.36, 14.86, -1.85]], 0.04, o),
    down: powerLine([[0.3, 14.86, -2.86], [0.3, 14.86, -3.12], [0.25, 14.5, -3.2], [0.2, 13.93, -3.05], [0.1, 13.86, -2.5], [0, 13.86, -0.9], [0, 13.62, -0.25], [0, 12.9, 0], [0, 12, 0], [0, 6, 0], [0, 2, 0], [0, -2.6, 0], [0, -3.6, 0.35], [0, BED, 1.4], [0, BED, 3]], 0.06, { spacing: 2.4, speed: 3 }),
    toStation: powerLine([[0, BED, 3], [1.0, BED, 14], [-0.8, BED, 28], [0, BED, STATION_Z - 5], [0, BED, STATION_Z - 2], [0, -3.4, STATION_Z - 0.6], [0, -2, STATION_Z], [0, 3.2, STATION_Z]], 0.07, { spacing: 7, speed: 9 }),
    toShore: powerLine([[0, 3.2, STATION_Z + 0.8], [0, -2, STATION_Z + 0.8], [0, -3.4, STATION_Z + 1.4], [0, BED, STATION_Z + 3], [1.8, BED, STATION_Z + 16], [-1.2, BED, STATION_Z + 25], [-1.0, -3.65, COAST_Z - 16], [0, -1.75, COAST_Z - 9], [0, -0.38, COAST_Z - 3], [0, 0.68, COAST_Z + 2], [0, 0.72, SUB_Z - 3.2]], 0.12, { spacing: 8, speed: 11 }),
  };
  for (const l of Object.values(lines)) scene.add(l.group);

  // --- the rest of the farm (hidden until the overview)
  const farm = new THREE.Group();
  const sites = [[-19, 16], [19, 16], [-19, -15], [19, -15]];
  const spinners = [];
  for (const [x, z] of sites) {
    const t = makeTurbine();
    t.root.position.set(x, 0, z);
    farm.add(t.root);
    spinners.push(t.rotor);
  }
  const leg = std(C.jacket, { roughness: 0.6 });
  const arrays = [
    [[-19, -15], [-19, 16], [-12, 32], [-2.6, STATION_Z - 3]],
    [[19, -15], [19, 16], [12, 32], [2.6, STATION_Z - 3]],
  ].map((r) => powerLine([...r.map(([x, z]) => [x, BED, z]), [Math.sign(r[0][0]) * 1.7, -3, STATION_Z - 1], [Math.sign(r[0][0]) * 1.5, 3.2, STATION_Z - 0.6]], 0.11, { spacing: 7, speed: 9, tension: 0.25 }));
  for (const l of arrays) farm.add(l.group);
  // offshore substation
  for (const dx of [-2.6, 2.6]) for (const dz of [-1.9, 1.9]) farm.add(strut(V(dx * 1.25, SEABED_Y, STATION_Z + dz * 1.25), V(dx, 3, STATION_Z + dz), 0.22, leg));
  for (const s of [-1, 1]) {
    farm.add(strut(V(-3.1, -3, STATION_Z + 2.1 * s), V(2.7, 2.6, STATION_Z + 1.95 * s), 0.1, leg), strut(V(3.1, -3, STATION_Z + 2.1 * s), V(-2.7, 2.6, STATION_Z + 1.95 * s), 0.1, leg));
  }
  const pale = std(C.steel);
  const mid = std(C.steelMid);
  farm.add(box(7.4, 0.35, 5.6, leg, 0, 3.1, STATION_Z), box(6.2, 1.7, 4.4, pale, 0, 4.15, STATION_Z), box(6.8, 0.22, 5.0, mid, 0, 5.1, STATION_Z),
    box(2.4, 1.3, 3.2, pale, -1.6, 5.85, STATION_Z), box(1.1, 0.9, 1.1, mid, 1.2, 5.65, STATION_Z - 1), box(1.1, 0.9, 1.1, mid, 1.2, 5.65, STATION_Z + 1));
  for (let i = 0; i < 5; i++) farm.add(box(0.5, 0.9, 0.05, mid, -2.4 + i * 1.2, 4.15, STATION_Z - 2.22));
  farm.add(strut(V(2.8, 5.2, STATION_Z + 1.8), V(2.8, 8.2, STATION_Z + 1.8), 0.09, leg));

  // --- coast
  const land = new THREE.Group();
  const landGeo = new THREE.PlaneGeometry(420, 260, 210, 130);
  const lp = landGeo.attributes.position;
  const height = (x, z) => {
    const inland = Math.max(0, z - COAST_Z - 2.2 * Math.sin(x * 0.07) - Math.sin(x * 0.19));
    const beach = 0.55 * (1 - Math.exp(-inland / 1.6)) - (z < COAST_Z ? 0 : 0);
    const side = THREE.MathUtils.smoothstep(Math.abs(x), 26, 90);
    const far = THREE.MathUtils.smoothstep(z, 168, 235);
    return beach + (side + far) * (4 + 3 * Math.sin(x * 0.06 + 1) + 2.5 * Math.sin(z * 0.07 + x * 0.03)) * Math.min(1, inland / 25);
  };
  const LAND_Z = COAST_Z + 124;
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i), z = LAND_Z - lp.getY(i);
    lp.setZ(i, z < COAST_Z + 1 ? -0.3 - 5.2 * THREE.MathUtils.smoothstep(COAST_Z + 1 - z, 0, 26) : height(x, z));
  }
  landGeo.computeVertexNormals();
  const ground = new THREE.Mesh(landGeo, std(C.land, { roughness: 0.95, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = LAND_Z;
  ground.receiveShadow = true;
  land.add(ground);

  // onshore substation: pad, three transformers with bushings, control building, gantry
  land.add(box(11, 0.3, 7.6, std(0x3f5561, { roughness: 0.8 }), 0, 0.6, SUB_Z));
  for (const x of [-2.9, 0, 2.9]) {
    land.add(box(1.5, 1.4, 1.7, pale, x, 1.45, SUB_Z - 0.6), box(0.26, 1.1, 1.5, mid, x - 0.9, 1.4, SUB_Z - 0.6), box(0.26, 1.1, 1.5, mid, x + 0.9, 1.4, SUB_Z - 0.6));
    for (const dz of [-0.45, 0, 0.45]) land.add(strut(V(x, 2.1, SUB_Z - 0.6 + dz), V(x, 2.85, SUB_Z - 0.6 + dz * 1.4), 0.07, std(0xe8eef0)));
  }
  land.add(box(2.4, 1.5, 1.6, mid, -4.0, 1.5, SUB_Z + 2.4));
  for (const x of [-1.9, 4.9]) land.add(strut(V(x, 0.7, SUB_Z + 2.6), V(x, 4.0, SUB_Z + 2.6), 0.11, mid));
  land.add(strut(V(-1.9, 4.0, SUB_Z + 2.6), V(4.9, 4.0, SUB_Z + 2.6), 0.11, mid));

  // pylons and conductors
  const pylons = [[1.5, SUB_Z + 11], [3, SUB_Z + 21], [2.5, SUB_Z + 31]];
  const tall = 7.4;
  for (const [x, z] of pylons) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) land.add(strut(V(x + 0.95 * sx, 0.4, z + 0.95 * sz), V(x + 0.14 * sx, tall, z + 0.14 * sz), 0.055, mid));
    for (let k = 0; k < 4; k++) {
      const a = 0.95 - 0.2 * k, b = a - 0.2, y0 = 0.5 + 1.72 * k, y1 = y0 + 1.72;
      for (const s of [-1, 1]) land.add(strut(V(x - a, y0, z + a * s), V(x + b, y1, z + b * s), 0.032, mid), strut(V(x + a, y0, z + a * s), V(x - b, y1, z + b * s), 0.032, mid));
    }
    land.add(strut(V(x - 1.7, 5.7, z), V(x + 1.7, 5.7, z), 0.06, mid), strut(V(x - 1.2, 6.8, z), V(x + 1.2, 6.8, z), 0.06, mid));
  }
  const wire = (dx, y) => {
    const pts = [[1.5 + dx * 0.9, 4.0, SUB_Z + 2.6]];
    let prev = pts[0];
    for (const [x, z] of [...pylons, [0.5, TOWN_Z - 3.4]]) {
      const end = z === TOWN_Z - 3.4 ? [x + dx * 0.36, dx ? 3.35 : 3.75, z] : [x + dx, y, z];
      for (const u of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]) pts.push([0, 1, 2].map((i) => prev[i] + (end[i] - prev[i]) * u - (i === 1 ? (z === TOWN_Z - 3.4 ? 1.2 : 3.2) * u * (1 - u) : 0)));
      prev = end;
    }
    return pts;
  };
  land.add(strut(V(0.5, 0.3, TOWN_Z - 3.4), V(0.5, 3.8, TOWN_Z - 3.4), 0.07, mid), strut(V(-0.25, 3.3, TOWN_Z - 3.4), V(1.25, 3.3, TOWN_Z - 3.4), 0.05, mid));
  const grid = [[-1.5, 5.5], [1.5, 5.5], [0, 6.7]].map(([dx, y]) => powerLine(wire(dx, y), 0.055, { spacing: 6, speed: 10, casing: 0x7d8f99 }));
  for (const l of grid) land.add(l.group);
  const busbar = powerLine([[0, 0.72, SUB_Z - 3.2], [0, 1.4, SUB_Z - 1.5], [0, 2.85, SUB_Z - 0.6], [1.5, 4.0, SUB_Z + 2.6]], 0.1, { spacing: 2, speed: 5 });
  land.add(busbar.group);

  // town: windows come on when the power arrives
  const wall = [std(0x2c444f, { roughness: 0.85 }), std(0x35505b, { roughness: 0.85 }), std(0x263b46, { roughness: 0.85 })];
  const roof = std(0x1b2d38, { roughness: 0.9 });
  const windows = [];
  for (let i = 0; i < 64; i++) {
    const row = Math.floor(i / 8);
    const x = -19 + (i % 8) * 5.4 + (rnd(i) - 0.5) * 2.4 + (row % 2) * 1.6;
    const z = TOWN_Z + row * 4.6 + (rnd(i + 70) - 0.5) * 1.6;
    if (Math.abs(x - 0.5) < 1.4 && row === 0) continue;
    const w = 1.7 + rnd(i + 9), d = 1.7 + rnd(i + 31) * 0.8, h = 1.2 + rnd(i + 17) * 1.5 + (row > 3 ? 1.4 * rnd(i + 5) : 0);
    const y0 = height(x, z) - 0.1;
    land.add(box(w, h, d, wall[i % 3], x, y0 + h / 2, z));
    const r = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.7, 4), roof);
    r.rotation.y = Math.PI / 4;
    r.scale.set(w * 1.06, 1, d * 1.06);
    r.position.set(x, y0 + h + 0.35, z);
    land.add(r);
    const floors = h > 2 ? 2 : 1;
    for (let f = 0; f < floors; f++) for (const s of [-0.26, 0.26]) {
      const m = flat(0x0e1c26);
      const q = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.46), m);
      q.rotation.y = Math.PI;
      q.position.set(x + s * w, y0 + h * (floors === 2 ? 0.3 + 0.42 * f : 0.52), z - d / 2 - 0.012);
      land.add(q);
      if (rnd(i * 3 + f + s) > 0.16) windows.push({ m, on: Math.hypot(x, (z - TOWN_Z) * 1.2) / 45 + 0.12 * rnd(i + f) });
    }
  }
  land.traverse((m) => { if (m.isMesh && m !== ground && m.material.isMeshStandardMaterial) m.castShadow = m.receiveShadow = true; });
  scene.add(farm, land);

  // --- wind past the rotor
  const wind = new THREE.Group();
  const gusts = [];
  for (let i = 0; i < 30; i++) {
    const a = i * 2.399, r = 1.6 + 11 * Math.sqrt((i + 0.5) / 30);
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const z = 34 - k * 3.6;
      const behind = THREE.MathUtils.smoothstep(-z, -4, 24);
      const swirl = a + 0.3 * behind;
      const rr = r * (1 + 0.12 * THREE.MathUtils.smoothstep(-z, -20, 22));
      pts.push([rr * Math.cos(swirl), HUB_Y + rr * Math.sin(swirl) + 0.25 * Math.sin(z * 0.09 + i), z]);
    }
    const l = windLine(curveOf(pts), 0.035, rnd(i));
    gusts.push(l);
    wind.add(l.mesh);
  }
  scene.add(wind);

  // drifting particles under water
  const dust = new THREE.BufferGeometry();
  dust.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 900 }, (_, i) => [(rnd(i) - 0.5) * 30, -3.8 + 3.6 * rnd(i + 500), -10 + 50 * rnd(i + 900)]).flat(), 3));
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const ctx = dot.getContext("2d");
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const motes = new THREE.Points(dust, new THREE.PointsMaterial({ color: 0x9fd0d8, size: 0.05, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.45, depthWrite: false }));
  scene.add(motes);

  return { scene, sky, water, hero, gen, eq, lines, farm, spinners, arrays, land, grid, busbar, windows, wind, gusts, motes };
}
