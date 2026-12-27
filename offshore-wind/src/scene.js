// Every frame is a pure function of composition time.
import * as THREE from "three";
import { RoomEnvironment } from "../node_modules/three/examples/jsm/environments/RoomEnvironment.js";
import { makeTurbine, airfoil, strut, HUB_Y, SEABED_Y } from "./turbine.js";

const W = 1080;
const H = 1920;
const POWER = 0xffc247; // the single accent: electricity

// ---- timing, taken from the recording -----------------------------------
const CUTS = [0, 7.4, 16.27, 25.19, 35.6, 45.48, 57];
const CAPTIONS = [
  [0.3, 2.8, "این توربین کیلومترها دور از ساحل می‌چرخه."],
  [3.6, 7.05, "چطور چرخیدنش تبدیل می‌شه به برقی که روی خشکی استفاده می‌کنیم؟"],
  [7.75, 12.05, "وقتی باد از کنار پره‌ها رد می‌شه، شکل پره نیروی بَرا ایجاد می‌کنه."],
  [12.85, 15.92, "این نیرو پره‌ها و مرکز چرخش‌شون رو با هم می‌چرخونه."],
  [16.62, 20.0, "توی این مدل، پره‌ها مستقیم بخش چرخان ژنراتور رو"],
  [20.0, 21.86, "با همون سرعت می‌چرخونن."],
  [22.56, 24.84, "سیم‌پیچ‌های مسی ژنراتور ثابت می‌مونن."],
  [25.54, 28.45, "وقتی آهن‌رباها از کنار این سیم‌پیچ‌ها رد می‌شن،"],
  [28.45, 32.43, "میدان مغناطیسیِ متغیر در سیم‌پیچ‌ها ولتاژ ایجاد می‌کنه."],
  [33.52, 35.24, "برق توربین همین‌جا تولید می‌شه."],
  [35.94, 38.46, "یک مبدل، برق رو برای شبکه آماده می‌کنه."],
  [39.24, 41.75, "بعد ترانسفورماتور ولتاژ رو بالا می‌بره"],
  [41.75, 45.13, "تا انتقال برق از طریق کابل کم‌اتلاف‌تر باشه."],
  [45.83, 49.17, "کابل‌های کف دریا برق توربین‌ها رو به یک پست دریایی می‌رسونن."],
  [49.93, 52.77, "از اونجا یک کابل انتقال برق رو تا ساحل می‌بره."],
  [53.63, 55.79, "پست ساحلی هم برق رو وارد شبکه می‌کنه."],
];

// The shots and cues below are written in "cue time". KEYS pins that clock to the
// recording as [seconds in the film, cue time], at the start and end of each phrase,
// so a new take only needs a new table.
const DURATION = 59.7;
const KEYS = [
  [0, 0], [0.3, 0.3], [2.69, 2.8], [3.57, 3.6], [6.84, 7.05],
  [7.39, 7.75], [12.42, 12.05], [13.53, 12.85], [17.07, 15.92],
  [17.62, 16.62], [22.59, 21.86], [23.59, 22.56], [26.01, 24.84],
  [26.56, 25.54], [34.23, 32.43], [35.07, 33.52], [36.73, 35.24],
  [37.28, 35.94], [39.8, 38.46], [41.09, 39.24], [46.95, 45.13],
  [47.5, 45.83], [51.09, 49.17], [52.06, 49.93], [55.46, 52.77], [56.29, 53.63], [58.66, 55.79],
  [DURATION, 57],
];
const cueTime = (s) => {
  const i = Math.max(1, KEYS.findIndex(([a]) => a >= s));
  const [a0, c0] = KEYS[i - 1];
  const [a1, c1] = KEYS[i];
  return c0 + ((c1 - c0) * (s - a0)) / (a1 - a0);
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const lerp3 = (a, b, k) => new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), k);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("view"), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25, ...extra });
const flat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra });
const box = (w, h, d, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
};
const tube = (points, radius, material, tension = 0.02) => {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "catmullrom", tension);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, radius, 8), material);
  mesh.userData.curve = curve;
  return mesh;
};
const reveal = (mesh, k) => mesh.geometry.setDrawRange(0, Math.floor(clamp01(k) * 240) * 8 * 6);

function makeScene(background) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  scene.environment = env;
  scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight(0xfff2e2, 1.8);
  key.position.set(8, 14, 12);
  const rim = new THREE.DirectionalLight(0x8fbaff, 1.0);
  rim.position.set(-10, 4, -4);
  scene.add(key, rim, new THREE.HemisphereLight(0xbfd8ff, 0x0a2238, 0.5));
  return scene;
}
const camera = new THREE.PerspectiveCamera(30, W / H, 0.5, 900);
// lift: how far the subject is raised to clear the caption band
const look = (pos, target, fov = 30, lift = 180) => {
  camera.setViewOffset(W, H, 0, lift, W, H);
  camera.position.copy(pos);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.lookAt(target);
  camera.updateMatrixWorld();
};

function sea(scene) {
  const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), std(0x0e4a72, { transparent: true, opacity: 0.78, roughness: 0.3 }));
  water.rotation.x = -Math.PI / 2;
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), std(0x10293a, { roughness: 1, metalness: 0 }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = SEABED_Y;
  scene.add(water, bed);
}

// Rotor speed (rad/s) is the same everywhere outside the slowed close-up.
const spin = (t) => -0.75 * t;

// ---- shot 1 and the second half of shot 2: the turbine at sea ----------
const offshore = makeScene(0x2b6394);
offshore.fog = new THREE.Fog(0x2b6394, 90, 320);
sea(offshore);
const hero = makeTurbine();
offshore.add(hero.root);

// ---- shot 2: blade section ---------------------------------------------
const section = makeScene(0x0a2038);
{
  const shape = new THREE.Shape(airfoil(7, 0.17, 0.05).map(([x, y]) => new THREE.Vector2(x, y)));
  const foil = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: false }), std(0xdfe7ee));
  foil.rotation.z = -0.14;
  foil.position.z = -1.2;
  section.add(foil);
}
const streams = [-2.6, -1.6, -0.85, 1.15, 1.9, 2.9].map((y0) => {
  const bend = (x) => {
    const near = Math.exp(-((x + 0.3) ** 2) / 7) * Math.exp(-Math.abs(y0) / 2.4);
    // flow rises ahead of the section, speeds over the top and leaves downward
    return y0 + (y0 > 0 ? 1.0 : -0.25) * near - 0.55 * Math.tanh((x - 1.5) / 2) * Math.exp(-Math.abs(y0) / 3);
  };
  const pts = [];
  for (let x = -7; x <= 7.01; x += 0.5) pts.push([x, bend(x), 0.1]);
  const line = tube(pts, 0.025, flat(0x6fb6e8), 0.5);
  const dots = Array.from({ length: 6 }, () => new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 12), flat(0xcdeaff)));
  section.add(line, ...dots);
  return { curve: line.userData.curve, dots };
});
const lift = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-0.3, 0.55, 0.4), 4.2, 0xffffff, 1.1, 0.75);
lift.add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 3.1, 12), flat(0xffffff)).translateY(1.55));
section.add(lift);

// ---- shots 3 and 4: the direct-drive generator seen along its axis ------
const generator = makeScene(0x0a2038);
const POLES = 32;
const COILS = 24;
const genRotor = new THREE.Group();
const genStator = new THREE.Group();
generator.add(genRotor, genStator);
const ring = (r0, r1, depth, material) => {
  const s = new THREE.Shape().absarc(0, 0, r1, 0, Math.PI * 2);
  s.holes.push(new THREE.Path().absarc(0, 0, r0, 0, Math.PI * 2, true));
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 96 }), material);
};
genRotor.add(ring(4.45, 4.9, 0.8, std(0xb9c6d3)));
for (let i = 0; i < POLES; i++) {
  const a = (i / POLES) * Math.PI * 2;
  const magnet = box(0.62, 0.4, 0.82, std(i % 2 ? 0x2d6fd0 : 0xe8eef5, { metalness: 0.15 }), 0, 0, 0.42);
  const holder = new THREE.Group();
  magnet.position.y = 4.23;
  holder.rotation.z = a;
  holder.add(magnet);
  genRotor.add(holder);
}
// hub, spokes and blade roots turn with the magnet ring about the same axis
genRotor.add(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.4, 48), std(0xdfe7ee)).rotateX(Math.PI / 2));
for (let i = 0; i < 3; i++) {
  const g = new THREE.Group();
  g.rotation.z = (i * Math.PI * 2) / 3;
  g.add(box(0.5, 3.7, 0.25, std(0x8fa3b7), 0, 2.75, -0.7), box(0.8, 3.2, 0.2, std(0xdfe7ee), 0, 6.45, -0.7));
  genRotor.add(g);
}
genRotor.add(box(0.18, 0.75, 0.1, flat(POWER), 0, 0.45, 0.75));
genStator.add(ring(2.2, 3.0, 0.7, std(0x4b5d72)));
genStator.add(ring(1.15, 1.45, 0.5, std(0x4b5d72)));
for (let i = 0; i < 6; i++) {
  const g = new THREE.Group();
  g.rotation.z = (i / 6) * Math.PI * 2;
  g.add(box(0.22, 0.85, 0.3, std(0x4b5d72), 0, 1.82, 0.2));
  genStator.add(g);
}
const coils = [];
for (let i = 0; i < COILS; i++) {
  const g = new THREE.Group();
  g.rotation.z = (i / COILS) * Math.PI * 2;
  const copper = std(0xd9772f, { metalness: 0.7, roughness: 0.35, emissive: POWER, emissiveIntensity: 0 });
  g.add(box(0.24, 1.05, 0.7, std(0x6d7f93), 0, 3.45, 0.35));
  for (let k = 0; k < 4; k++) g.add(box(0.56, 0.15, 0.86, copper, 0, 3.22 + k * 0.2, 0.4));
  coils.push(copper);
  genStator.add(g);
}

// ---- shot 5: generator -> converter -> transformer -> down the tower ----
const electric = makeScene(0x0a2038);
{
  const shellMat = std(0xbfd0e0, { transparent: true, opacity: 0.13, depthWrite: false });
  electric.add(box(7.2, 9.6, 1, shellMat, 0, 4.2, -0.8));
  electric.add(box(2.6, 7.4, 1, shellMat, 0, -4.3, -0.8));
  electric.add(box(12, 0.3, 2, std(0x10293a), 0, -8.3, -0.5));
  electric.add(box(12, 0.08, 1.5, flat(0x2d7fb8), 0, -5.6, -0.9));
  // generator
  const gen = ring(0.85, 1.25, 0.4, std(0xdfe7ee));
  gen.position.set(0, 7.4, 0);
  electric.add(gen, ring(0.35, 0.7, 0.45, std(0xd9772f, { metalness: 0.7 })).translateY(7.4));
  // converter: cabinet with an AC symbol pair
  electric.add(box(3.2, 1.9, 0.7, std(0x52677f), 0, 4.3, 0));
  for (const dx of [-0.8, 0.8]) {
    const pts = Array.from({ length: 25 }, (_, i) => [dx - 0.5 + i / 24, 4.3 + 0.28 * Math.sin((i / 24) * Math.PI * 2), 0.42]);
    electric.add(tube(pts, 0.045, flat(0xdfe7ee), 0.5));
  }
  // transformer: core with two windings, the second with more turns
  electric.add(box(3.2, 2.1, 0.5, std(0x3b4c60), 0, 1.0, -0.1));
  for (const [dx, turns] of [[-0.75, 4], [0.75, 8]]) {
    for (let k = 0; k < turns; k++) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 32), std(0xd9772f, { metalness: 0.7 }));
      loop.rotation.x = Math.PI / 2;
      loop.position.set(dx, 1.0 - 0.75 + (1.5 * k) / (turns - 1), 0.3);
      electric.add(loop);
    }
  }
}
const paths = [
  [[0, 6.15, 0.3], [0, 5.3, 0.3]],
  [[0, 3.3, 0.3], [0, 2.1, 0.3]],
  [[0, -0.1, 0.3], [0, -7.9, 0.3], [0.5, -8.05, 0.6], [6, -8.05, 0.6]],
].map((p) => {
  electric.add(tube(p, 0.07, std(0x33475e)));
  const m = tube(p, 0.13, flat(POWER));
  electric.add(m);
  return m;
});
const pulses = Array.from({ length: 8 }, () => new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), flat(0xfff0c4)));
electric.add(...pulses);

// ---- shot 6: the wind farm and the route to shore -----------------------
const farm = makeScene(0x123a5e);
const farmRotors = [];
const SHORE = 9; // z of the onshore substation
{
  const water = new THREE.Mesh(new THREE.PlaneGeometry(400, 260), std(0x0e4a72, { transparent: true, opacity: 0.28 }));
  water.rotation.x = -Math.PI / 2;
  water.position.z = -122;
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(400, 260), std(0x0d2233, { roughness: 1, metalness: 0 }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(0, -1.6, -122);
  farm.add(water, bed, box(400, 2.4, 60, std(0x4e6b4a, { roughness: 1, metalness: 0 }), 0, -0.7, SHORE + 25));
}
const sites = [[-10, -25], [0, -30], [10, -25], [-10, -14], [0, -18], [10, -14]];
for (const [x, z] of sites) {
  const t = makeTurbine();
  t.root.scale.setScalar(0.4);
  t.root.position.set(x, 0, z);
  farm.add(t.root);
  farmRotors.push(t.rotor);
}
const STATION = [0, -4];
for (const dx of [-1.2, 1.2]) for (const dz of [-0.9, 0.9]) {
  farm.add(strut(new THREE.Vector3(dx, -1.6, -4 + dz), new THREE.Vector3(dx, 1.2, -4 + dz), 0.16, std(0xe0b64a)));
}
farm.add(box(3.8, 0.35, 3, std(0xe0b64a), 0, 1.3, -4), box(2.6, 1.3, 2, std(0xdfe7ee), 0, 2.1, -4));
// onshore substation and the grid beyond it
farm.add(box(6, 0.2, 4.4, std(0x8b97a3), 0, 0.6, SHORE));
for (const x of [-1.8, 0, 1.8]) {
  farm.add(box(1.1, 1.3, 1.3, std(0xdfe7ee), x, 1.3, SHORE), strut(new THREE.Vector3(x, 1.9, SHORE), new THREE.Vector3(x, 3.1, SHORE), 0.09, std(0x52677f)));
}
for (const x of [6.5, 12]) {
  const steel = std(0xb9c6d3);
  for (const s of [-0.8, 0.8]) farm.add(strut(new THREE.Vector3(x + s, 0.5, SHORE), new THREE.Vector3(x, 5.5, SHORE), 0.1, steel));
  farm.add(box(0.14, 0.14, 2.8, steel, x, 4.9, SHORE));
}
for (const z of [-1.1, 1.1]) farm.add(tube([[1.8, 3.1, SHORE + z], [6.5, 4.8, SHORE + z], [12, 4.8, SHORE + z], [20, 4.6, SHORE + z]], 0.04, flat(0xdfe7ee), 0.5));
const onBed = -1.35;
const arrays = [[0, 1, 4], [2, 1], [3, 4]].map(() => null);
const arrayRoutes = [
  [sites[0], sites[3], [-4, -7], STATION],
  [sites[1], sites[4], [0, -9], STATION],
  [sites[2], sites[5], [4, -7], STATION],
].map((route) => {
  const pts = route.map(([x, z]) => [x, onBed, z]);
  farm.add(tube(pts, 0.1, flat(0x5d7a96), 0.0));
  const hot = tube(pts, 0.19, flat(POWER), 0.0);
  farm.add(hot);
  return hot;
});
const exportPts = [[0, onBed, -4], [0, onBed, 0], [-3, onBed, 2.4], [-3, 0.75, SHORE - 5.1], [-1.8, 0.75, SHORE - 1]];
farm.add(tube(exportPts, 0.16, flat(0x5d7a96)));
const exportHot = tube(exportPts, 0.3, flat(POWER));
const gridHot = tube([[1.8, 3.15, SHORE], [6.5, 4.9, SHORE], [12, 4.9, SHORE], [20, 4.7, SHORE]], 0.13, flat(POWER), 0.5);
farm.add(exportHot, gridHot);
const movers = Array.from({ length: 4 }, () => new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), flat(0xfff0c4)));
farm.add(...movers);

// ---- labels, captions, waveform ----------------------------------------
const labelRoot = document.getElementById("labels");
const svg = document.getElementById("overlay");
const NS = "http://www.w3.org/2000/svg";
const svgEl = (name, attrs) => {
  const el = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  svg.append(el);
  return el;
};
// [from, to, text, screen position of the label, 3D anchor or null, power?]
const LABELS = [
  [8.2, 12.4, "برش پره", [300, 990], () => [-1.6, -0.45, 0]],
  [8.2, 12.4, "جریان هوا", [270, 420], () => [-4.3, 2.2, 0]],
  [10.2, 12.4, "نیروی بَرا", [690, 420], () => [-0.3, 3.9, 0.4]],
  [18.4, 25.19, "روتور (چرخان)", [700, 320], () => rot(4.7, -0.9)],
  [22.6, 25.19, "استاتور (ثابت)", [260, 320], () => [-1.8, 1.9, 0.7]],
  [25.9, 35.6, "آهن‌ربا (چرخان)", [300, 335], () => rot(4.3, 0.2)],
  [25.9, 35.6, "سیم‌پیچ (ثابت)", [680, 800], () => [0, 3.25, 0.85]],
  [30.6, 35.6, "ولتاژ متناوب", [450, 880], null, true],
  [35.8, 45.48, "ژنراتور", [250, 0], () => [-1.25, 7.4, 0], true],
  [35.95, 45.48, "مبدل", [250, 0], () => [-1.6, 4.3, 0], true],
  [39.3, 45.48, "ترانسفورماتور", [250, 0], () => [-1.6, 1.0, 0], true],
  [43.0, 45.48, "کابل به کف دریا", [250, 0], () => [0, -2.3, 0.3], true],
  [46.2, 99, "توربین‌ها", [220, 360], () => [-10, 7, -25]],
  [47.6, 99, "پست دریایی", [250, 0], () => [-1.9, 2.4, -4], true],
  [50.2, 99, "کابل انتقال", [650, 0], () => [-1.5, onBed, 1.5], true],
  [53.7, 99, "پست ساحلی", [260, 0], () => [-2.6, 1.6, SHORE], true],
  [54.6, 99, "شبکه‌ی برق", [650, 0], () => [6.5, 5.2, SHORE], true],
].map(([from, to, text, at, anchor, power]) => {
  const el = document.createElement("div");
  el.className = power ? "label power" : "label";
  el.textContent = text;
  labelRoot.append(el);
  const color = power ? "#ffc247" : "#b9c9d9";
  const line = svgEl("line", { stroke: color, "stroke-width": 3 });
  const dot = svgEl("circle", { r: 8, fill: "#fff", stroke: color, "stroke-width": 4 });
  return { from, to, at, anchor, el, line, dot };
});
let genAngle = 0;
const rot = (r, a) => [-Math.sin(a) * r, Math.cos(a) * r, 0.85];

const wavePanel = svgEl("rect", { x: 140, y: 920, width: 620, height: 150, rx: 16, fill: "#04101c" });
const waveAxis = svgEl("line", { x1: 160, x2: 740, y1: 995, y2: 995, stroke: "#3c5670", "stroke-width": 3 });
const wave = svgEl("path", { fill: "none", stroke: "#ffc247", "stroke-width": 7 });
const waveDot = svgEl("circle", { r: 11, fill: "#fff" });

const v = new THREE.Vector3();
const toScreen = (p) => {
  v.set(...p).project(camera);
  return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
};

// Generator angle: full speed in shot 3, slowed for the close-up in shot 4.
const SLOW = 0.22;
const genAt = (t) => (t < CUTS[3] ? spin(t) : spin(CUTS[3]) - SLOW * (t - CUTS[3]));
const voltage = (t) => Math.sin((POLES / 2) * genAt(t));

function renderAt(seconds) {
  const t = cueTime(Math.min(seconds, DURATION));
  let scene;
  hero.rotor.rotation.z = spin(t);
  if (t < CUTS[1]) {
    // approach the nacelle
    const k = ease(ramp(t, 0.8, CUTS[1]));
    scene = offshore;
    look(lerp3([34, 14, 92], [17, 17, 36], k), lerp3([0, 11.5, 0], [0, 14.6, 0.8], k), 30);
  } else if (t < 12.6) {
    scene = section;
    look(new THREE.Vector3(0, 0, 30), new THREE.Vector3(0, 0.6, 0), 30);
    for (const s of streams) {
      s.dots.forEach((d, i) => {
        const u = (i / s.dots.length + t * 0.14) % 1;
        d.position.copy(s.curve.getPointAt(u));
        d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), s.curve.getTangentAt(u));
      });
    }
    lift.scale.y = 0.05 + 0.95 * ease(ramp(t, 9.6, 10.8));
    lift.visible = t > 9.6;
  } else if (t < CUTS[2]) {
    scene = offshore;
    look(new THREE.Vector3(5, 13, 62), new THREE.Vector3(0, 14, 0), 30);
  } else if (t < CUTS[4]) {
    scene = generator;
    genAngle = genAt(t);
    genRotor.rotation.z = genAngle;
    const k = ease(ramp(t, CUTS[3], CUTS[3] + 1.6));
    look(lerp3([0, 0, 48], [0, 3.5, 17], k), lerp3([0, 0, 0], [0, 3.1, 0], k), 30, 240 - 60 * k);
    // schematic: the coil at the top lights with the size of the induced voltage
    const on = ease(ramp(t, 28.45, 29.6));
    coils.forEach((m, i) => {
      const local = Math.abs(Math.sin((POLES / 2) * (genAngle - (i / COILS) * Math.PI * 2)));
      m.emissiveIntensity = on * 0.75 * local ** 2;
    });
  } else if (t < CUTS[5]) {
    scene = electric;
    look(new THREE.Vector3(0, 0, 48), new THREE.Vector3(0, 0, 0), 30, 90);
    const k = [ramp(t, 35.9, 36.8), ramp(t, 38.0, 39.4), ramp(t, 41.8, 44.6)];
    paths.forEach((p, i) => reveal(p, k[i]));
    pulses.forEach((m, i) => {
      const path = i < 1 ? 0 : i < 2 ? 1 : 2;
      const u = (t * (path === 2 ? 0.22 : 0.9) + i / 6) % 1;
      m.position.copy(paths[path].userData.curve.getPointAt(u));
      m.visible = u < k[path];
    });
  } else {
    scene = farm;
    look(new THREE.Vector3(26, 74, 74), new THREE.Vector3(0, 0, -9), 34, 310);
    for (const r of farmRotors) r.rotation.z = spin(t);
    const a = ramp(t, 46.0, 48.6);
    arrayRoutes.forEach((p) => reveal(p, a));
    const e = ramp(t, 50.0, 53.2);
    reveal(exportHot, e);
    const g = ramp(t, 54.2, 55.6);
    reveal(gridHot, g);
    movers.forEach((m, i) => {
      const u = (t * 0.45) % 1;
      if (i < 3) {
        m.position.copy(arrayRoutes[i].userData.curve.getPointAt(u));
        m.visible = a >= 1 && e < 0.05;
      } else {
        m.position.copy(exportHot.userData.curve.getPointAt(u));
        m.visible = e >= 1;
      }
    });
  }
  renderer.render(scene, camera);

  for (const l of LABELS) {
    const show = Math.min(ramp(t, l.from, l.from + 0.3), 1 - ramp(t, l.to - 0.2, l.to));
    l.el.style.opacity = show;
    l.line.style.opacity = l.dot.style.opacity = l.anchor ? show : 0;
    if (!show) continue;
    const spot = l.anchor ? toScreen(l.anchor()) : l.at;
    const y = l.at[1] || spot[1];
    l.el.style.transform = `translate(${l.at[0]}px, ${y}px) translate(-50%, -50%)`;
    l.line.setAttribute("x1", l.at[0]);
    l.line.setAttribute("y1", y);
    l.line.setAttribute("x2", spot[0]);
    l.line.setAttribute("y2", spot[1]);
    l.dot.setAttribute("cx", spot[0]);
    l.dot.setAttribute("cy", spot[1]);
  }

  const w = Math.min(ramp(t, 29.6, 30.2), 1 - ramp(t, CUTS[4] - 0.2, CUTS[4]));
  for (const el of [wavePanel, waveAxis, wave, waveDot]) el.style.opacity = w;
  if (w) {
    let d = "";
    for (let i = 0; i <= 200; i++) {
      const s = t - 4 + (i / 200) * 4;
      d += `${i ? "L" : "M"}${160 + i * 2.9} ${995 - 55 * voltage(s)}`;
    }
    wave.setAttribute("d", d);
    waveDot.setAttribute("cx", 740);
    waveDot.setAttribute("cy", 995 - 55 * voltage(t));
  }

  // short dips through the background between shots
  const cuts = [CUTS[1], 12.6, CUTS[2], CUTS[4], CUTS[5]];
  document.getElementById("fade").style.opacity = Math.max(0, ...cuts.map((c) => 1 - Math.abs(t - c) / 0.22));

  const cue = CAPTIONS.find(([a, b]) => t >= a - 0.08 && t < b + 0.25);
  const caption = document.getElementById("caption");
  caption.textContent = cue ? cue[2] : "";
  caption.style.opacity = cue ? 1 : 0;
}

window.addEventListener("hf-seek", (e) => renderAt(e.detail.time));
renderAt(0);
window.__sceneReady();
