// Camera, light and labels. Every frame is a pure function of film time.
import * as THREE from "three";
import { LENGTH as FILM, CUE_LENGTH as LENGTH, CAPTIONS, cueTime, filmTime } from "./timeline.js";
import { AXIS, HERO, ringStart, RING, SHAFT, STATION, X_HERO, STATE, face, clamp01, mix, smooth } from "./state.js";
import { makeGround } from "./ground.js";
import { makeCity } from "./city.js";
import { makeLining } from "./lining.js";
import { makeMachine } from "./machine.js";
import { makeStation } from "./station.js";
import { flowArrow, BLUE } from "./arrows.js";

const W = 1080, H = 1920;
const fade = (t, a, b, d = 0.6) => Math.min(smooth(a, a + d, t), 1 - smooth(b - d, b, t));

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("view"), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0.0045, 0.013, 0.034);
scene.fog = new THREE.Fog(scene.background, 90, 175);
const sun = new THREE.DirectionalLight(0xffe2bd, 3.0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xb9d2e6, 0x59504a, 1.55));
const fill = new THREE.DirectionalLight(0xffdfb8, 1.25);
scene.add(fill, fill.target);
const ground = makeGround(scene), city = makeCity(scene), lining = makeLining(scene), machine = makeMachine(scene), station = makeStation(scene);
const camera = new THREE.PerspectiveCamera(30, W / H, 2, 420);

// ---- arrows --------------------------------------------------------------
const add = (a) => (scene.add(a.group), a);
const SAND = [0.98, 0.86, 0.66];
const soilWay = add(flowArrow([[-1.2, 1.2, 0.9], [-1.7, -1.2, 0.9], [-2.4, -2.35, 0.9], [-5, -1.2, 0.9], [-8.6, 0.55, 0.9], [-11, 0.75, 0.9], [-15, 0.75, 0.9]], 0.1, SAND, { pulses: 3, speed: 0.9 }));
const press = [2.1, 0, -2.1].flatMap((y) => [add(flowArrow([[3.4, y, 0.5], [2.4, y, 0.5], [1.15, y, 0.5]], 0.12, BLUE, { pulses: 1, speed: 0.8 })), add(flowArrow([[-2.3, y + 0.6, 0.7], [-1.9, y + 0.6, 0.7], [-1.15, y + 0.6, 0.7]], 0.1, SAND, { pulses: 1, speed: 0.8 }))]);
const drive = add(flowArrow([[X_HERO - 6.4, AXIS + 4.7, 0.6], [X_HERO - 4.4, AXIS + 4.7, 0.6], [X_HERO - 1.6, AXIS + 4.7, 0.6]], 0.16, [1, 0.7, 0.22], { pulses: 1, speed: 0.8 }));

// ---- camera: [time, turn, height (degrees), distance, target x, y, z, shift up in px] ----
// The section never turns round: the machine always drives to the right.
const MAIN = [-36, 13, 44, ringStart(HERO) + 2.5, AXIS, 0, 120];
const END = [-13, 9, 68, 21.2, -9.6, 0, 60];
const PATH = [
  [0, -26, 25, 50, 0, 2.6, -8, 60],
  [4.0, -18, 20, 54, -1, 1.6, -7, 60],
  [8, -8, 10, 74, -2.4, -5.8, 0, 190],
  [13, -4, 8, 62, -3, -8.6, 0, 110],
  [16.6, -3, 8, 60, -2.4, -8.8, 0, 110],
  [19.2, 8, 15, 74, -31, -5.5, 0, 80],
  [27.2, 12, 13, 68, -31, -7.0, 0, 80],
  [30, 48, 7, 36, -27.2, -12, 0, 110],
  [33.2, 46, 7, 35, -26.6, -12, 0, 110],
  [35.6, 26, 7, 45, -23.4, -12, 0, 110],
  [38.4, 4, 5, 46, -4.6, -11.8, 0, 110],
  [42, 0, 5, 45, -4.0, -11.8, 0, 110],
  [45, 6, 6, 34, 0.6, -12, 0, 110],
  [48.6, 6, 6, 33, 1.0, -12, 0, 110],
  [52, -8, 9, 45, -0.8, -11.6, 0, 110],
  [55.4, -10, 9, 45, 0, -11.6, 0, 110],
  [58.4, ...MAIN],
  [81, ...MAIN],
  [86.6, -9, 11, 100, 14, -7.4, 0, 90],
  [92, -7, 11, 104, 20.5, -7.4, 0, 90],
  [97, -6, 11, 98, 26.5, -7.4, 0, 90],
  [101, -8, 10, 84, 26, -8.4, 0, 80],
  [104, ...END],
  [LENGTH, ...END],
];
// Monotone cubic: smooth through the keys and still where two keys match.
function pathAt(t) {
  let i = 0;
  while (i < PATH.length - 2 && PATH[i + 1][0] <= t) i++;
  const h = PATH[i + 1][0] - PATH[i][0], u = clamp01((t - PATH[i][0]) / h);
  const slope = (j, k) => (PATH[j + 1][k] - PATH[j][k]) / (PATH[j + 1][0] - PATH[j][0]);
  const tan = (j, k) => {
    if (j === 0 || j === PATH.length - 1) return 0;
    const a = slope(j - 1, k), b = slope(j, k);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  return PATH[i].map((v, k) => (k === 0 ? t : (1 + 2 * u) * (1 - u) ** 2 * v + u * (1 - u) ** 2 * h * tan(i, k) + u * u * (3 - 2 * u) * PATH[i + 1][k] + u * u * (u - 1) * h * tan(i + 1, k)));
}

// ---- labels: at = place on screen, to3 = what it points to (a point, or a function of cue time) ----
const NS = "http://www.w3.org/2000/svg";
const near = (x, y, z = 0) => (t) => [face(t) + x, AXIS + y, z]; // rides with the machine
const LABELS = [
  { text: "دستگاه حفاری", from: 8.6, to: 16.6, at: [540, 330], to3: near(-3, 3.5, 0.6), warm: true },
  { text: "گود ورودی", from: 21.6, to: 25.6, at: [540, 300], to3: [-31, -3, 0], warm: false },
  { text: "صفحه‌ی برش", from: 29.2, to: 35, at: [540, 330], to3: near(0, 2.6, 0.5), warm: true },
  { text: "مسیر خاک", from: 38.2, to: 42.4, at: [330, 420], to3: near(-9.6, 0.7, 0.9), warm: false },
  { text: "فشار کنترل‌شده", from: 44, to: 49.2, at: [540, 330], to3: near(-1.4, 2.6, 0), warm: false },
  { text: "پوسته‌ی فولادی", from: 50, to: 55.6, at: [540, 330], to3: near(-4, 3.5, 0), warm: false },
  { text: "بازوی نصب", from: 59.6, to: 63.6, at: [250, 330], to3: near(-7.45, 0.6, 1.2), warm: true },
  { text: "قطعه‌ی آخر", from: 66.8, to: 70, at: [330, 330], to3: [ringStart(HERO) + 0.9, AXIS + 3.38 * Math.sin(0.907), 3.38 * Math.cos(0.907)], warm: false },
  { text: "حلقه کامل شد", from: 70.3, to: 73.6, at: [330, 330], to3: [ringStart(HERO) + 0.9, AXIS + 3.38, 0], warm: false },
  { text: "جک‌ها به حلقه تکیه می‌کنن", from: 75, to: 80.8, at: [540, 330], to3: near(-5.6, 3.12 * 0.83, 3.12 * 0.56), warm: true },
  { text: "ایستگاه", from: 91.8, to: 97.8, at: [700, 250], to3: [36, -1.5, 0], warm: false },
  { text: "تونل", from: 91.8, to: 97.8, at: [170, 1300], to3: near(-10.4, -3.2), warm: false },
  { text: "ریل", from: 104.4, to: 108, at: [200, 1300], to3: [14.5, AXIS - 1.9, 0.72], warm: false },
  { text: "برق", from: 105.2, to: 108, at: [230, 640], to3: [14.3, AXIS + 2.25, 0], warm: true },
  { text: "تهویه", from: 105.9, to: 108, at: [470, 640], to3: [19.5, AXIS + 1.7, -1.7], warm: false },
  { text: "کنترل قطار", from: 106.6, to: 109, at: [560, 1300], to3: [21.4, AXIS + 0.3, -2.2], warm: false },
  { text: "مرز حلقه‌ها", from: 114.2, to: 118, at: [300, 600], to3: [ringStart(25), AXIS + 2.75, -1.4], warm: true },
].map((l) => {
  const el = document.createElement("div");
  el.className = `label${l.warm ? " warm" : ""}`;
  el.textContent = l.text;
  document.getElementById("labels").append(el);
  const line = document.createElementNS(NS, "line");
  line.setAttribute("stroke", l.warm ? "#ffbe55" : "#63bdf5");
  line.setAttribute("stroke-width", 3.5);
  document.getElementById("overlay").append(line);
  el.style.transform = `translate(${l.at[0]}px, ${l.at[1]}px) translate(-50%, -50%)`;
  return { ...l, el, line, point: new THREE.Vector3() };
});
const captionEl = document.getElementById("caption");

function setSite(t, s) {
  ground(t);
  city(t, s);
  lining.set(t);
  machine.set(t, s, lining.pose());
  station(t);
  const x = face(t);
  soilWay.group.position.set(x, AXIS, 0);
  soilWay.set(smooth(37.6, 40.6, t), s, fade(t, 37.6, 42.8));
  press.forEach((a, i) => { a.group.position.set(x, AXIS, 0); a.set(smooth(43.4 + (i % 2) * 0.9, 44.6 + (i % 2) * 0.9, t), s, fade(t, 43.4, 49.4)); });
  drive.set(smooth(77.2, 79.4, t), s, fade(t, 77.2, 81.2));
}
function setCamera(t) {
  const [, turn, height, distance, x, y, z, shift] = pathAt(t);
  aim(turn, height, distance, x, y, z, shift);
}
function aim(turn, height, d, x, y, z, shift) {
  const az = THREE.MathUtils.degToRad(turn), el = THREE.MathUtils.degToRad(height);
  camera.position.set(x + d * Math.cos(el) * Math.sin(az), y + d * Math.sin(el), z + d * Math.cos(el) * Math.cos(az));
  camera.lookAt(x, y, z);
  camera.setViewOffset(W, H, 0, shift, W, H);
  camera.updateMatrixWorld();
  // the light follows the frame, in steps, so the shadow map stays sharp and does not swim
  const size = Math.min(62, Math.max(20, d * 0.62)), cx = Math.round(x / 4) * 4;
  sun.target.position.set(cx, -5, -5);
  sun.position.set(cx - 26, 38, 52);
  fill.target.position.set(cx, AXIS, 0);
  fill.position.set(cx + 60, AXIS + 14, 34);
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 5, far: 170 });
  sun.shadow.camera.updateProjectionMatrix();
}

function renderAt(seconds) {
  const s = Math.min(seconds, FILM), t = cueTime(s);
  setCamera(t);
  setSite(t, s);
  renderer.render(scene, camera);
  for (const l of LABELS) {
    const show = fade(t, l.from, l.to, 0.35);
    l.el.style.opacity = l.line.style.opacity = show;
    if (!show) continue;
    l.point.set(...(typeof l.to3 === "function" ? l.to3(t) : l.to3));
    const p = l.point.project(camera), px = (p.x * 0.5 + 0.5) * W, py = (0.5 - p.y * 0.5) * H;
    const edge = l.at[1] + (py > l.at[1] ? 36 : -36);
    for (const [k, v] of [["x1", l.at[0]], ["y1", edge], ["x2", px], ["y2", py]]) l.line.setAttribute(k, v);
  }
  caption(s);
}

function caption(s) {
  // captions follow the voice directly and stay until its last sound has faded
  const i = CAPTIONS.findLastIndex(([a]) => s >= a - 0.08);
  const cue = i >= 0 && s < CAPTIONS[i][1] + 0.3 ? CAPTIONS[i] : null;
  if (captionEl.textContent !== (cue ? cue[2] : "")) {
    captionEl.textContent = cue ? cue[2] : "";
    captionEl.style.width = "auto";
    const range = document.createRange(); // shrink the box to the wrapped lines
    range.selectNodeContents(captionEl);
    captionEl.style.width = `${Math.ceil(range.getBoundingClientRect().width) + 56}px`;
  }
  captionEl.style.opacity = cue ? 1 : 0;
}

window.addEventListener("hf-seek", (e) => renderAt(e.detail.time));
window.__renderAt = renderAt;
// The Instagram cover (cover.mjs).
window.__cover = ([moment, turn, height, d, x, y, z, shift] = [109.42, 48, 11, 43, 1.9, -8.2, 0, -175]) => {
  renderAt(filmTime(moment));
  captionEl.style.opacity = 0;
  for (const l of LABELS) l.el.style.opacity = l.line.style.opacity = 0;
  for (const a of [soilWay, drive, ...press]) a.group.visible = false;
  scene.getObjectByName("nose").visible = true;
  aim(turn, height, d, x, y, z, shift);
  renderer.render(scene, camera);
};
renderAt(0);
document.fonts.load(`700 48px "Vazir"`, "مترو").then(() => window.__sceneReady());
