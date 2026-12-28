// Every frame is a pure function of film time.
import * as THREE from "three";
import { DURATION, SPEED, CAPTIONS, cueTime } from "./timeline.js";
import { C, std, flat, curveOf, studio, windLine } from "./look.js";
import { airfoil, setOpacity, HUB_Y, GEN_Z, GEN_SCALE, SEABED_Y } from "./turbine.js";
import { electrical, POLES } from "./generator.js";
import { makeWorld, STATION_Z, COAST_Z, SUB_Z, TOWN_Z } from "./world.js";

const W = 1080;
const H = 1920;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const fade = (t, a, b, d = 0.8) => ease(Math.min(ramp(t, a, a + d), 1 - ramp(t, b - d, b)));

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("view"), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const env = studio(renderer);
const world = makeWorld(env);
const { scene: main, hero, gen, lines } = world;

// Soft key that stays over the camera's shoulder, so cutaways are lit from every side.
function lights(scene) {
  const key = new THREE.DirectionalLight(0xfff1e0, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  const rim = new THREE.DirectionalLight(0x7fc4d6, 1.5);
  const hemi = new THREE.HemisphereLight(0x9cc6d6, 0x0a1c28, 0.55);
  scene.add(key, key.target, rim, rim.target, hemi);
  return { key, rim, hemi };
}
const camera = new THREE.PerspectiveCamera(30, W / H, 0.5, 900);
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const back = new THREE.Vector3();
function aim(rig, target) {
  camera.matrixWorld.extractBasis(right, up, back);
  const d = camera.position.distanceTo(target);
  rig.key.target.position.copy(target);
  rig.key.position.copy(target).addScaledVector(right, -0.75 * d).addScaledVector(back, 0.75 * d);
  rig.key.position.y += 1.0 * d;
  const s = rig.key.shadow.camera;
  const r = d * 0.36;
  s.left = s.bottom = -r;
  s.right = s.top = r;
  s.near = d * 0.2;
  s.far = d * 3;
  s.updateProjectionMatrix();
  rig.key.shadow.normalBias = d * 0.0009;
  rig.key.shadow.bias = -0.0004;
  rig.rim.target.position.copy(target);
  rig.rim.position.copy(target).addScaledVector(right, 0.9 * d).addScaledVector(back, -0.7 * d);
  rig.rim.position.y += 0.35 * d;
}
const mainLights = lights(main);

// ---- camera path: [cue time, position, target, fov, lift] ----------------
// Monotone cubic between keys, so the camera never overshoots a framing.
const PATH = [
  [0, [27, 7.5, 76], [0, 12.6, 0], 32],
  [13, [15, 16, 38], [0.4, 14.9, 0], 32],
  [24.9, [6, 12.5, 58], [0, 14.6, 0], 32],
  [29.8, [9, 14, 47], [0, 14.8, 0], 32],
  [34.8, [19, 17.6, 6.5], [0, 14.9, 0.55], 28],
  [40.0, [16, 17, 1.5], [0, 14.95, 0.6], 26],
  [45.2, [2.6, 16.2, -12.4], [0, 15, 0.6], 25],
  [47, [1.5, 15.9, -11.2], [0, 15, 0.65], 25],
  [54.2, [0.55, 15.6, -9.9], [0, 15, 0.65], 25],
  [58.6, [0.55, 16.35, -2.7], [0, 15.86, 0.65], 25],
  [68, [0.42, 16.3, -2.35], [0, 15.88, 0.65], 25],
  [75.4, [0.34, 16.25, -2.5], [0, 15.86, 0.65], 25],
  [79.6, [1.4, 15.8, -8.6], [0, 15, 0.6], 25],
  [83.6, [9.8, 16.4, 0.1], [0, 14.92, 0.1], 28],
  [87.4, [7.0, 15.8, -1.0], [0, 14.85, -0.75], 27],
  [89, [6.9, 15.7, -1.2], [0, 14.85, -0.95], 27],
  [92.2, [6.9, 15.6, -2.5], [0, 14.75, -2.1], 27],
  [94.2, [9.5, 15.2, -2.2], [0, 13.9, -1.5], 28],
  [97.0, [12.5, 6.5, -4.2], [0, 5.0, 0], 32],
  [98.8, [9.5, -1.0, -2.5], [0, -2.9, 1.8], 36],
  [99.7, [6.6, -1.1, 0.6], [0, -3.6, 9], 38],
  [100.4, [7, 11, -7], [0, -2, 20], 38],
  [102.2, [-5, 98, -76], [0, 0, 14], 42],
  [104.8, [-6, 84, -52], [0, 0, 26], 39],
  [106.6, [-13, 33, 2], [0, 1.5, STATION_Z + 2], 32],
  [108.2, [-15, 29, 34], [0, 0, STATION_Z + 28], 32],
  [109.8, [-11, 19, 66], [0, 0.5, COAST_Z + 2], 32],
  [112.6, [-7.5, 11.5, 85], [0.3, 1.6, SUB_Z + 1], 32],
  [115.6, [-6, 11, 104], [1.0, 3.2, TOWN_Z - 12], 32],
  [118.4, [-4.6, 10.4, 116.5], [0.2, 3.4, TOWN_Z + 6], 32],
  [120, [-4.4, 10.3, 117.4], [0.2, 3.4, TOWN_Z + 6.4], 32],
].map(([t, p, g, fov]) => [t, [...p, ...g, fov]]);
const track = (() => {
  const n = PATH.length;
  const dims = PATH[0][1].length;
  const m = Array.from({ length: n }, () => Array(dims).fill(0));
  for (let d = 0; d < dims; d++) {
    const h = [], s = [];
    for (let i = 0; i < n - 1; i++) { h[i] = PATH[i + 1][0] - PATH[i][0]; s[i] = (PATH[i + 1][1][d] - PATH[i][1][d]) / h[i]; }
    for (let i = 1; i < n - 1; i++) {
      if (s[i - 1] * s[i] <= 0) continue;
      const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
      m[i][d] = (w1 + w2) / (w1 / s[i - 1] + w2 / s[i]);
    }
  }
  return (t) => {
    let i = 0;
    while (i < n - 2 && PATH[i + 1][0] <= t) i++;
    const h = PATH[i + 1][0] - PATH[i][0], u = clamp01((t - PATH[i][0]) / h);
    const a = (1 + 2 * u) * (1 - u) ** 2, b = u * (1 - u) ** 2, c = u * u * (3 - 2 * u), e = u * u * (u - 1);
    return PATH[i][1].map((v, d) => a * v + b * h * m[i][d] + c * PATH[i + 1][1][d] + e * h * m[i + 1][d]);
  };
})();
let still = null; // [position, target, fov] for a cover, instead of the camera path
const LIFT = 170; // subject sits above the caption band
const target = new THREE.Vector3();
function look(pos, to, fov, near) {
  camera.position.set(...pos);
  target.set(...to);
  camera.fov = fov;
  camera.near = near;
  camera.far = 1400;
  camera.setViewOffset(W, H, 0, LIFT, W, H);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}

// ---- rotor angle ----------------------------------------------------------
// Speed (rad/s) against cue time; hub and generator always share the same angle.
const FULL = 0.75;
const SLOW = 0.2;
const speedAt = (t) => {
  if (t < 55) return 0.1 + (FULL - 0.1) * ease(ramp(t, 0.2, 5));
  return FULL + (SLOW - FULL) * Math.min(ease(ramp(t, 55, 57.5)), 1 - ease(ramp(t, 79, 81)));
};
const STEP = 1 / 120;
const angles = new Float64Array(DURATION / STEP + 2);
for (let i = 1; i < angles.length; i++) angles[i] = angles[i - 1] - STEP * speedAt(cueTime((i - 0.5) * STEP));
const angleAt = (s) => {
  const x = Math.max(0, s) / STEP, i = Math.min(angles.length - 2, Math.floor(x));
  return angles[i] + (angles[i + 1] - angles[i]) * (x - i);
};

// ---- shot 2: blade section -------------------------------------------------
const section = new THREE.Scene();
section.environment = env;
section.environmentIntensity = 0.6;
section.add(world.sky.clone());
const sectionLights = lights(section);
{
  const shape = new THREE.Shape(airfoil(7, 0.19, 0.05, 48).map(([x, y]) => new THREE.Vector2(x, y)));
  const span = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 16, bevelEnabled: false }), std(C.steel));
  span.position.z = -16;
  const face = new THREE.Mesh(new THREE.ShapeGeometry(shape), std(C.steelMid, { roughness: 0.6 }));
  face.position.z = 0.012;
  const inner = new THREE.Shape(airfoil(6.4, 0.155, 0.055, 48).map(([x, y]) => new THREE.Vector2(x, y + 0.01)));
  const hollow = new THREE.Mesh(new THREE.ShapeGeometry(inner), std(0x182b38, { roughness: 0.9 }));
  hollow.position.z = 0.024;
  const web = (x, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, h), std(C.steelMid)); m.position.set(x, 0.29, 0.036); return m; };
  const foil = new THREE.Group();
  foil.add(span, face, hollow, web(-0.9, 0.98), web(0.7, 0.98));
  foil.rotation.z = -0.14;
  foil.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  section.add(foil);
}
const streams = [-2.7, -1.75, -1.0, 1.15, 1.75, 2.5, 3.4].map((y0, n) => {
  const pts = [];
  for (let x = -9; x <= 9.01; x += 0.5) {
    const near = Math.exp(-((x + 0.3) ** 2) / 7) * Math.exp(-Math.abs(y0) / 2.4);
    // flow rises ahead of the section, speeds over the top and leaves downward
    pts.push([x, y0 + (y0 > 0 ? 1.0 : -0.25) * near - 0.55 * Math.tanh((x - 1.5) / 2) * Math.exp(-Math.abs(y0) / 3), 0.25]);
  }
  const curve = curveOf(pts);
  const base = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.018, 8), flat(0x3f8796, { transparent: true, opacity: 0.55 }));
  const cones = Array.from({ length: 6 }, () => new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 14), flat(0xc9eaf0)));
  section.add(base, ...cones);
  return { curve, cones, speed: y0 > 0 ? 0.175 : 0.125, phase: n * 0.13 };
});
const arrowMat = flat(0xf4fbfd);
const lift = new THREE.Group();
{
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 16).translate(0, 0.5, 0), arrowMat);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.95, 24).translate(0, 0.47, 0), arrowMat);
  lift.add(stem, tip);
  lift.position.set(-0.4, 0.95, 0.4);
  lift.userData.set = (len) => { stem.scale.y = Math.max(0.001, len); tip.position.y = len; };
  section.add(lift);
}

// arrows on the blades: the part of that force that turns the rotor
const push = [0, 1, 2].map((i) => {
  const g = new THREE.Group();
  g.rotation.z = (i * Math.PI * 2) / 3;
  const m = flat(0xf4fbfd, { transparent: true });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.7, 12), m);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 18), m);
  stem.rotation.z = tip.rotation.z = -Math.PI / 2;
  stem.position.set(1.35, 7.6, 0.25);
  tip.position.set(2.45, 7.6, 0.25);
  g.add(stem, tip);
  hero.spinner.add(g);
  return { g, m };
});

// ---- labels ----------------------------------------------------------------
const labelRoot = document.getElementById("labels");
const svg = document.getElementById("overlay");
const NS = "http://www.w3.org/2000/svg";
const svgEl = (name, attrs) => {
  const el = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  svg.append(el);
  return el;
};
let angle = 0;
const onGen = (x, y, z) => [x * GEN_SCALE, HUB_Y + y * GEN_SCALE, GEN_Z + z * GEN_SCALE];
const turning = (r, a, z) => onGen(-Math.sin(a) * r, Math.cos(a) * r, z);
// [from, to, text, label position (0 = follow the anchor), 3D anchor, power?]
const LABELS = [
  [14.0, 24.3, "برش پره", [300, 1130], () => [-1.5, -0.28, 0.1]],
  [18.6, 24.3, "فشار کمتر", [800, 420], () => [1.1, 1.75, 0.3]],
  [18.6, 24.3, "فشار بیشتر", [790, 1130], () => [0.6, -0.95, 0.3]],
  [21.6, 24.3, "نیروی بَرا", [270, 400], () => [-0.4, 3.6, 0.4]],
  [35.6, 40.0, "ژنراتور", [330, 470], () => [0, HUB_Y + 1.3, GEN_Z + 0.15]],
  [36.8, 40.0, "مرکز پره‌ها", [250, 1080], () => [0.72, HUB_Y - 0.1, 2.45]],
  [46.4, 55.0, "آهن‌رباها (چرخان)", [290, 330], () => turning(4.28, angle + (2 * Math.PI * magnetNear(angle, -0.62)) / POLES, 0)],
  [50.8, 55.0, "سیم‌پیچ‌ها (ثابت)", [770, 1190], () => onGen(-2.35, -2.5, -0.1)],
  [58.8, 79.0, "آهن‌ربا", [265, 305], () => turning(4.28, angle + (2 * Math.PI * magnetNear(angle, -0.2)) / POLES, 0)],
  [59.4, 79.0, "سیم‌پیچ", [800, 1000], () => onGen(-0.28, 3.2, -0.1)],
  [62.0, 68.2, "میدان مغناطیسی", [790, 305], () => onGen(0, 3.75, -0.14)],
  [82.0, 85.7, "ژنراتور", [215, 480], () => [0.6, 16.05, GEN_Z + 0.15]],
  [86.0, 90.6, "مبدل", [250, 330], () => [0.45, 15.42, -0.85], true],
  [89.6, 94.0, "ترانسفورماتور", [700, 1080], () => [0.3, 14.2, -2.35], true],
  [97.9, 99.3, "کابل کف دریا", [300, 1190], () => [0, SEABED_Y + 0.2, 2.2], true],
  [101.6, 103.6, "توربین‌ها", [270, 1120], () => [0, HUB_Y - 0.6, -3]],
  [102.1, 107.4, "پست دریایی", [830, 330], () => [2, 5, STATION_Z], true],
  [107.4, 109.8, "کابل اصلی تا ساحل", [300, 1000], () => lines.toShore.curve.getPointAt(0.97 * lines.toShore.uniforms.uReveal.value).toArray(), true],
  [110.4, 112.7, "پست ساحلی", [820, 1200], () => [-2.9, 1.4, SUB_Z - 1.45], true],
  [112.4, 115.0, "شبکه‌ی برق", [780, 340], () => [1.5, 6.8, SUB_Z + 11], true],
].map(([from, to, text, at, anchor, power]) => {
  const el = document.createElement("div");
  el.className = power ? "label power" : "label";
  el.textContent = text;
  labelRoot.append(el);
  const color = power ? "#f0ac4a" : "#9fbac5";
  return {
    from, to, at, anchor, el,
    line: svgEl("line", { stroke: color, "stroke-width": 2.5 }),
    dot: svgEl("circle", { r: 7, fill: "#f6fbfc", stroke: color, "stroke-width": 3.5 }),
  };
});
// index of the light-coloured magnet currently closest to angle a
function magnetNear(th, a) {
  return 2 * Math.round((a - th) / ((2 * Math.PI) / POLES) / 2);
}
const slowTag = document.getElementById("slow");
const v = new THREE.Vector3();
const toScreen = (p) => {
  v.set(...p).project(camera);
  return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
};

// ---- voltage trace ---------------------------------------------------------
const WAVE = { x: 190, y: 1215, w: 700, amp: 62, span: 5.5 };
const wavePanel = svgEl("rect", { x: WAVE.x - 26, y: WAVE.y - 96, width: WAVE.w + 52, height: 192, rx: 18, fill: "#071624", "fill-opacity": 0.86, stroke: "#23414f", "stroke-width": 2 });
const waveAxis = svgEl("line", { x1: WAVE.x, x2: WAVE.x + WAVE.w, y1: WAVE.y, y2: WAVE.y, stroke: "#35586a", "stroke-width": 2.5 });
const wave = svgEl("path", { fill: "none", stroke: "#f0ac4a", "stroke-width": 6, "stroke-linejoin": "round" });
const waveDot = svgEl("circle", { r: 11, fill: "#fff3d8" });
const waveName = document.getElementById("waveName");

const caption = document.getElementById("caption");
const fadeEl = document.getElementById("fade");
const CUTS = [13.2, 24.75]; // into and out of the blade section

function renderSection(t) {
  const k = ease(ramp(t, CUTS[0], 18.2));
  const mix = (a, b) => a.map((x, i) => x + (b[i] - x) * k);
  look(mix([-15, 8, 17], [-2.5, 2.4, 25]), mix([0, 0.2, -2], [0.1, 0.55, 0]), 30, 0.5);
  aim(sectionLights, target);
  for (const s of streams) {
    s.cones.forEach((d, i) => {
      const u = (i / s.cones.length + s.phase + t * s.speed) % 1;
      d.position.copy(s.curve.getPointAt(u));
      d.quaternion.setFromUnitVectors(up.set(0, 1, 0), s.curve.getTangentAt(u));
    });
  }
  const g = ease(ramp(t, 21.0, 22.4));
  lift.visible = g > 0;
  lift.userData.set(2.5 * g);
  renderer.render(section, camera);
}

function renderMain(t, s) {
  const c = still ?? track(t);
  const dist = Math.hypot(c[0] - c[3], c[1] - c[4], c[2] - c[5]);
  look(c.slice(0, 3), c.slice(3, 6), c[6], Math.min(1, Math.max(0.12, dist * 0.04)));
  aim(mainLights, target);
  world.sky.position.copy(camera.position);

  // rotation
  angle = angleAt(s);
  hero.rotor.rotation.z = angle;
  gen.rotor.rotation.z = angle;
  world.spinners.forEach((r, i) => (r.rotation.z = angle + i * 0.7));

  // opening the nacelle, and closing it again before the route leaves
  const near = ease(ramp(t, 33.4, 35.6));
  const closed = ease(ramp(t, 97.5, 98.5)); // out of frame
  hero.coverNear.position.x = 1.6 * near * (1 - closed);
  setOpacity([hero.coverNear], Math.max(1 - near, closed));
  setOpacity([hero.coverFar], 1 - fade(t, 41.8, 82.6, 1.6));
  setOpacity([world.eq], t < 60 ? 1 - ease(ramp(t, 41.6, 43.4)) : ease(ramp(t, 80.4, 82.2)));
  setOpacity([hero.towerNear], 1 - ease(ramp(t, 92.4, 94.4)));
  world.eq.visible &&= t > 33 && t < 104;
  gen.all.visible = t > 32 && t < 104;
  // face-on views look from inside the nacelle, so the tower top steps aside
  const windK = Math.max(1 - ease(ramp(t, 11.2, 13)), fade(t, 24.9, 33.0, 1.2)) * ease(ramp(t, 0, 0.5) * 0.5 + 0.5);
  world.wind.visible = windK > 0;
  for (const g of world.gusts) { g.uniforms.uTime.value = s * 0.3; g.uniforms.uFade.value = 0.62 * windK; }
  const pk = fade(t, 25.4, 30.2, 0.7);
  for (const p of push) { p.g.visible = pk > 0; p.m.opacity = pk; }

  // coils: arrows follow the magnets, copper lights with the induced voltage
  const fluxK = fade(t, 61.4, 79.6, 1);
  const voltK = fade(t, 64.8, 80.6, 1);
  for (const coil of gen.coils) {
    const e = electrical(angle, coil.angle);
    const f = Math.cos(e);
    coil.arrow.visible = fluxK > 0 && Math.abs(Math.sin(coil.angle / 2)) < 0.4;
    coil.arrow.scale.set(1, (Math.sign(f) || 1) * Math.max(0.05, Math.abs(f)), 1);
    coil.white.opacity = fluxK * (0.25 + 0.75 * Math.abs(f));
    coil.copper.emissiveIntensity = voltK * 0.42 * Math.sin(e) ** 2;
  }

  // the route
  const wide = ease(ramp(t, 100.2, 101.9));
  const extra = 0.17 * wide * (1 - ease(ramp(t, 104.6, 107)));
  for (const l of [lines.down, lines.toStation, lines.toShore, ...world.arrays]) l.uniforms.uExtra.value = extra;
  lines.toStation.uniforms.uExtra.value = Math.max(extra, 0.05 * ramp(t, 99.7, 100.3));
  const casing = ease(ramp(t, 80.4, 82.2));
  setOpacity(Object.values(lines).map((l) => l.cable), casing);
  lines.toConverter.set(t > 80 ? ramp(t, 83.4, 85.6) : 0, s);
  lines.toTransformer.set(ramp(t, 88.0, 89.4), s);
  lines.down.set(t < 92 ? 0 : 0.36 * ramp(t, 92.2, 94.6) + 0.64 * ramp(t, 94.6, 98.6), s);
  lines.toStation.set(ramp(t, 98.6, 101.9), s);
  world.arrays.forEach((l, i) => l.set(ramp(t, 100.6, 102.6), s));
  lines.toShore.set(ramp(t, 105.6, 110.2), s);
  world.busbar.set(ramp(t, 110.2, 111.4), s);
  world.grid.forEach((l) => l.set(ramp(t, 111.4, 115.4), s));
  for (const w of world.windows) {
    const k = ease(ramp(t, 114.8 + 2.6 * w.on, 115.5 + 2.6 * w.on));
    w.m.color.setRGB(0.012 + 0.93 * k, 0.03 + 0.55 * k, 0.05 + 0.17 * k, THREE.LinearSRGBColorSpace);
  }
  world.farm.visible = world.land.visible = t > 99.8;
  for (const l of Object.values(lines)) l.group.visible = t > 80;

  // sea and air
  const below = camera.position.y < 0;
  world.water.uniforms.uTime.value = s;
  world.water.uniforms.uAlpha.value = 0.93 - 0.43 * Math.max(wide, ease(ramp(t, 95, 97.5)));
  world.motes.visible = below;
  world.motes.position.set(Math.sin(s * 0.2) * 0.4, 0.1 * Math.sin(s * 0.5), -s * 0.12 + 11);
  world.sky.visible = !below;
  main.background = below ? deepSea : null;
  main.fog.color.set(below ? 0x0a2b3a : 0x0d2f3d);
  main.fog.near = below ? 4 : 110;
  main.fog.far = below ? 42 : 460;
  mainLights.key.intensity = below ? 1.5 : 2.5;
  mainLights.hemi.intensity = below ? 0.9 : 0.55 - 0.2 * wide;
  renderer.render(main, camera);
}
const deepSea = new THREE.Color(0x0a2b3a);

function renderAt(seconds) {
  const s = Math.min(seconds, DURATION);
  const t = cueTime(s);
  if (t >= CUTS[0] && t < CUTS[1]) renderSection(t);
  else renderMain(t, s);

  for (const l of LABELS) {
    const show = ease(Math.min(ramp(t, l.from, l.from + 0.35), 1 - ramp(t, l.to - 0.3, l.to)));
    l.el.style.opacity = l.line.style.opacity = l.dot.style.opacity = show;
    if (!show) continue;
    const spot = toScreen(l.anchor());
    l.el.style.transform = `translate(${l.at[0]}px, ${l.at[1]}px) translate(-50%, -50%)`;
    for (const [k, x] of [["x1", l.at[0]], ["y1", l.at[1]], ["x2", spot[0]], ["y2", spot[1]]]) l.line.setAttribute(k, x);
    l.dot.setAttribute("cx", spot[0]);
    l.dot.setAttribute("cy", spot[1]);
  }

  slowTag.style.opacity = fade(t, 57.2, 79.4, 0.5);
  const w = fade(t, 65.2, 79.2, 0.6);
  for (const el of [wavePanel, waveAxis, wave, waveDot, waveName]) el.style.opacity = w;
  if (w) {
    let d = "";
    const from = Math.max(s - WAVE.span, 0);
    const volt = (x) => WAVE.y - WAVE.amp * Math.sin(electrical(angleAt(x), 0));
    for (let i = 0; i <= 220; i++) {
      const x = from + (i / 220) * WAVE.span;
      if (cueTime(x) < 64.9) continue;
      d += `${d ? "L" : "M"}${(WAVE.x + (i / 220) * WAVE.w).toFixed(1)} ${volt(x).toFixed(1)}`;
    }
    wave.setAttribute("d", d);
    waveDot.setAttribute("cx", WAVE.x + WAVE.w);
    waveDot.setAttribute("cy", volt(s));
  }

  // short dips around the blade section, a fade up at the start and down at the end
  fadeEl.style.opacity = Math.max(0, ...CUTS.map((c) => 1 - Math.abs(t - c) / 0.3), ease(ramp(s, 119.45, 119.97)));

  // captions follow the voice directly and stay until its last sound has faded
  const i = CAPTIONS.findLastIndex(([a]) => s >= a - 0.08);
  const cue = i >= 0 && s < CAPTIONS[i][1] + 0.3 ? CAPTIONS[i] : null;
  caption.textContent = cue ? cue[2] : "";
  caption.style.opacity = cue ? 1 : 0;
}

window.addEventListener("hf-seek", (e) => renderAt(e.detail.time * SPEED));
window.__cover = (cue, view) => {
  let s = 0;
  while (s < DURATION && cueTime(s) < cue) s += 0.01;
  still = view;
  renderAt(s);
  still = null;
};
window.__renderAt = renderAt;
renderAt(0);
window.__sceneReady();
