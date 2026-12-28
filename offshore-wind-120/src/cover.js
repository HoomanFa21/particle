// The cover: the sea cut open, with the power running from the turbine to one lit house.
// Not to scale. 1 unit is 44 px on the cut plane; the waterline sits at y = 1400 px.
import * as THREE from "three";
import { C, std, flat, box, studio, makeSky, makeWater, powerLine } from "./look.js";
import { makeTurbine } from "./turbine.js";

const W = 1080, H = 1920, PX = 44, WATERLINE = 1400, CENTER_X = 3.3;
const CUT = 4, BED = -4.5, EYE = 4, FAR = 170;

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("view"), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(2);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.environment = studio(renderer);
scene.environmentIntensity = 0.55;
scene.add(makeSky());

// long lens at eye height over the water, shifted up so verticals stay vertical
const camera = new THREE.PerspectiveCamera(2 * THREE.MathUtils.radToDeg(Math.atan(H / PX / 2 / FAR)), W / H, 1, 1400);
camera.position.set(CENTER_X, EYE, CUT + FAR);
camera.setViewOffset(W, H, 0, -(WATERLINE - EYE * PX - H / 2), W, H);

const key = new THREE.DirectionalLight(0xfff1e0, 3.6);
key.position.set(-16, 22, 60);
key.target.position.set(4, 4, 0);
key.castShadow = true;
key.shadow.mapSize.set(4096, 4096);
Object.assign(key.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 5, far: 130 });
key.shadow.normalBias = 0.05;
const rim = new THREE.DirectionalLight(0x7fc4d6, 1.8);
rim.position.set(26, 14, -20);
scene.add(key, key.target, rim, new THREE.HemisphereLight(0x9cc6d6, 0x0a1c28, 0.5));

// night falling: darker towards the top, still petrol at the horizon
const dusk = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: "varying vec2 u; void main(){ gl_FragColor = vec4(.018, .055, .105, .93 * smoothstep(.02, .55, u.y)); }",
}));
dusk.position.set(CENTER_X, 24, -16);
scene.add(dusk);

// stars, kept away from the title so they do not read as dots on its letters
const rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
for (let i = 0; i < 150; i++) {
  const s = new THREE.Mesh(new THREE.CircleGeometry(0.035 + 0.05 * rnd(i) ** 3, 10), flat(0xcfe6ee, { transparent: true, opacity: 0.25 + 0.5 * rnd(i + 200) }));
  const y = 9 + 25 * rnd(i + 600);
  if (y > 15.5 && y < 27.5) continue;
  s.position.set(CENTER_X + (rnd(i + 400) - 0.5) * 27, y, -14);
  scene.add(s);
}

const turbine = makeTurbine();
turbine.root.scale.setScalar(0.8);
turbine.root.position.y = BED + 3.2;
turbine.rotor.rotation.z = Math.PI + 0.12; // two blades up, one down
turbine.root.rotation.y = 0.2;
scene.add(turbine.root);

// sea: surface behind the cut, a clear body of water in front of the jacket
const water = makeWater();
water.uniforms.uShore.value = CUT + 1.4; // past the foam band the shader draws at a shore
water.uniforms.uTime.value = 3;
water.mesh.position.z = -650 + CUT;
scene.add(water.mesh);
const body = new THREE.Mesh(new THREE.PlaneGeometry(60, -BED), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `varying vec2 u; void main(){
    float ray = .5 + .5 * sin(u.x * 60. + u.y * 2.5) * sin(u.x * 23. - 1.);
    vec3 c = mix(vec3(.014,.075,.115), vec3(.045,.24,.30), pow(u.y, 1.3)) * (1. + .14 * ray * u.y);
    gl_FragColor = vec4(c, mix(.8, .5, u.y));
    #include <colorspace_fragment> }`,
}));
body.position.set(CENTER_X, BED / 2, CUT);
body.renderOrder = 6;
const edge = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.07), flat(0xa9dbe4, { transparent: true, opacity: 0.8 }));
edge.position.set(CENTER_X, 0, CUT + 0.01);
edge.renderOrder = 7;
scene.add(body, edge);

// seabed and shore, cut on the same plane
const earth = std(0x122c3c, { roughness: 0.95, metalness: 0 });
const G = 1.5; // ground level at the house
const s = new THREE.Shape();
s.moveTo(-30, -30).lineTo(-30, BED);
s.lineTo(4.6, BED).bezierCurveTo(6.4, BED, 6.3, -1.6, 7.3, -0.3).bezierCurveTo(7.8, 0.6, 8.0, G, 9.2, G).lineTo(40, G).lineTo(40, -30).closePath();
const ground = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 14, bevelEnabled: false, curveSegments: 40 }), earth);
ground.position.z = CUT - 14 + 0.05;
ground.receiveShadow = true;
scene.add(ground);

// the house
const hx = 12.0, hz = CUT - 2.6, w = 4.2, h = 2.5, d = 3.4;
const house = new THREE.Group();
house.add(box(w, h, d, std(0x9fb0b9, { roughness: 0.8, metalness: 0 }), 0, h / 2, 0));
const gable = new THREE.Shape().moveTo(-w / 2 - 0.4, 0).lineTo(0, 1.9).lineTo(w / 2 + 0.4, 0).closePath();
const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: d + 0.5, bevelEnabled: false }), std(0x31505f, { roughness: 0.8, metalness: 0 }));
roof.position.set(0, h, -d / 2 - 0.25);
house.add(roof, box(0.5, 1.3, 0.5, std(0x5d7480, { roughness: 0.8 }), 1.3, h + 1.35, -0.4));
const lit = flat(0xffa636), frame = std(0x2a4351, { roughness: 0.7 });
const front = d / 2 + 0.03;
for (const [x, y, ww, wh] of [[-1.2, 1.35, 1.0, 1.05], [1.2, 1.35, 1.0, 1.05]]) {
  house.add(box(ww + 0.18, wh + 0.18, 0.05, frame, x, y, front), box(ww, wh, 0.06, lit, x, y, front + 0.02),
    box(0.07, wh, 0.07, frame, x, y, front + 0.04), box(ww, 0.07, 0.07, frame, x, y, front + 0.04));
}
house.add(box(0.8, 1.5, 0.08, frame, 0, 0.75, front));
const attic = new THREE.Mesh(new THREE.CircleGeometry(0.36, 32), lit);
attic.position.set(0, h + 0.75, front + 0.24);
house.add(attic);
house.position.set(hx, G, hz);
house.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
const lamp = new THREE.PointLight(0xffa040, 15, 12);
lamp.position.set(hx, G + 1.6, hz + 3.4);
scene.add(house, lamp);

// the electricity: down the tower, along the seabed, up the shore and into the house
const line = powerLine([[0.05, 9.7, 0.62], [0.05, 6, 0.75], [0.05, 1, 1.3], [0.05, -2.6, 2.4], [0.5, BED + 0.5, CUT + 0.2], [2.2, BED + 0.22, CUT + 0.2],
  [4.6, BED + 0.2, CUT + 0.2], [6.6, BED - 0.1, CUT + 0.2], [9, BED + 0.6, CUT + 0.2], [11.2, -2.6, CUT + 0.2], [hx, -0.6, CUT + 0.2], [hx, G + 0.02, CUT + 0.2]], 0.13, { spacing: 4.2, halo: 3.4 });
line.set(1, 0.4);
line.group.children.forEach((m, i) => (m.renderOrder = 8 + i));
scene.add(line.group);

// soft light around the windows
const glowMat = (power) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  vertexShader: "varying vec2 u; void main(){ u = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `varying vec2 u; void main(){ float k = max(0., 1. - length(u) * 2.); gl_FragColor = vec4(vec3(1., .62, .22) * k * k * ${power.toFixed(2)}, 1.); }`,
});
for (const [x, y, size, power] of [[hx - 1.2, G + 1.35, 4.5, 0.3], [hx + 1.2, G + 1.35, 4.5, 0.3], [hx, G + 1.8, 13, 0.24]]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), glowMat(power));
  m.position.set(x, y, CUT + 0.4);
  m.renderOrder = 12;
  scene.add(m);
}

renderer.render(scene, camera);
document.fonts.load('900 168px "Vazir"', "باد").then(() => (window.__ready = true));
