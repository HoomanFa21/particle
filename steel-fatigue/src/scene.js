// Camera, light, labels, what happens when. Every frame is a pure function of film time.
import * as THREE from "three";
import { LENGTH, HOOK_END, CAPTIONS, cueTime } from "./timeline.js";
import { U, clamp01, mix, smooth, fade, phase, stress, seen, jump, JUMPS } from "./kit.js";
import { makeSea, seaAt, FOG, CUT_FRONT } from "./sea.js";
import { AT } from "./joint.js";
import { makeStructure, HUB } from "./structure.js";

const W = 1080, H = 1920, LIFT = 130; // the subject sits above the caption
const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $("view"), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, W / H, 0.5, 1400);
scene.fog = new THREE.Fog(FOG, 10, 120);

// reflections: a bright surface above, turquoise around, dark below
{
  const room = new THREE.Scene(), add = (m) => room.add(m);
  add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec3 p; void main(){ float h = normalize(p).y; gl_FragColor = vec4(mix(vec3(.008,.05,.10), vec3(.16,.50,.56), smoothstep(-.5, 1., h)), 1.); }" })));
  const panel = (w, h, color, power, ...pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); add(m); };
  panel(30, 20, 0xfff0dc, 6, -18, 30, 18); panel(14, 34, 0x8ff0f5, 3, 34, 6, 4); panel(26, 12, 0xdffcff, 3, 4, 28, -30);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.03).texture;
}
const key = new THREE.DirectionalLight(0xfff0da, 2.8), rim = new THREE.DirectionalLight(0x6fe6f0, 1.6), hemi = new THREE.HemisphereLight(0xa8ecf2, 0x0a2236, 0.6);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4;
scene.add(key, key.target, rim, rim.target, hemi);
const sea = makeSea(scene), str = makeStructure(scene), { joint } = str;

// ---- camera: [cue time, position, target, fov] ----
// The weld close-up does not move from 38.5 to 90 s.
const near = (x, y, z) => str.still(x, y, z).toArray();
const hot = joint.onLeg(AT), WELD = [near(hot.x + 7.0, hot.y - 3.2, hot.z + 9.6), near(hot.x + 0.02, hot.y - 0.16, hot.z), 18.5];
const PATH = [
  [15, [74, 30, 250], [0, 41, 0], 39], [18.4, [56, 15, 150], [0, 32, 0], 34], [20.3, [34, 3.6, 76], [0, 3, 0], 36],
  [21.6, [26, -5, 66], [0, -7, 0], 38], [24, [18, -12.5, 62], [0, -15, 0], 40], [30.2, [3, -12, 56], [-1, -14, 0], 40],
  [34.2, near(7.2, -3.2, 15), near(0.9, 0.2, 0.2), 24], [38.5, ...WELD], [90, ...WELD],
  [93.2, [4, -7, 50], [-1, -8, 0], 36], [97, [26, 5, 112], [0, -7, 0], 36], [108, [17, 8, 116], [0, -7.5, 0], 36], [120, [6, 10, 119], [0, -8, 0], 36],
].map(([t, p, g, f]) => [t, [...p, ...g, f]]);
const track = (() => {
  const n = PATH.length, dims = 7, m = Array.from({ length: n }, () => Array(dims).fill(0));
  for (let d = 0; d < dims; d++) {
    const h = [], s = [];
    for (let i = 0; i < n - 1; i++) { h[i] = PATH[i + 1][0] - PATH[i][0]; s[i] = (PATH[i + 1][1][d] - PATH[i][1][d]) / h[i]; }
    for (let i = 1; i < n - 1; i++) { if (s[i - 1] * s[i] <= 0) continue; const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i][d] = (a + b) / (a / s[i - 1] + b / s[i]); }
  }
  return (t) => {
    let i = 0; while (i < n - 2 && PATH[i + 1][0] <= t) i++;
    const h = PATH[i + 1][0] - PATH[i][0], u = clamp01((t - PATH[i][0]) / h), a = (1 + 2 * u) * (1 - u) ** 2, b = u * (1 - u) ** 2, c = u * u * (3 - 2 * u), e = u * u * (u - 1);
    return PATH[i][1].map((v, d) => a * v + b * h * m[i][d] + c * PATH[i + 1][1][d] + e * h * m[i + 1][d]);
  };
})();
const target = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3();
function look(t) {
  const c = track(t); camera.position.set(c[0], c[1], c[2]); target.set(c[3], c[4], c[5]);
  const d = camera.position.distanceTo(target);
  camera.fov = c[6]; camera.near = t > 19 && t < 23 ? 0.25 : Math.max(0.5, d * 0.03); /* close while it goes through the water */ camera.setViewOffset(W, H, 0, LIFT, W, H); camera.lookAt(target); camera.updateMatrixWorld();
  camera.matrixWorld.extractBasis(right, up, back);
  key.target.position.copy(target); key.position.copy(target).addScaledVector(right, -0.62 * d).addScaledVector(back, 0.42 * d); key.position.y += 1.05 * d;
  const s = key.shadow.camera, q = d * (d < 30 ? 0.3 : 0.42); s.left = s.bottom = -q; s.right = s.top = q; s.near = d * 0.1; s.far = d * 3; s.updateProjectionMatrix();
  key.shadow.normalBias = d * 0.001; key.shadow.bias = -0.0004;
  rim.target.position.copy(target); rim.position.copy(target).addScaledVector(right, 0.95 * d).addScaledVector(back, -0.35 * d); rim.position.y += 0.1 * d;
  return d;
}

// ---- labels ----
const svg = $("overlay"), svgEl = (name, attrs) => { const el = document.createElementNS("http://www.w3.org/2000/svg", name); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); svg.append(el); return el; };
let crackHalf = 0;
const J = (p) => str.place(p), onRoot = (p) => p.clone().applyMatrix4(str.root.matrix);
// [from, to, text, label place, 3D anchor, amber?]
const LABELS = [
  [23.0, 30.0, "پایه‌ی Jacket", [300, 420], () => onRoot(str.at(0, -12))],
  [31.6, 36.0, "مهاربند", [770, 300], () => J(joint.ring(1.2, 0.5, 2.3))],
  [31.9, 36.0, "پایه", [200, 560], () => J(new THREE.Vector3(0.1, -0.5, 0.89))],
  [33.0, 36.6, "محل جوش", [770, 1010], () => J(joint.onBrace(0.5).lerp(joint.onLeg(0.5), 0.5))],
  [38.0, 42.8, "تنش", [770, 980], () => J(joint.onLeg(0.95, 0.05)), true],
  [60.6, 63.4, "ترک ریز", [775, 1040], () => J(joint.crackPoint(-crackHalf - 0.03)), true],
  [64.2, 68.8, "لبه‌ی جوش", [775, 1010], () => J(joint.crackPoint(-0.10))],
  [70.6, 73.6, "نوک ترک", [775, 1010], () => J(joint.crackPoint(-crackHalf - 0.015)), true],
  [77.5, 82.6, "ترک بزرگ‌تر", [775, 1010], () => J(joint.crackPoint(-crackHalf + 0.04)), true],
  [105.0, 119.4, "این جوش", [250, 560], () => J(new THREE.Vector3(0.75, 0.3, 0.6)), true],
].map(([from, to, text, place, anchor, warm]) => {
  const el = document.createElement("div"); el.className = warm ? "label warm" : "label"; el.textContent = text; $("labels").append(el);
  const c = warm ? "#ffb13d" : "#7fd6de";
  return { from, to, place, anchor, el, line: svgEl("line", { stroke: c, "stroke-width": 3 }), dot: svgEl("circle", { r: 8, fill: "#fff", stroke: c, "stroke-width": 4 }) };
});
const toScreen = (p) => { p.project(camera); return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H]; };

// a magnifier for the crack: the same scene, seen closer and square to the weld's edge
const lensCtx = $("lens").getContext("2d"), LENS = 380, lensCam = new THREE.PerspectiveCamera(20, 1, 0.3, 300);
const ringEl = svgEl("circle", { r: 78, fill: "none", stroke: "#ffb13d", "stroke-width": 5 }), ties = [0, 1].map(() => svgEl("line", { stroke: "#ffb13d", "stroke-width": 3 }));
function lens(t, k) {
  const wide = smooth(75.2, 77, t), q = joint.crackPoint(0), n = new THREE.Vector3(q.x, 0, q.z).normalize();
  const eye = q.clone().addScaledVector(n, 3.2).add(new THREE.Vector3(-0.5, -1.9, 0.5));
  lensCam.fov = mix(6.8, 16.5, wide); lensCam.updateProjectionMatrix();
  lensCam.position.copy(J(eye)); lensCam.up.copy(camera.up); lensCam.lookAt(J(joint.crackPoint(-0.055))); lensCam.updateMatrixWorld();
  joint.flow.visible = false;
  renderer.setViewport(0, 0, LENS, LENS); renderer.setScissor(0, 0, LENS, LENS); renderer.setScissorTest(true);
  renderer.render(scene, lensCam);
  lensCtx.drawImage(renderer.domElement, 0, H - LENS, LENS, LENS, 0, 0, LENS, LENS);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  joint.flow.visible = joint.flowU.uFade.value > 0;
}

// a soft light on the weld in the last wide shot, breathing with the waves
const spot = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false, map: (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,225,160,1)"); r.addColorStop(0.25, "rgba(255,170,50,.75)"); r.addColorStop(1, "rgba(255,140,20,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return x; })() }));
spot.renderOrder = 12; scene.add(spot);

// ---- the crack: nothing, then a hair, then longer; it creeps on between the jumps ----
const crackAt = (t) => (t < JUMPS[0][0] + 1 ? 0 : 0.12 * smooth(58.2, 59.9, t) + 0.05 * smooth(69.2, 74, t) + 0.43 * smooth(74.8, 77, t) + 0.03 * smooth(77, 90, t));
const fa = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);

function chart(t) { // the last 11 s of stress; the waves crowd together by themselves when time rushes
  const span = 11, n = 1400; let d = "";
  for (let i = 0; i <= n; i++) { const x = t - span * (1 - i / n); if (x < 36.6) continue; d += `${d ? "L" : "M"}${(34 + (772 * i) / n).toFixed(1)} ${(166 - 96 * stress(x)).toFixed(1)}`; }
  $("trace").setAttribute("d", d || "M0 0"); $("now").setAttribute("cx", 806); $("now").setAttribute("cy", 166 - 96 * stress(t));
}
function compare(t) {
  const a = clamp01((t - 83.3) / 2.1), b = clamp01((t - 85.9) / 2.9); let d = "", e = "";
  for (let i = 0; i <= 200 * a; i++) { const u = i / 200; d += `${d ? "L" : "M"}${(60 + 300 * u).toFixed(1)} ${(106 - 46 * Math.sin(u * 7 * Math.PI)).toFixed(1)}`; }
  for (let i = 0; i <= 1800 * b; i++) { const u = i / 1800; e += `${e ? "L" : "M"}${(40 + 760 * u).toFixed(1)} ${(284 - 12 * Math.sin(u * 2 * Math.PI * 75)).toFixed(1)}`; }
  $("few").setAttribute("d", d || "M0 0"); $("many").setAttribute("d", e || "M0 0");
  $("snap").setAttribute("transform", "translate(394 106)"); $("snap").style.opacity = smooth(0.96, 1, a);
}

export function renderAt(seconds) {
  const s = Math.min(seconds, LENGTH), t = Math.max(cueTime(s), 15), hook = s < HOOK_END - 1e-6;
  $("slate").style.opacity = hook ? 1 : 0;
  if (hook) $("count").textContent = fa(Math.ceil(HOOK_END - s));
  const ph = phase(t), d = look(t), close = smooth(40, 14, d), calm = 1 - jump(t);

  // under water, above water, and the cutaway of the ending
  const cut = smooth(91.4, 94.2, t), wet = camera.position.y < seaAt(camera.position.x, camera.position.z, ph, s) ? 1 : 0;
  const under = t < 60 ? wet : 1 - cut;
  scene.fog.color.copy(FOG); scene.fog.near = under ? mix(150, 9, under) : mix(260, 150, cut); scene.fog.far = mix(mix(900, 420, cut), 125, under);
  if (t < 60 && !wet) scene.fog.color.setRGB(0.20, 0.47, 0.56, THREE.LinearSRGBColorSpace);
  scene.environmentIntensity = mix(0.75, 0.62, under); key.intensity = mix(2.9, 2.0, under); rim.intensity = mix(1.2, 2.0, under);
  // the frame leans as each wave goes over
  str.lean(0.0042 * Math.sin(ph) * calm);
  str.root.updateMatrixWorld(true);
  str.rotor.rotation.z = -0.42 * s;
  U.uGrow.value = smooth(57.4, 59.4, t) * 0.5 + smooth(74.6, 76.8, t) * 0.5;
  renderer.shadowMap.needsUpdate = true;

  // stress, crack
  crackHalf = crackAt(t);
  const u = joint.uniforms;
  u.uStress.value = seen(t); u.uOpen.value = seen(t); u.uCrack.value = crackHalf; u.uShow.value = smooth(34.2, 36.2, t);
  joint.flowU.uFade.value = fade(t, 64.4, 69.2, 0.7); joint.flow.visible = joint.flowU.uFade.value > 0;
  spot.position.copy(J(new THREE.Vector3(0.75, 0.3, 0.6))); spot.material.opacity = smooth(95, 97, t) * (0.25 + 0.75 * stress(t)); spot.scale.setScalar(7.5 + 2.5 * stress(t)); spot.visible = t > 95;

  sea.set({ t, time: s, under, cut, camera, phase: ph, swingK: mix(1.3, 0.42, close) * calm });
  U.uUp.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
  const lk = hook ? 0 : fade(t, 59.6, 90, 0.5);
  $("lens").style.opacity = ringEl.style.opacity = lk; ties.forEach((l) => (l.style.opacity = lk));
  if (lk) { lens(t, lk); const r = mix(56, 98, smooth(75.2, 77, t)), [x, y] = toScreen(J(joint.crackPoint(0))); ringEl.setAttribute("cx", x); ringEl.setAttribute("cy", y); ringEl.setAttribute("r", r);
    const cx = 252, cy = 782, a = Math.atan2(y - cy, x - cx); ties.forEach((l, i) => { const b = a + (i ? 1.45 : -1.45); for (const [k, v] of [["x1", cx + 195 * Math.cos(b)], ["y1", cy + 195 * Math.sin(b)], ["x2", x + r * Math.cos(b)], ["y2", y + r * Math.sin(b)]]) l.setAttribute(k, v); }); }
  if (!hook) renderer.render(scene, camera);

  for (const l of LABELS) {
    const k = hook ? 0 : fade(t, l.from, l.to, 0.35);
    l.el.style.opacity = l.line.style.opacity = l.dot.style.opacity = k; if (!k) continue;
    const q = toScreen(l.anchor());
    l.el.style.transform = `translate(${l.place[0]}px, ${l.place[1]}px) translate(-50%, -50%)`;
    for (const [a, v] of [["x1", l.place[0]], ["y1", l.place[1]], ["x2", q[0]], ["y2", q[1]]]) l.line.setAttribute(a, v);
    l.dot.setAttribute("cx", q[0]); l.dot.setAttribute("cy", q[1]);
  }
  const cmp = fade(t, 83.0, 90.0, 0.4);
  $("compare").style.opacity = cmp; if (cmp) compare(t);
  const ch = fade(t, 37.2, 83.2, 0.5);
  $("chart").style.opacity = ch; if (ch) chart(t);
  $("schematic").style.opacity = fade(t, 40.2, 90, 0.5);
  $("squeezed").style.opacity = fade(t, 56.9, 90, 0.4);
  $("term").style.opacity = fade(t, 94.3, 103.3, 0.5);
  // through the surface, and a dip inside each jump
  const cross = Math.exp(-(((t - 20.6) / 0.2) ** 2));
  $("veil").style.background = t < 30 ? "#1f8a98" : "#04182c";
  $("veil").style.opacity = hook ? 0 : Math.max(cross * 0.95, 0.42 * jump(t), smooth(119.3, 119.95, s));

  const i = CAPTIONS.findLastIndex(([a]) => s >= a - 0.08), c = i >= 0 && s < CAPTIONS[i][1] + 0.3 ? CAPTIONS[i] : null;
  $("caption").textContent = c ? c[2] : ""; $("caption").style.opacity = c ? 1 : 0;
}
let last = -1;
window.addEventListener("hf-seek", (e) => { if (e.detail.time !== last) renderAt((last = e.detail.time)); }); // the renderer seeks a frame more than once
window.__renderAt = renderAt;
document.fonts.ready.then(() => { renderAt(0); window.__sceneReady(); });
