// Half-section of a moving-coil loudspeaker. Axis = +x (front is to the right),
// the cut plane is z = 0 and the half with z < 0 is kept.
// Every frame is a pure function of composition time.
import * as THREE from "three";
import { RoomEnvironment } from "../node_modules/three/examples/jsm/environments/RoomEnvironment.js";

const PERIOD = 4; // seconds per full cycle: two cycles in 8 s, so the clip loops
const AMPLITUDE = 0.36; // exaggerated for readability

const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById("view"),
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
renderer.setSize(1080, 1920, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const key = new THREE.DirectionalLight(0xfff0e0, 1.7);
key.position.set(4, 8, 10);
const rim = new THREE.DirectionalLight(0x8fb4ff, 1.2);
rim.position.set(-8, 2, 3);
scene.add(key, rim);

// Fixed camera: a little to the front and above, long lens.
const camera = new THREE.PerspectiveCamera(20, 1080 / 1920, 1, 200);
const target = new THREE.Vector3(-0.75, 0, -0.6);
const azimuth = THREE.MathUtils.degToRad(20);
const elevation = THREE.MathUtils.degToRad(7);
camera.position
  .set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
  .multiplyScalar(48)
  .add(target);
camera.lookAt(target);
camera.setViewOffset(1080, 1920, 0, -40, 1080, 1920);
camera.updateMatrixWorld();

// surface: the revolved skin. face: the flat colour of the cut.
function material(surface, face, { metalness = 0.1, roughness = 0.55 } = {}) {
  return {
    surface: new THREE.MeshStandardMaterial({ color: surface, metalness, roughness, side: THREE.DoubleSide }),
    face: new THREE.MeshBasicMaterial({ color: face, side: THREE.DoubleSide, toneMapped: false }),
    edge: new THREE.LineBasicMaterial({ color: 0x0a0d12 }),
  };
}

const steel = material(0x667386, 0x9aa8bb, { metalness: 0.75, roughness: 0.45 });
const ferrite = material(0x343a45, 0x565f6e, { metalness: 0.3, roughness: 0.65 });
const basket = material(0x4b586b, 0x74859c, { metalness: 0.6, roughness: 0.5 });
const rubber = material(0x222831, 0x6c7789, { roughness: 0.75 });
const spiderCloth = material(0x9a7b3c, 0xd9ae55, { roughness: 0.85 });
const paper = material(0xb9673a, 0xff9a4a, { roughness: 0.8 });
const former = material(0xc9a06a, 0xffe0ad, { roughness: 0.6 });
const capSkin = material(0x9c5331, 0xff9a4a, { roughness: 0.6 });
const copper = material(0xe0843d, 0xffb05c, { metalness: 0.85, roughness: 0.35 });

// Revolves a closed (x, r) outline through the rear half and closes both cut
// ends with flat faces. `phi` narrows the sweep (used for the basket arms).
function solid(outline, mat, phi = [Math.PI / 2, Math.PI], caps = true) {
  const group = new THREE.Group();
  const n = outline.length;
  const segments = Math.max(4, Math.round((phi[1] / Math.PI) * 96));
  for (let i = 0; i < n; i++) {
    const [x0, r0] = outline[i];
    const [x1, r1] = outline[(i + 1) % n];
    const geo = new THREE.LatheGeometry(
      [new THREE.Vector2(r0, x0), new THREE.Vector2(r1, x1)],
      segments,
      phi[0],
      phi[1],
    );
    geo.rotateZ(-Math.PI / 2); // lathe axis y -> x
    group.add(new THREE.Mesh(geo, mat.surface));
  }
  if (caps) {
    // After the rotation a lathe angle phi sits at y = -r sin(phi), z = r cos(phi).
    for (const sign of [1, -1]) {
      const pts = outline.map(([x, r]) => new THREE.Vector2(x, sign * r));
      const face = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), mat.face);
      face.position.z = 0.002;
      const edges = [];
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length];
        if (Math.abs(p.y) < 0.01 && Math.abs(q.y) < 0.01) return;
        edges.push(new THREE.Vector3(p.x, p.y, 0.006), new THREE.Vector3(q.x, q.y, 0.006));
      });
      const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(edges), mat.edge);
      group.add(face, line);
    }
  }
  return group;
}

const rect = (x0, x1, r0, r1) => [[x0, r0], [x1, r0], [x1, r1], [x0, r1]];

// Gives a centre line a thickness, producing a closed outline.
function thicken(line, t) {
  const side = (s) =>
    line.map(([x, r], i) => {
      const [ax, ar] = line[Math.max(0, i - 1)];
      const [bx, br] = line[Math.min(line.length - 1, i + 1)];
      const len = Math.hypot(bx - ax, br - ar);
      return [x + (s * t * -(br - ar)) / len / 2, r + (s * t * (bx - ax)) / len / 2];
    });
  return [...side(1), ...side(-1).reverse()];
}

// ---- fixed parts -------------------------------------------------------
const fixed = new THREE.Group();
// back plate with the centre pole, one piece
fixed.add(
  solid(
    [[-3.75, 0.001], [-1.6, 0.001], [-1.6, 1.0], [-3.1, 1.0], [-3.1, 3.0], [-3.75, 3.0]],
    steel,
  ),
);
fixed.add(solid(rect(-3.1, -2.1, 1.68, 3.0), ferrite)); // ring magnet
fixed.add(solid(rect(-2.1, -1.6, 1.5, 3.0), steel)); // top plate

// basket: rear ring, spider seat and front flange, joined by open arms
fixed.add(solid(rect(-1.6, -1.35, 2.45, 3.15), basket));
fixed.add(solid([[-1.0, 3.0], [-0.72, 3.0], [-0.72, 3.45], [-1.0, 3.45]], basket));
fixed.add(solid(rect(1.22, 1.5, 4.5, 5.05), basket));
const armLine = [[-1.45, 3.05], [-0.92, 3.4], [1.3, 4.78]];
const arm = thicken(armLine, 0.24);
// two arms lie in the cut plane, two more are seen behind it
for (const sign of [1, -1]) {
  const shape = new THREE.Shape(arm.map(([x, r]) => new THREE.Vector2(x, sign * r)));
  const face = new THREE.Mesh(new THREE.ShapeGeometry(shape), basket.face);
  face.position.z = 0.004;
  fixed.add(face);
}
for (const centre of [Math.PI * 0.82, Math.PI * 1.18]) {
  fixed.add(solid(arm, basket, [centre - 0.08, 0.16], false));
}
scene.add(fixed);

// ---- moving assembly: former, coil, cone, dust cap (one rigid body) ----
const moving = new THREE.Group();
moving.add(solid(rect(-2.6, -0.45, 1.12, 1.2), former));

const WIRE = 0.085;
const coilRadius = 1.2 + WIRE;
for (let i = 0; i < 7; i++) {
  const x = -2.38 + i * WIRE * 2.05;
  const turn = new THREE.Mesh(new THREE.TorusGeometry(coilRadius, WIRE, 14, 96, Math.PI), copper.surface);
  // turn the half ring into the y-z plane, on the kept (z < 0) side
  turn.rotation.set(0, Math.PI / 2, -Math.PI / 2);
  turn.position.x = x;
  moving.add(turn);
  for (const sign of [1, -1]) {
    const dot = new THREE.Mesh(new THREE.CircleGeometry(WIRE, 24), copper.face);
    dot.position.set(x, sign * coilRadius, 0.012);
    const ring = new THREE.Mesh(new THREE.RingGeometry(WIRE * 0.82, WIRE * 1.04, 24), new THREE.MeshBasicMaterial({ color: 0x3a1c08 }));
    ring.position.set(x, sign * coilRadius, 0.014);
    moving.add(dot, ring);
  }
}

const coneLine = [];
for (let i = 0; i <= 24; i++) {
  const u = i / 24;
  coneLine.push([-0.55 + 1.9 * Math.pow(u, 1.25), 1.2 + 2.8 * u]);
}
moving.add(solid(thicken(coneLine, 0.14), paper));

const capLine = [];
for (let i = 0; i <= 24; i++) {
  const a = (i / 24) * (Math.PI / 2);
  capLine.push([-0.5 + 0.8 * Math.sin(a), Math.max(0.001, 1.2 * Math.cos(a))]);
}
moving.add(solid(thicken(capLine, 0.09), capSkin));
scene.add(moving);

// ---- flexible parts: outer edge clamped, inner edge follows the coil ----
function surroundLine(d) {
  const line = [];
  for (let i = 0; i <= 28; i++) {
    const u = i / 28;
    const follow = 1 - u;
    line.push([1.35 + d * follow + 0.42 * Math.sin(Math.PI * u), 3.98 + 0.62 * u]);
  }
  return line;
}
function spiderLine(d) {
  const line = [];
  for (let i = 0; i <= 64; i++) {
    const u = i / 64;
    const wave = 0.11 * Math.sin(u * Math.PI * 8);
    line.push([-0.82 + d * (1 - u) + wave, 1.21 + 1.84 * u]);
  }
  return line;
}
const flexible = new THREE.Group();
scene.add(flexible);
function rebuildFlexible(d) {
  flexible.traverse((o) => o.geometry?.dispose());
  flexible.clear();
  flexible.add(solid(thicken(surroundLine(d), 0.11), rubber));
  flexible.add(solid(thicken(spiderLine(d), 0.075), spiderCloth));
}

// ---- labels ------------------------------------------------------------
// text: fixed screen position. point(d): the 3D spot the leader touches.
const labels = [
  { id: "l-surround", at: [905, 425], point: (d) => [1.77 + d * 0.5, 4.3, 0] },
  { id: "l-cone", at: [945, 660], point: (d) => [coneLine[16][0] + d, coneLine[16][1], 0] },
  { id: "l-cap", at: [885, 1330], point: (d) => [0.21 + d, -0.55, 0] },
  { id: "l-coil", at: [170, 590], point: (d) => [-2.0 + d, coilRadius, 0] },
  { id: "l-magnet", at: [185, 1350], point: () => [-2.6, -2.35, 0] },
  { id: "l-frame", at: [430, 1480], point: () => [armLine[1][0] + 0.9, -3.95, 0] },
];
const svg = document.getElementById("leaders");
const NS = "http://www.w3.org/2000/svg";
for (const l of labels) {
  const el = document.getElementById(l.id);
  el.style.left = `${l.at[0]}px`;
  el.style.top = `${l.at[1]}px`;
  const color = el.classList.contains("moving") ? "#ff9a4a" : "#7f93ad";
  l.line = document.createElementNS(NS, "line");
  l.line.setAttribute("stroke", color);
  l.line.setAttribute("stroke-width", "3");
  l.dot = document.createElementNS(NS, "circle");
  l.dot.setAttribute("r", "9");
  l.dot.setAttribute("fill", "#fff");
  l.dot.setAttribute("stroke", color);
  l.dot.setAttribute("stroke-width", "5");
  svg.append(l.line, l.dot);
}

const projected = new THREE.Vector3();
const knob = document.getElementById("knob");

function renderAt(t) {
  const phase = Math.sin((2 * Math.PI * t) / PERIOD);
  const d = AMPLITUDE * phase;
  moving.position.x = d;
  rebuildFlexible(d);
  for (const l of labels) {
    projected.set(...l.point(d)).project(camera);
    const x = ((projected.x + 1) / 2) * 1080;
    const y = ((1 - projected.y) / 2) * 1920;
    l.line.setAttribute("x1", l.at[0]);
    l.line.setAttribute("y1", l.at[1]);
    l.line.setAttribute("x2", x);
    l.line.setAttribute("y2", y);
    l.dot.setAttribute("cx", x);
    l.dot.setAttribute("cy", y);
  }
  knob.style.transform = `translateX(${phase * 240}px)`;
  renderer.render(scene, camera);
}

window.addEventListener("hf-seek", (e) => renderAt(e.detail.time));
renderAt(0);

window.__sceneReady();
