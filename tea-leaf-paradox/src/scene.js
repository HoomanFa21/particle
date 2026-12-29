// Every frame is a pure function of film time.
import * as THREE from "three";
import { LENGTH } from "./timeline.js";
import { FLOOR, makeTable, makeGlass, makeLeaves } from "./glass.js";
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
const camera = new THREE.PerspectiveCamera(17, W / H, 1, 400);

// ---- motion, integrated once -------------------------------------------
const STEP = 1 / 60;
const spin = (t) => mix(mix(2.3, 1.05, go(t, 7.6, 9.6)), 1.7, go(t, 34, 36)); // rad/s of the tea
const turns = [0];
for (let t = 0; t < LENGTH + 1; t += STEP) turns.push(turns[turns.length - 1] + spin(t) * STEP);
const turnAt = (t) => { const x = t / STEP, i = Math.floor(x); return mix(turns[i], turns[i + 1], x - i); };
const SLOW = 0.5; // the layer on the floor turns at half the speed

// How far out the leaves still are, 1 = scattered, 0 = gathered. Only ever goes down.
const OUT = [[0, 1], [7.6, 0.55], [16, 0.51], [20.5, 0.48], [24, 0.36], [28, 0.09], [33, 0.01], [LENGTH, 0]];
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

// ---- arrows -------------------------------------------------------------
const THIRD = (Math.PI * 2) / 3;
const add = (a) => (scene.add(a.group), a);
const rings = [1.42, 1.02, 0.62].map((y, k) => [0, 1, 2].map((i) => add(flowArrow(arc(0.7, y, i * THIRD + k * 0.12, 1.45), 0.021, BLUE, { pulses: 1, speed: 0.7 }))));
const slowRing = [0, 1, 2].map((i) => add(flowArrow(arc(0.74, FLOOR + 0.1, i * THIRD + 0.3, 0.62), 0.021, AMBER, { pulses: 1, speed: 0.35 })));
// along the floor from the wall to the middle, still turning a little on the way
const inward = [-52, -8, 158, 202].map((degrees) => {
  const a = THREE.MathUtils.degToRad(degrees);
  return add(flowArrow(Array.from({ length: 9 }, (_, j) => around(mix(0.86, 0.36, j / 8), FLOOR + 0.09, a + 0.45 * (j / 8) ** 1.5)), 0.021, AMBER, { pulses: 1.3, speed: 0.75 }));
});
const rise = add(flowArrow([[0, 0.42, 0.02], [0, 0.8, 0.02], [0, 1.3, 0.02]], 0.021, AMBER, { pulses: 1.3, speed: 0.6 }));
const back = [-1, 1].map((s) => add(flowArrow([[0.1, 1.5], [0.36, 1.56], [0.66, 1.53], [0.81, 1.36], [0.83, 1.0], [0.83, 0.5]].map(([x, y]) => [s * x, y, 0.02]), 0.016, AMBER, { pulses: 2, speed: 0.6 })));

// ---- labels -------------------------------------------------------------
const NS = "http://www.w3.org/2000/svg";
const LABELS = [
  { text: "چرخش چای", from: 11.4, to: 14.8, at: [540, 322], to3: [0, 1.42, 0.7], warm: false },
  { text: "اصطکاک با کف", from: 16.8, to: 20.2, at: [540, 1285], to3: [0, FLOOR + 0.03, 0.78], warm: true },
  { text: "جریان از لبه به وسط", from: 23.4, to: 28.0, at: [540, 1285], to3: [0.14, FLOOR + 0.09, 0.6], warm: true },
  { text: "آب بالا می‌ره", from: 29.1, to: 32.4, at: [540, 322], to3: [0, 1.42, 0.02], warm: true },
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

function renderAt(seconds) {
  const t = Math.min(seconds, LENGTH);
  // The camera moves only between the two views; both views are locked off.
  const side = go(t, 7.6, 9.6) * (1 - go(t, 33.8, 35.8));
  const elevation = THREE.MathUtils.degToRad(mix(84, 15, side));
  const distance = mix(16.6, 18.6, side), lookY = mix(0.7, 1.12, side);
  camera.position.set(0, lookY + distance * Math.sin(elevation), distance * Math.cos(elevation));
  camera.lookAt(0, lookY, 0);
  camera.setViewOffset(W, H, 0, mix(mix(110, -45, go(t, 33.8, 35.8)), 115, side), W, H);
  camera.updateMatrixWorld();

  const turn = turnAt(t);
  tea.uCut.value = go(t, 8.4, 9.8) * (1 - go(t, 33.6, 34.8));
  tea.uSide.value = side;
  tea.uTurn.value = turn;
  tea.uTime.value = t;
  tea.uLayer.value = fade(t, 16.2, 21.4, 0.8);
  moveLeaves(t);

  const blue = fade(t, 10.6, 33.4, 0.7) * mix(1, 0.45, go(t, 15.6, 16.8));
  rings.flat().forEach((a) => { a.group.rotation.y = turn; a.set(go(t, 10.6, 11.8), t, blue); });
  slowRing.forEach((a) => { a.group.rotation.y = turn * SLOW; a.set(go(t, 16.2, 17.2), t, fade(t, 16.2, 21.6)); });
  inward.forEach((a) => a.set(go(t, 20.8, 23.8), t, fade(t, 20.8, 33.6) * mix(1, 0.6, go(t, 28.6, 29.6))));
  rise.set(go(t, 28.6, 29.8), t, fade(t, 28.6, 33.6));
  back.forEach((a) => a.set(go(t, 29.6, 31.4), t, 0.85 * fade(t, 29.6, 33.6)));
  renderer.render(scene, camera);

  for (const l of LABELS) {
    const show = fade(t, l.from, l.to, 0.35);
    l.el.style.opacity = l.line.style.opacity = show;
    if (!show) continue;
    const p = l.point.clone().project(camera);
    const edge = l.at[1] + (l.at[1] < 900 ? 36 : -36);
    for (const [k, x] of [["x1", l.at[0]], ["y1", edge], ["x2", (p.x * 0.5 + 0.5) * W], ["y2", (0.5 - p.y * 0.5) * H]]) l.line.setAttribute(k, x);
  }
  title.style.opacity = go(t, 38.3, 38.9);
}

window.addEventListener("hf-seek", (e) => renderAt(e.detail.time));
window.__renderAt = renderAt;
renderAt(0);
window.__sceneReady();
