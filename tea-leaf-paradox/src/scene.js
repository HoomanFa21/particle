// Every frame is a pure function of film time.
import * as THREE from "three";
import { LENGTH as FILM, CUE_LENGTH as LENGTH, CAPTIONS, cueTime } from "./timeline.js";
import { FLOOR, makeTable, makeGlass, makeLeaves } from "./glass.js";
import { makeProps, makeSpecks } from "./props.js";
import { flowArrow, arc, around, BLUE, AMBER } from "./arrows.js";

const W = 1080, H = 1920;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const go = (t, a, b) => ease(ramp(t, a, b));
const fade = (t, a, b, d = 0.6) => Math.min(go(t, a, a + d), 1 - go(t, b - d, b));
const mix = (a, b, k) => a + (b - a) * k;

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("view"), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0.0022, 0.0066, 0.019);
const key = new THREE.DirectionalLight(0xfff0dc, 3.2);
key.position.set(-4, 7, 4);
scene.add(key, new THREE.HemisphereLight(0xffd9a0, 0xc06a1c, 1.5));
makeTable(scene);
const tea = makeGlass(scene);
const { mesh: leaves, info } = makeLeaves(scene);
const { spoon, steam, steamUniforms } = makeProps(scene);
const camera = new THREE.PerspectiveCamera(17, W / H, 1, 600);

// ---- motion, integrated once -------------------------------------------
const STEP = 1 / 60;
const spin = (t) => mix(mix(2.5, 1.05, go(t, 8.6, 11)), 1.7, go(t, 41, 44)); // rad/s of the tea
const turns = [0];
for (let t = 0; t < LENGTH + 1; t += STEP) turns.push(turns[turns.length - 1] + spin(t) * STEP);
const turnAt = (t) => { const x = t / STEP, i = Math.floor(x); return mix(turns[i], turns[i + 1], x - i); };
const SLOW = 0.5; // the layer on the floor turns at half the speed

// How far out the leaves still are, 1 = scattered, 0 = gathered. Only ever goes down.
const OUT = [[0, 1], [3.6, 0.88], [8.6, 0.55], [18, 0.51], [28, 0.48], [31, 0.36], [35, 0.08], [41, 0.01], [LENGTH, 0]];
const slopes = OUT.slice(1).map(([b, y], i) => (y - OUT[i][1]) / (b - OUT[i][0]));
const tangent = OUT.map((_, i) => (i === 0 ? slopes[0] : i === OUT.length - 1 ? 0 : (2 * slopes[i - 1] * slopes[i]) / (slopes[i - 1] + slopes[i])));
const outAt = (t) => {
  let i = 0;
  while (i < OUT.length - 2 && OUT[i + 1][0] <= t) i++;
  const h = OUT[i + 1][0] - OUT[i][0], u = clamp01((t - OUT[i][0]) / h);
  return (1 + 2 * u) * (1 - u) ** 2 * OUT[i][1] + u * (1 - u) ** 2 * h * tangent[i] + u * u * (3 - 2 * u) * OUT[i + 1][1] + u * u * (u - 1) * h * tangent[i + 1];
};
const dummy = new THREE.Object3D();
function moveLeaves(t) {
  const out = outAt(t), turn = turnAt(t) * SLOW;
  info.forEach((leaf, i) => {
    const r = mix(leaf.r1, leaf.r0, out);
    const a = leaf.angle + turn * (1 + leaf.drift * out);
    const [x, , z] = around(r, 0, a);
    dummy.position.set(x, FLOOR + 0.015 + leaf.pile * (1 - out) + 0.007 * (1 + Math.sin(t * 2.1 + leaf.phase)), z);
    dummy.rotation.set(leaf.tilt * (1 - 0.5 * out), a + leaf.turn, leaf.tilt * 0.6, "YXZ");
    dummy.scale.set(leaf.size, leaf.size, leaf.size * leaf.wide);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
  });
  leaves.instanceMatrix.needsUpdate = true;
}

const specks = makeSpecks(scene, LENGTH, spin, SLOW);

// ---- arrows -------------------------------------------------------------
const THIRD = (Math.PI * 2) / 3;
const add = (a) => (scene.add(a.group), a);
const rings = [1.42, 1.02, 0.62].map((y, k) => [0, 1, 2].map((i) => add(flowArrow(arc(0.7, y, i * THIRD + k * 0.12, 1.45), 0.021, BLUE, { pulses: 1, speed: 0.7 }))));
// the turning tea leans on the wall
const push = [1.36, 0.98, 0.6].flatMap((y) => [0, 180].map((d) => { const a = THREE.MathUtils.degToRad(d); return add(flowArrow([0.42, 0.55, 0.68, 0.8].map((x) => around(x, y, a)), 0.021, BLUE, { pulses: 0.8, speed: 0.8 })); }));
const slowRing = [0, 1, 2].map((i) => add(flowArrow(arc(0.74, FLOOR + 0.1, i * THIRD + 0.3, 0.62), 0.021, AMBER, { pulses: 1, speed: 0.35 })));
// along the floor from the wall to the middle, still turning a little on the way
const inward = [-52, -8, 158, 202].map((degrees) => {
  const a = THREE.MathUtils.degToRad(degrees);
  return add(flowArrow(Array.from({ length: 9 }, (_, j) => around(mix(0.86, 0.36, j / 8), FLOOR + 0.09, a + 0.45 * (j / 8) ** 1.5)), 0.021, AMBER, { pulses: 1.3, speed: 0.75 }));
});
const rise = add(flowArrow([[0, 0.42, 0.02], [0, 0.8, 0.02], [0, 1.3, 0.02]], 0.021, AMBER, { pulses: 1.3, speed: 0.6 }));
const back = [-1, 1].map((s) => add(flowArrow([[0.1, 1.5], [0.36, 1.56], [0.66, 1.53], [0.81, 1.36], [0.83, 1.0], [0.83, 0.5]].map(([x, y]) => [s * x, y, 0.02]), 0.016, AMBER, { pulses: 2, speed: 0.6 })));

// ---- camera: [time, turn, height (degrees), distance, target x, target y, shift up in px] ----
const PATH = [
  [0, -34, 21, 44, -0.45, 1.0, -20],
  [4.4, 0, 82, 17.2, 0, 0.7, 110],
  [8.6, 0, 85, 13.2, 0, 0.3, 110],
  [11.4, 0, 15, 18.6, 0, 1.12, 115],
  [15.4, 0, 14, 17.8, 0, 1.1, 115],
  [18.0, 7, 12, 9.6, 0.16, 0.44, 120],
  [21.6, 4, 12, 9.0, 0.12, 0.42, 120],
  [23.4, 0, 16, 17.0, 0, 1.08, 115],
  [26.2, 0, 16, 16.6, 0, 1.06, 115],
  [28.4, -5, 18, 11.4, 0, 0.45, 115],
  [31.0, -2, 22, 10.2, 0, 0.36, 115],
  [34.6, 2, 27, 8.2, 0, 0.27, 115],
  [37.4, 0, 14, 18.0, 0, 1.12, 115],
  [40.6, 0, 14, 17.6, 0, 1.1, 115],
  [43.6, 0, 84, 12.0, 0, 0.3, 90],
  [45.4, 0, 84, 12.0, 0, 0.3, 90],
  [48.6, 0, 80, 17.0, 0, 0.7, -45],
  [51.4, 0, 78, 17.4, 0, 0.7, -45],
  [54.2, 20, 27, 28.5, 0, 0.8, -400],
  [57.0, 25, 25, 27.5, 0, 0.8, -400],
  [61.6, 0, 84, 11.0, 0, 0.3, 90],
  [LENGTH, 0, 84, 10.6, 0, 0.3, 90],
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

// ---- labels -------------------------------------------------------------
const NS = "http://www.w3.org/2000/svg";
const LABELS = [
  { text: "چرخش چای", from: 12.8, to: 15.4, at: [540, 322], to3: [0, 1.42, 0.7], warm: false },
  { text: "اصطکاک با کف", from: 18.8, to: 21.6, at: [540, 1262], to3: [0.3, FLOOR, 0.55], warm: true },
  { text: "فشار به دیواره", from: 23.6, to: 26.2, at: [540, 322], to3: [0.7, 1.36, 0], warm: false },
  { text: "جریان از لبه به وسط", from: 30.2, to: 34.0, at: [540, 1262], to3: [0, FLOOR, 0.62], warm: true },
  { text: "آب بالا می‌ره", from: 36.2, to: 40.4, at: [540, 322], to3: [0, 1.42, 0.02], warm: true },
].map((l) => {
  const el = document.createElement("div");
  el.className = `label${l.warm ? " warm" : ""}`;
  el.textContent = l.text;
  document.getElementById("labels").append(el);
  const line = document.createElementNS(NS, "line");
  line.setAttribute("stroke", l.warm ? "#ffbe55" : "#63bdf5");
  line.setAttribute("stroke-width", 3);
  document.getElementById("overlay").append(line);
  el.style.transform = `translate(${l.at[0]}px, ${l.at[1]}px) translate(-50%, -50%)`;
  return { ...l, el, line, point: new THREE.Vector3(...l.to3) };
});
const title = document.getElementById("title");
const captionEl = document.getElementById("caption");
const card = document.getElementById("einstein");

function renderAt(seconds) {
  const s = Math.min(seconds, FILM), t = cueTime(s);
  const [, turnDeg, height, distance, tx, ty, shift] = pathAt(t);
  const az = THREE.MathUtils.degToRad(turnDeg), el = THREE.MathUtils.degToRad(height);
  camera.position.set(tx + distance * Math.cos(el) * Math.sin(az), ty + distance * Math.sin(el), distance * Math.cos(el) * Math.cos(az));
  camera.up.set(-Math.sin(az), 1, -Math.cos(az)).normalize();
  camera.lookAt(tx, ty, 0);
  camera.setViewOffset(W, H, 0, shift, W, H);
  camera.updateMatrixWorld();

  const turn = turnAt(t);
  tea.uCut.value = go(t, 9.6, 11.4) * (1 - go(t, 41.0, 42.6));
  tea.uSide.value = 1 - go(height, 25, 75);
  tea.uTurn.value = turn;
  tea.uTime.value = t;
  tea.uLayer.value = fade(t, 17.8, 30.4, 0.8);
  moveLeaves(t);
  specks(t, 0.85 * fade(t, 10.6, 42, 1));

  // the spoon goes round with the tea, then lifts out to the right
  const lift = go(t, 2.5, 3.9), a = turn + 0.6;
  spoon.visible = lift < 1;
  const [sx, , sz] = around(0.46, 0, a);
  spoon.position.set(sx + 5 * lift ** 2, FLOOR + 0.12 + 5.5 * lift, sz);
  spoon.rotation.set(0.22 * Math.sin(-a), -a * (1 - lift) , -0.24 - 0.3 * lift, "ZXY");
  steamUniforms.uTime.value = t;
  steamUniforms.uFade.value = (1 - go(height, 32, 62)) * (1 - fade(t, 9, 43.5, 1.2));
  steam.forEach((m) => { m.rotation.y = az; m.visible = steamUniforms.uFade.value > 0.003; });

  const blue = fade(t, 11.8, 41, 0.7) * mix(1, 0.4, go(t, 21.8, 23.2)) * mix(1, 0.4, go(t, 28.6, 30) - go(t, 35, 36.5));
  rings.flat().forEach((r) => { r.group.rotation.y = turn; r.set(go(t, 11.8, 13), t, blue); });
  push.forEach((r) => r.set(go(t, 22.8, 24.4), t, fade(t, 22.8, 27.2)));
  slowRing.forEach((r) => { r.group.rotation.y = turn * SLOW; r.set(go(t, 17.6, 18.8), t, fade(t, 17.6, 30)); });
  inward.forEach((r) => r.set(go(t, 29.4, 32), t, fade(t, 29.4, 41) * mix(1, 0.6, go(t, 35.6, 36.6))));
  rise.set(go(t, 35.6, 37), t, fade(t, 35.6, 41));
  back.forEach((r) => r.set(go(t, 36.8, 38.6), t, 0.85 * fade(t, 36.8, 41)));
  renderer.render(scene, camera);

  for (const l of LABELS) {
    const show = fade(t, l.from, l.to, 0.35);
    l.el.style.opacity = l.line.style.opacity = show;
    if (!show) continue;
    const p = l.point.clone().project(camera);
    const edge = l.at[1] + (l.at[1] < 900 ? 36 : -36);
    for (const [k, x] of [["x1", l.at[0]], ["y1", edge], ["x2", (p.x * 0.5 + 0.5) * W], ["y2", (0.5 - p.y * 0.5) * H]]) l.line.setAttribute(k, x);
  }
  caption(s);
  title.style.opacity = fade(t, 48.6, 52.0, 0.5);
  const show = fade(t, 52.4, 57.6, 0.7);
  card.style.opacity = show;
  card.style.transform = `translateY(${(1 - show) * -36}px)`;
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
// The Instagram cover (cover.mjs): leaves gathered, spoon in the glass, seen from above at an angle.
window.__cover = () => {
  renderAt(FILM - 0.5);
  captionEl.style.opacity = 0;
  const el = THREE.MathUtils.degToRad(81), d = 17.6;
  camera.position.set(0, 0.95 + d * Math.sin(el), d * Math.cos(el));
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0.95, 0);
  camera.setViewOffset(W, H, 0, -215, W, H);
  camera.updateMatrixWorld();
  tea.uSide.value = 0;
  inward.forEach((r) => r.set(1, 0.55, 1));
  spoon.visible = true;
  spoon.position.set(0.62, FLOOR + 0.2, -0.3);
  spoon.rotation.set(0.05, 0.35, -0.36, "ZXY");
  steam.forEach((m) => { m.visible = false; });
  renderer.render(scene, camera);
};
renderAt(0);
document.fonts.load(`700 48px "Vazir"`, "چای").then(() => window.__sceneReady());
