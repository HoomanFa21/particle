// Camera, light and labels. Every frame is a pure function of film time.
import * as THREE from "three";
import { LENGTH as FILM, CUE_LENGTH as LENGTH, CAPTIONS, cueTime, filmTime } from "./timeline.js";
import { makeLand, uniforms, clamp01, mix, smooth, plan, U_IN, U_OUT } from "./land.js";
import { STATE } from "./state.js";
import { makeWater } from "./water.js";
import { makeWorks } from "./works.js";
import { flowArrow, BLUE, AMBER } from "./arrows.js";

const W = 1080, H = 1920;
const fade = (t, a, b, d = 0.6) => Math.min(smooth(a, a + d, t), 1 - smooth(b - d, b, t));

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("view"), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0.0030, 0.0085, 0.023);
scene.fog = new THREE.Fog(scene.background, 88, 150);
const sun = new THREE.DirectionalLight(0xffe7c8, 3.3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 42, bottom: -42, near: 10, far: 150 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.09;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xb9d2e6, 0x4a4a50, 1.5));
const { portals, cap } = makeLand(scene);
const water = makeWater(scene);
const works = makeWorks(scene, portals);
const camera = new THREE.PerspectiveCamera(30, W / H, 2, 400);

// ---- arrows -------------------------------------------------------------
const add = (a) => (scene.add(a.group), a);
const V = (x, y, z) => [x, y, z];
const riverArrows = [[-17, -8.5], [6, 14.5]].map(([a, b]) => add(flowArrow([0, 1, 2, 3].map((i) => V(0, 2.0, mix(a, b, i / 3))), 0.24, BLUE, { pulses: 1.2, speed: 0.6 })));
const route = Array.from({ length: 50 }, (_, i) => { const p = plan.getPointAt(mix(0.03, 0.955, i / 49)); return V(p.x, 3.5, p.z); });
const detour = add(flowArrow([V(0, 3.5, -21), V(0.1, 3.5, -19), ...route, V(0.1, 3.5, 19)], 0.24, AMBER, { pulses: 5, speed: 0.8 }));

// ---- camera: [time, turn, height (degrees), distance, target x, y, z, shift up in px] ----
// The valley never turns round: upstream is always at the top of the frame.
const MAIN = [7, 53, 84, 3.6, 1.5, 0.5, 100];
const PATH = [
  [0, -13, 30, 74, 0, 3.0, -9, 90],
  [7, -5, 35, 56, 0, 2.6, 0, 110],
  [13, 0, 40, 47, 0, 2.2, 0.5, 110],
  [17, 2, 42, 46, 0.2, 2.0, 0.5, 110],
  [21, ...MAIN],
  [29.6, ...MAIN],
  [32.4, 0, 84, 84, 3.6, 1.5, 0, 100],
  [36.6, 0, 84, 81, 3.6, 1.5, 0, 100],
  [39, ...MAIN],
  [58, ...MAIN],
  [65, 6, 51, 74, 3.1, 1.4, 0.8, 105],
  [73, 3, 46, 46, 0.6, 0.6, 0.6, 110],
  [78.5, 2, 45, 44, 0.4, 0.6, 0.4, 110],
  [84, 12, 41, 66, 2.6, 2.4, 0.5, 100],
  [92, 15, 40, 65, 2.8, 2.8, 0.5, 100],
  [99, 11, 47, 76, 3.4, 2.0, 0.2, 100],
  [102, ...MAIN],
  [LENGTH, ...MAIN],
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

// ---- labels: at = place on screen, to3 = what it points to ---------------
const NS = "http://www.w3.org/2000/svg";
const pt = (u, y) => { const p = plan.getPointAt(u); return [p.x, y, p.z]; };
const LABELS = [
  { text: "جهت آب", from: 1.4, to: 4.6, at: [250, 960], to3: [-1, 1.5, 3], warm: false },
  { text: "محل سد", from: 6, to: 17, at: [540, 330], to3: [0, 7.5, -0.5], warm: true },
  { text: "ورودی تونل", from: 24.4, to: 30, at: [610, 300], to3: pt(U_IN, 4.2), warm: true },
  { text: "خروجی تونل", from: 28.4, to: 30, at: [690, 1250], to3: pt(U_OUT, 2.2), warm: true },
  { text: "ورودی", from: 32.6, to: 37.4, at: [700, 330], to3: pt(U_IN, 3), warm: true },
  { text: "خروجی", from: 33.2, to: 37.4, at: [700, 1250], to3: pt(U_OUT, 3), warm: true },
  { text: "کارگاه", from: 34, to: 37.4, at: [220, 830], to3: [-1, 1.4, 0], warm: false },
  { text: "بند موقت", from: 43.6, to: 49.2, at: [250, 420], to3: [-2.2, 3.3, -8.5], warm: true },
  { text: "بند دوم", from: 61.4, to: 66, at: [250, 1240], to3: [-1.6, 3.3, 8.5], warm: true },
  { text: "کف رودخونه", from: 73.4, to: 78.6, at: [540, 330], to3: [0.3, 0.3, -1.6], warm: true },
  { text: "بدنه‌ی سد", from: 86.4, to: 91, at: [280, 380], to3: [-1.5, 4.0, 0], warm: false },
  { text: "آب هنوز از توی کوه رد می‌شه", from: 95.6, to: 99.2, at: [540, 330], to3: pt(0.42, 2.4), warm: false },
  { text: "تونل بسته شد", from: 104, to: 107, at: [560, 300], to3: pt(U_IN, 4.2), warm: true },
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
  return { ...l, el, line, point: new THREE.Vector3(...l.to3) };
});
const captionEl = document.getElementById("caption");
const wipeEl = document.getElementById("wipe"), beforeEl = document.getElementById("before"), afterEl = document.getElementById("after");

// Stretches of cue time in which nothing that casts a shadow moves: one shadow map serves each.
const STILL = [[0, 18.5], [28.9, 42.3], [47.6, 58.9], [64.6, 75.4]];
let shadowOf = null;
renderer.shadowMap.autoUpdate = false;

// The site at one moment: t in cue time for the building work, s in film time for the water.
function setSite(t, s) {
  uniforms.uCut.value = cap.position.y = STATE.cut(t);
  uniforms.uBore.value = t < 23.4 ? 0 : STATE.bore(t);
  uniforms.uWet.value = STATE.wet(t);
  // days pass while the dam goes up
  const day = smooth(82, 84, t) * (1 - smooth(96, 98.5, t)), swing = day * 0.75 * Math.sin((t - 82) * 1.35);
  sun.position.set(-20 + 34 * swing, 58, 24);
  sun.intensity = 3.3 - 0.7 * Math.abs(swing);
  works(t);
  water(t, s);
  const still = STILL.findIndex(([a, b]) => t > a && t < b);
  if (still < 0 || still !== shadowOf) renderer.shadowMap.needsUpdate = true;
  shadowOf = still;
  riverArrows.forEach((a, i) => a.set(smooth(0.8 + i * 0.5, 2.6 + i * 0.5, t), s, 0.95 * fade(t, 0.8, 5.2)));
  detour.set(smooth(32.2, 36, t), s, fade(t, 32.2, 38.6));
}
function setCamera(t) {
  const [, turn, height, distance, x, y, z, shift] = pathAt(t);
  const az = THREE.MathUtils.degToRad(turn), el = THREE.MathUtils.degToRad(height);
  camera.position.set(x + distance * Math.cos(el) * Math.sin(az), y + distance * Math.sin(el), z + distance * Math.cos(el) * Math.cos(az));
  camera.up.set(-Math.sin(az), 1, -Math.cos(az)).normalize();
  camera.lookAt(x, y, z);
  camera.setViewOffset(W, H, 0, shift, W, H);
  camera.updateMatrixWorld();
}

const FIRST = 110.6, SECOND = 115.4, WIPE = 1.1; // same frame, two moments
const BEFORE = filmTime(77) - filmTime(FIRST);
function renderAt(seconds) {
  const s = Math.min(seconds, FILM), t = cueTime(s);
  setCamera(t);
  const now = [t, s], back = [77 + (t - FIRST) * 0.3, BEFORE + s]; // the moment shown as "before": river in the tunnel, bed dry
  const a = clamp01((t - FIRST) / WIPE), b = clamp01((t - SECOND) / WIPE);
  const ka = a * a * (3 - 2 * a), kb = b * b * (3 - 2 * b), x = Math.round(W * (b > 0 ? kb : ka));
  const half = (from, width, moment) => {
    renderer.setScissor(from, 0, width, H);
    setSite(...moment);
    renderer.render(scene, camera);
  };
  if (a > 0 && b < 1) {
    renderer.setScissorTest(true);
    if (x > 0) half(0, x, b > 0 ? now : back);
    if (x < W) half(x, W - x, b > 0 ? back : now);
    renderer.setScissorTest(false);
  } else { setSite(t, s); renderer.render(scene, camera); }
  const moving = (a > 0 && a < 1) || (b > 0 && b < 1);
  wipeEl.style.opacity = moving ? 1 : 0;
  wipeEl.style.left = `${x - 3}px`;
  beforeEl.style.opacity = fade(t, FIRST + 0.9, SECOND + 0.1, 0.35);
  afterEl.style.opacity = t > SECOND ? smooth(SECOND + 0.9, SECOND + 1.3, t) : 0;

  for (const l of LABELS) {
    const show = fade(t, l.from, l.to, 0.35);
    l.el.style.opacity = l.line.style.opacity = show;
    if (!show) continue;
    const p = l.point.clone().project(camera), px = (p.x * 0.5 + 0.5) * W, py = (0.5 - p.y * 0.5) * H;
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
// The Instagram cover (cover.mjs): the dam going up in the dry, the river going round it.
window.__cover = ([moment, turn, height, d, x, y, z, shift] = [93, 17, 39, 69, 3.5, 2.4, 1.5, -245]) => {
  renderAt(filmTime(moment));
  captionEl.style.opacity = 0;
  for (const l of LABELS) l.el.style.opacity = l.line.style.opacity = 0;
  const az = THREE.MathUtils.degToRad(turn), el = THREE.MathUtils.degToRad(height);
  camera.position.set(x + d * Math.cos(el) * Math.sin(az), y + d * Math.sin(el), z + d * Math.cos(el) * Math.cos(az));
  camera.up.set(0, 1, 0);
  camera.lookAt(x, y, z);
  camera.setViewOffset(W, H, 0, shift, W, H);
  camera.updateMatrixWorld();
  renderer.render(scene, camera);
};
renderAt(0);
document.fonts.load(`700 48px "Vazir"`, "سد").then(() => window.__sceneReady());
