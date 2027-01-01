// Camera, light, what happens when, labels. Every frame is a pure function of film time.
import * as THREE from "three";
import { LENGTH as FILM, CUE_LENGTH as LENGTH, CAPTIONS, cueTime, filmTime } from "./timeline.js";
import { TURN, angle, clamp01, fade, mix, power, smooth, stillHeat, turningHeat, turned, NX, NZ } from "./physics.js";
import { makeLook } from "./look.js";
import { makeOven, MAG, PORT } from "./oven.js";
import { makeFood, topOf, SIZE, PIECES } from "./food.js";
import { makeWaves, MINT, swing } from "./waves.js";
import { makeMolecules, warmth, FROM } from "./molecules.js";
import { makeSteam } from "./steam.js";
import { flowArrow } from "./arrows.js";

const W = 1080, H = 1920;
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("view"), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const look = makeLook(scene, renderer);
const oven = makeOven(scene), food = makeFood(scene), waves = makeWaves(scene), molecules = makeMolecules(), steam = makeSteam(scene);
const camera = new THREE.PerspectiveCamera(30, W / H, 1, 600);

// ---- arrows ----
const add = (a) => (scene.add(a.group), a), y = PORT.y, AMBER = [1, 0.62, 0.16];
const way = add(flowArrow([[22.6, y, -3], [17, y, -3], [2, y, -0.4], [-16.2, y, 2.6]], 0.26, MINT, { pulses: 3, speed: 1 }));
const bounce = add(flowArrow([[-16.2, y, 2.6], [-12, y - 1.6, 3.2], [-7.6, y - 3.4, 3.9], [-3.4, 9.6, 4.4]], 0.26, MINT, { pulses: 2, speed: 1 }));
const S = 2.3, h = SIZE.h, over = (x, z, d = 0) => S + topOf(x, z) + d; // d above the skin at x, z
const enter = [[-13.6, S + 2.0, -9.5, S + 2.0], [13.6, S + 2.0, 9.5, S + 2.0], ...[-4.5, 0, 4.5].map((x) => [x, S + h + 5, x, over(x, 1.7, 0.8)])].map(([a, b, c, d]) => add(flowArrow([[a, b, 0.5], [(a + c) / 2, (b + d) / 2, 0.5], [c, d, 0.5]], 0.17, MINT, { pulses: 1.4, speed: 1.2 })));
const inward = [[-7.4, 2.0, -3.7, 2.0], [7.4, 2.0, 3.7, 2.0], [-3.4, 4.1, -2.0, 2.9], [3.4, 4.1, 2.0, 2.9]].map(([a, b, c, d]) => add(flowArrow([[a, S + b, 0.4], [(a + c) / 2, S + (b + d) / 2, 0.4], [c, S + d, 0.4]], 0.13, [1, 0.93, 0.80], { pulses: 1, speed: 0.9 })));

// ---- the two spots of the main shot, and the followed point of the turntable shot ----
export const HOT = [-4.7, 0], COLD = [4.5, 0];
const ringM = () => new THREE.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { uShow: { value: 0 } }, vertexShader: "varying vec2 v; void main(){ v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: "uniform float uShow; varying vec2 v; void main(){ float r = length(v), w = fwidth(r); float a = 1. - smoothstep(.13, .13 + w, abs(r - 2.75)); float b = 1. - smoothstep(.26, .26 + w, abs(r - 2.75)); gl_FragColor = vec4(mix(vec3(.02,.05,.09), vec3(1.), a), max(a, b * .7) * uShow); }" });
const rings = [HOT, COLD].map(([x, z]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), ringM()); m.position.set(x, over(x, z, -0.2), z); m.renderOrder = 5; scene.add(m); return m; });
const POINT = [5.6, 2.2], TRAIL = 220;
const dot = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }));
const halo = new THREE.Mesh(new THREE.SphereGeometry(0.86, 28, 20), new THREE.MeshBasicMaterial({ color: 0x06121f, depthTest: false, transparent: true }));
halo.renderOrder = 11; dot.renderOrder = 12;
const trailG = new THREE.BufferGeometry(), tp = new Float32Array((TRAIL + 1) * 6), tc = new Float32Array((TRAIL + 1) * 6), ti = [];
for (let i = 0; i < TRAIL; i++) ti.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
trailG.setAttribute("position", new THREE.BufferAttribute(tp, 3)); trailG.setAttribute("color", new THREE.BufferAttribute(tc, 3)); trailG.setIndex(ti);
const trail = new THREE.Mesh(trailG, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, transparent: true }));
trail.renderOrder = 10; trail.frustumCulled = false;
scene.add(halo, dot, trail);

// ---- the food through the film ----
const OUT = 43; // where the plate stands in front of the oven at the start
const outAt = (t) => OUT * (1 - smooth(9.6, 13.4, t));
const VARIANTS = [[95.3, "whole"], [95.6, "leg"], [97.9, "fillet"], [99.9, "whole"]];
function piecesAt(t) {
  const parts = { whole: 1 }, size = { ...SIZE };
  if (t > 95.3 && t < 102.6) for (let i = 1; i < VARIANTS.length; i++) {
    const [at, name] = VARIANTS[i], out = smooth(at, at + 0.32, t), k = smooth(at + 0.28, at + 0.7, t);
    if (out > 0) { for (const p in parts) parts[p] *= 1 - out; parts[name] = Math.max(parts[name] ?? 0, k); }
    for (const q in size) size[q] = mix(size[q], PIECES[name][q], smooth(at, at + 0.7, t));
  }
  return [parts, size];
}
const placeAt = (t) => { const k = smooth(99.9, 100.6, t) * (1 - smooth(102.2, 103.2, t)); return [2.3 * k, 2.4 * k]; };
const cool = (heat, k) => { for (let i = 0; i < heat.length; i++) heat[i] *= k; };
function setFood(t) {
  const th = angle(t), out = outAt(t), [dx, dz] = placeAt(t), [parts, s] = piecesAt(t);
  food.group.position.set(0, -4.0 * smooth(14, 26, out), out);
  food.group.rotation.y = oven.table.rotation.y = th;
  food.show(t > 104 ? { half: 1 } : parts, s.h);
  const [lx, lz] = turned(dx, dz, -th);
  food.all.position.x = lx; food.all.position.z = lz;
  if (t < 30) { stillHeat(food.heat, 13); cool(food.heat, 1 - smooth(10.2, 13.2, t)); }
  else if (t < 55) { stillHeat(food.heat, 5 * smooth(31, 36, t)); }
  else if (t < TURN[0]) { stillHeat(food.heat, 0.82 * Math.max(0, Math.min(t, 80) - 61.5)); cool(food.heat, 1 - smooth(80.2, 82.2, t)); }
  else if (t < 95.3) { turningHeat(food.heat, t); cool(food.heat, 1 - smooth(94.5, 95.2, t)); }
  else {
    const a = [...VARIANTS].reverse().find(([at]) => t >= at)?.[0] ?? 95.3, next = VARIANTS.find(([at]) => at > t)?.[0] ?? 102.4;
    // the grid sits on the food, which may be turned: heat it where it stands in the oven
    const c = Math.cos(th), q = Math.sin(th), dose = 0.3 * Math.min(1.7, SIZE.h / s.h) * 12 * smooth(a + 0.35, a + 1.1, t), away = 1 - smooth(next - 0.12, next + 0.02, t);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = -11.5 + (23 * (i + 0.5)) / NX, z = -11.5 + (23 * (j + 0.5)) / NZ; food.heat[j * NX + i] = away * (1 - Math.exp(-dose * power(x * c + z * q + dx, -x * q + z * c + dz))); }
  }
  food.update();
  const sect = t > 103 ? 1 : 0;
  food.u.uSect.value = sect;
  food.u.uHalf.value = t > 104 ? 1 : 0;
  food.section.visible = t > 104;
  if (sect) { food.cutHeat(t); food.group.rotation.y = 0; }
  // the chicken keeps its own colour until the heat begins to matter, then the heat view comes in
  const v = t < 95.3 ? 0 : [...VARIANTS].reverse().find(([at]) => t >= at)[0], n = VARIANTS.find(([at]) => at > t)?.[0] ?? 102.4;
  food.u.uTint.value = t < 30 ? fade(t, 3.0, 11.6, 1.8) : t < 55 ? 1 : t < 82 ? Math.min(smooth(60.6, 63.6, t), 1 - smooth(80.2, 81.7, t)) : t < 95.3 ? Math.min(smooth(83, 85.4, t), 1 - smooth(94.4, 95.2, t)) : t < 103 ? Math.min(smooth(v + 0.3, v + 0.9, t), 1 - smooth(n - 0.35, n, t)) : smooth(104.5, 106, t);
  food.u.uNatural.value = t > 20 && t < 55 ? 1 : 0;
  steam(t, food.group.position, 1 - smooth(9.4, 11, t));
}

// ---- camera: [time, turn, height (degrees), distance, target x, y, z, shift up in px] ----
const MAIN = [0, 38, 80, 0, 7.8, 0, 90];
const PATH = [
  [0, -26, 32, 92, 0, 4, OUT - 6, 60],
  [4.6, -10, 37, 78, 0, 2, OUT, 60],
  [8.8, 5, 37, 80, 0, 2, OUT, 60],
  [13.4, -16, 28, 118, 4, 8, 6, 60],
  [16.2, -18, 38, 150, 7.5, 8, 0, 40],
  [18.0, -10, 36, 74, 22.5, 11, -2, 40],
  [22.4, -5, 40, 74, 21.5, 11, -2, 40],
  [25.4, -9, 46, 146, 5, 8, 0, 40],
  [29.2, -2, 46, 136, 0.5, 8, 0, 40],
  [31.8, 2, 47, 120, 0, 8, 0, 40],
  [35.6, 4, 44, 82, 0, 7, 0, 60],
  [38.2, 2, 52, 9, -4.7, 8, 0.6, 0],
  [54.8, 0, 47, 92, 0, 6.6, 0, 60],
  [57.4, ...MAIN],
  [80.0, ...MAIN],
  [83.0, 0, 86, 86, 0, 5, 0, 60],
  [93.8, 0, 86, 86, 0, 5, 0, 60],
  [96.4, 0, 48, 90, 0, 6, 0, 60],
  [101.8, 0, 48, 90, 0, 6, 0, 60],
  [104.6, -7, 17, 78, 0.8, 6.2, 0, 60],
  [114.5, 6, 15, 75, 0.9, 6.2, 0, 60],
  [120, 0, 13, 69, 0.9, 5.8, 0, 60],
];
function pathAt(t) {
  let i = 0;
  while (i < PATH.length - 2 && PATH[i + 1][0] <= t) i++;
  const w = PATH[i + 1][0] - PATH[i][0], u = clamp01((t - PATH[i][0]) / w);
  const slope = (j, k) => (PATH[j + 1][k] - PATH[j][k]) / (PATH[j + 1][0] - PATH[j][0]);
  const tan = (j, k) => { if (j === 0 || j === PATH.length - 1) return 0; const a = slope(j - 1, k), b = slope(j, k); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  return PATH[i].map((v, k) => (k === 0 ? t : (1 + 2 * u) * (1 - u) ** 2 * v + u * (1 - u) ** 2 * w * tan(i, k) + u * u * (3 - 2 * u) * PATH[i + 1][k] + u * u * (u - 1) * w * tan(i + 1, k)));
}
// the closing shot: the chicken of the opening again, one side hot, the other cold
const CLOSE = 121.2, closing = (t) => t > CLOSE, held = (t) => (closing(t) ? 5.2 + 0.45 * (t - CLOSE) : t);
const closeAt = (t) => { const k = (t - CLOSE) / (LENGTH - CLOSE); return [mix(10, -4, k), 36, mix(76, 90, k), 0, 2, OUT, 60]; };
function aim(turn, height, d, x, yy, z, shift) {
  const az = THREE.MathUtils.degToRad(turn), el = THREE.MathUtils.degToRad(height);
  camera.position.set(x + d * Math.cos(el) * Math.sin(az), yy + d * Math.sin(el), z + d * Math.cos(el) * Math.cos(az));
  camera.lookAt(x, yy, z);
  camera.setViewOffset(W, H, 0, shift, W, H);
  camera.updateMatrixWorld();
}

function setSite(t, s) {
  oven.cut.value = mix(60, -20, smooth(13.2, 15.8, t));
  oven.roof.visible = t < 15.9;
  oven.group.visible = t < 104.4;
  look.lamp.intensity = 700 * (1 - 0.75 * smooth(103, 104.4, t)); // the last shot is only the food
  setFood(t);
  const u = waves.u, still = smooth(56.4, 60.4, t);
  u.uTime.value = s;
  u.uAge.value = t < 50 ? t - 21.2 : t - 48;
  u.uPackets.value = t < 40 ? fade(t, 21.2, 37.4, 0.8) : smooth(54, 55.6, t) * (1 - still);
  u.uStand.value = still * (1 - smooth(102.2, 103.2, t)) * (t > 50 ? 1 : 0);
  u.uSwing.value = swing(s);
  u.uClear.value = t < 50 ? 0.55 * smooth(30.5, 32.5, t) : mix(0, 0.93, smooth(59.5, 61.4, t));
  u.uTurn.value = food.group.rotation.y;
  const [, shp] = piecesAt(t), [dx, dz] = placeAt(t);
  u.uHole.value.set(dx, dz, shp.a, shp.b);
  waves.sheet.position.y = t < 50 ? PORT.y : mix(PORT.y, 7.2, smooth(56, 60, t));
  u.uLift.value = t < 50 ? 1.1 : 1.5;
  waves.sheet.visible = u.uPackets.value + u.uStand.value > 0.004;
  waves.arrows(fade(t, 60.6, 80.8, 0.9), s, S + h + 5.4, 4.5);
  way.set(smooth(23.2, 27.6, t), s, fade(t, 23.2, 32.6));
  bounce.set(smooth(27.8, 30.6, t), s, fade(t, 27.8, 35));
  enter.forEach((a, i) => a.set(smooth(104.8 + i * 0.12, 105.9 + i * 0.12, t), s, fade(t, 104.8, 110.6)));
  inward.forEach((a, i) => a.set(smooth(110.8 + i * 0.1, 112 + i * 0.1, t), s, fade(t, 110.8, 116)));
  rings.forEach((r, i) => { r.material.uniforms.uShow.value = fade(t, 63.5 + i * 3.2, 80.6, 0.5); r.visible = r.material.uniforms.uShow.value > 0; });
  // the followed point: brighter trail where the field is stronger
  const show = fade(t, 82.4, 94.9, 0.6), th = angle(t), R = Math.hypot(...POINT), len = Math.min(th, 2 * Math.PI * 0.97), py = S + h + 0.5;
  dot.visible = halo.visible = trail.visible = show > 0;
  if (show) {
    const [px, pz] = turned(...POINT, th);
    dot.position.set(px, py, pz); halo.position.copy(dot.position);
    dot.material.opacity = halo.material.opacity = trail.material.opacity = show;
    for (let i = 0; i <= TRAIL; i++) {
      const a = th - (i / TRAIL) * len, [x, z] = turned(...POINT, a), k = clamp01(power(x, z) * 2.1), w = 0.26 + 0.34 * k;
      tp.set([x * (1 - w / R), py, z * (1 - w / R), x * (1 + w / R), py, z * (1 + w / R)], i * 6);
      const c = MINT.map((v) => mix(0.10, v, k) + 0.12 * k); tc.set([...c, ...c], i * 6);
    }
    trailG.attributes.position.needsUpdate = trailG.attributes.color.needsUpdate = true;
  }
}

// ---- labels: at = place on screen, to3 = what it points to ----
const NS = "http://www.w3.org/2000/svg";
const topAt = (x, z) => [x, over(x, z, 0.1), z], first = (x) => [x, over(x, 0) - 4, OUT];
const LABELS = [
  { text: "داغ", from: 3.6, to: 9.4, at: [250, 560], to3: first(-4.7), warm: true },
  { text: "هنوز سرد", from: 5.0, to: 9.4, at: [800, 560], to3: first(4.6) },
  { text: "داغ", from: 122.4, to: 130, at: [250, 560], to3: first(-4.7), warm: true },
  { text: "سرد", from: 123.2, to: 130, at: [800, 560], to3: first(4.6) },
  { text: "مگنترون", from: 17.6, to: 23, at: [540, 330], to3: [MAG[0] + 2, MAG[1] + 2.6, MAG[2]], warm: true },
  { text: "ورود موج", from: 24, to: 28, at: [800, 400], to3: [17, PORT.y + 1, PORT.z], mint: true },
  { text: "بازتاب از دیواره", from: 28, to: 32, at: [270, 400], to3: [-16.4, PORT.y + 0.4, 2.6], mint: true },
  { text: "جذب در غذا", from: 32.2, to: 35.6, at: [540, 330], to3: [-3.6, 8.6, 3.2], warm: true },
  { text: "میدان الکتریکی", from: 40.2, to: 45, at: [300, 330], mol: () => [-4.4, 8.8, -3.2], mint: true },
  { text: "مولکول آب", from: 45.4, to: 50.2, at: [700, 330], mol: () => molecules.place(1).toArray() },
  { text: "تقویت", from: 63.6, to: 68.8, at: [230, 1195], to3: topAt(...HOT), mint: true },
  { text: "اثر کمتر", from: 66.8, to: 70, at: [850, 1195], to3: topAt(...COLD) },
  { text: "انرژی بیشتر", from: 72.4, to: 80, at: [230, 1195], to3: topAt(HOT[0], 2.6), warm: true },
  { text: "انرژی کمتر", from: 72.9, to: 80, at: [850, 1195], to3: topAt(COLD[0], 2.6) },
  { text: "مسیر یک نقطه", from: 84, to: 89, at: [540, 500], to3: () => dot.position.toArray(), mint: true },
  { text: "شکل", from: 95.8, to: 97.9, at: [540, 500], to3: () => [0, 7.0, 0] },
  { text: "ضخامت", from: 98.0, to: 99.9, at: [540, 500], to3: () => [0, 4.6, 0] },
  { text: "جای غذا", from: 100, to: 102, at: [540, 500], to3: () => [2.6, 9.4, 3] },
  { text: "وسطش هنوز سرده", from: 116.2, to: 120.9, at: [540, 1330], to3: [-1, S + 3.4, 1.8] },
].map((l) => {
  const el = document.createElement("div"), stroke = l.warm ? "#ffb13d" : l.mint ? "#2ff5d6" : "#8fc4ee";
  el.className = `label${l.warm ? " warm" : l.mint ? " mint" : ""}`;
  el.textContent = l.text;
  document.getElementById("labels").append(el);
  const line = document.createElementNS(NS, "line");
  line.setAttribute("stroke", stroke);
  line.setAttribute("stroke-width", 3.5);
  document.getElementById("overlay").append(line);
  el.style.transform = `translate(${l.at[0]}px, ${l.at[1]}px) translate(-50%, -50%)`;
  return { ...l, el, line, point: new THREE.Vector3() };
});
const captionEl = document.getElementById("caption"), veil = document.getElementById("veil");
const keyField = document.getElementById("keyField"), keyHeat = document.getElementById("keyHeat"), wave = document.getElementById("keyWave");

const inside = (t) => t > FROM && t < 55.2;
function renderAt(seconds) {
  const s = Math.min(seconds, FILM), t = cueTime(s);
  let cam = camera;
  if (inside(t)) { molecules.set(t); cam = molecules.camera; renderer.render(molecules.scene, cam); }
  else { aim(...(closing(t) ? closeAt(t) : pathAt(t).slice(1))); setSite(held(t), s); renderer.render(scene, camera); }
  veil.style.opacity = Math.max(1 - Math.abs(clamp01((t - 36.9) / 1.4) * 2 - 1), 1 - Math.abs(clamp01((t - 54.8) / 0.8) * 2 - 1), 1 - Math.abs(clamp01((t - CLOSE + 0.45) / 0.9) * 2 - 1)) ** 0.7;
  const kf = Math.max(fade(t, 21.6, 36.8), fade(t, 39.6, 54.8), fade(t, 56.4, 102.4), fade(t, 104.8, 110.8)), kh = Math.max(fade(t, 32, 36.8), fade(t, 47.5, 54.8), fade(t, 61, 119.9, 0.4));
  keyField.style.opacity = kf; keyHeat.style.opacity = kh;
  wave.setAttribute("d", Array.from({ length: 41 }, (_, i) => `${i ? "L" : "M"}${i * 2.4} ${24 - 17 * swing(s) * Math.sin((i / 40) * Math.PI * 4)}`).join(""));
  for (const l of LABELS) {
    const show = fade(t, l.from, l.to, 0.35);
    l.el.style.opacity = l.line.style.opacity = show;
    if (!show) continue;
    l.point.set(...(l.mol ? l.mol() : typeof l.to3 === "function" ? l.to3(t) : l.to3));
    const p = l.point.project(cam), px = (p.x * 0.5 + 0.5) * W, py = (0.5 - p.y * 0.5) * H, edge = l.at[1] + (py > l.at[1] ? 36 : -36);
    for (const [k, v] of [["x1", l.at[0]], ["y1", edge], ["x2", px], ["y2", py]]) l.line.setAttribute(k, v);
  }
  // names and equations follow the voice: shown while the sentence that needs them is spoken
  for (const [el, word, pre, post, peak] of EXTRAS) { const c = CAPTIONS.find((x) => x[2].includes(word)); el.style.opacity = peak * fade(s, c[0] - pre, c[1] + post, 0.5); }
  caption(s);
}
const EXTRAS = [["eqWave", "محفظه‌ی فلزی", 0, 1.6, 0.62], ["eqStand", "موج ایستاده", 1.2, 0.8, 0.62], ["termDi", "گرمایش دی‌الکتریک", 0, 1.8, 1], ["termSt", "موج ایستاده", 0, 0.6, 1], ["termCo", "رسانش", 0, 1.8, 1]].map(([id, ...r]) => [document.getElementById(id), ...r]);
function caption(s) {
  const i = CAPTIONS.findLastIndex(([a]) => s >= a - 0.08), cue = i >= 0 && s < CAPTIONS[i][1] + 0.3 ? CAPTIONS[i] : null;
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
// The Instagram cover (cover.mjs): the whole oven, door open, the slab inside half hot and half cold.
window.__cover = ([turn, height, d, x, yy, z, shift] = [8, 20, 169, 8.1, 9, 4, -175]) => {
  renderAt(filmTime(79.6));
  for (const el of document.querySelectorAll(".label, .chip, .math, .term, #caption, #overlay")) el.style.opacity = 0;
  for (const o of [waves.sheet, waves.holder, ...rings]) o.visible = false;
  oven.cut.value = 99;
  oven.roof.visible = true;
  look.lamp.intensity = 700;
  food.u.uNatural.value = 0;
  const front = new THREE.DirectionalLight(0xffdcb0, 2.3);
  front.position.set(-20, 30, 90);
  scene.add(front);
  food.group.scale.setScalar(1.22); food.group.position.y -= 0.4; food.group.rotation.y = 0.38; // the cover only: the food has to read at thumbnail size
  steam(3, new THREE.Vector3(-1, -0.8, 0), 1);
  for (let i = 0; i < food.heat.length; i++) food.heat[i] = clamp01(food.heat[i] * 1.5 - 0.26);
  food.update();
  aim(turn, height, d, x, yy, z, shift);
  renderer.render(scene, camera);
};
renderAt(0);
document.fonts.load(`700 48px "Vazir"`, "موج").then(() => window.__sceneReady());
