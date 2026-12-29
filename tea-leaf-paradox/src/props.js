// What stands around the glass, the spoon that stirs it, the steam and the drifting specks in the tea.
import * as THREE from "three";
import { shader, v2, OUT, FLOOR, INNER } from "./glass.js";

const f3 = (c) => `vec3(${c.map((x) => x.toFixed(4)).join(",")})`;
const solid = (color, { gloss = 0.05, power = 4, tint = [1, 1, 1] } = {}) => shader({}, `void main(){ vec3 N = normalize(n); vec3 v = normalize(cameraPosition - w); if (dot(N, v) < 0.) N = -N;
  float lit = .22 + .85 * max(0., dot(N, normalize(vec3(-.5, .75, .45)))) + .12 * max(0., N.y);
  float f = ${gloss.toFixed(3)} + ${(1 - gloss).toFixed(3)} * pow(1. - max(0., dot(N, v)), ${power.toFixed(1)});
  gl_FragColor = vec4(${f3(color)} * lit + studio(reflect(-v, N)) * f * ${f3(tint)}, 1.); ${OUT} }`, { transparent: false, depthWrite: true });
const shadow = (x, z, rx, rz, strength = 0.7) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({}, `void main(){ float d = length(l.xy); gl_FragColor = vec4(0., .002, .008, ${strength.toFixed(2)} * smoothstep(1., .35, d)); }`));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, -0.155, z);
  m.scale.set(rx, rz, 1);
  m.renderOrder = -1;
  return m;
};

export function makeProps(scene) {
  const glaze = solid([0.03, 0.10, 0.21], { gloss: 0.07 });
  const gold = solid([0.40, 0.20, 0.05], { gloss: 0.35, tint: [1, 0.72, 0.38] });
  const pot = new THREE.Group();
  const body = [[0, 0], [0.8, 0], [1.05, 0.1], [1.4, 0.5], [1.5, 0.95], [1.38, 1.4], [1.05, 1.75], [0.72, 1.9]];
  const smooth = new THREE.SplineCurve(v2(body)).getPoints(48);
  pot.add(new THREE.Mesh(new THREE.LatheGeometry(smooth, 96), glaze));
  const lid = new THREE.SplineCurve(v2([[0.76, 1.9], [0.7, 2.0], [0.4, 2.13], [0.12, 2.18], [0, 2.18]])).getPoints(24);
  pot.add(new THREE.Mesh(new THREE.LatheGeometry(lid, 72), glaze));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.035, 12, 96), gold);
  band.rotation.x = Math.PI / 2;
  band.position.y = 1.91;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 24), gold);
  knob.position.y = 2.3;
  const tube = (points, radius, end) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(curve, 48, 1, 20);
    const p = g.attributes.position, at = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const u = Math.floor(i / 21) / 48;
      curve.getPointAt(u, c);
      at.fromBufferAttribute(p, i).sub(c).multiplyScalar(radius + (end - radius) * u).add(c);
      p.setXYZ(i, at.x, at.y, at.z);
    }
    return g;
  };
  pot.add(band, knob,
    new THREE.Mesh(tube([[1.25, 0.6, 0], [1.75, 0.85, 0], [2.0, 1.4, 0], [2.35, 1.8, 0]], 0.3, 0.12), glaze),
    new THREE.Mesh(tube([[-1.25, 1.55, 0], [-1.95, 1.65, 0], [-2.2, 1.1, 0], [-1.85, 0.55, 0], [-1.35, 0.5, 0]], 0.1, 0.1), glaze));
  pot.position.set(-4.0, -0.155, 0.1);
  pot.rotation.y = 0.12;
  pot.scale.setScalar(0.98);
  scene.add(pot, shadow(-3.8, 0.25, 2.1, 1.9));

  const sugar = solid([0.62, 0.60, 0.56], { gloss: 0.02 });
  [[2.35, 0.5, 0.4, 0], [2.75, 1.0, 1.1, 0], [2.5, 0.72, 0.75, 0.42]].forEach(([x, z, turn, y]) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), sugar);
    c.position.set(x, 0.055 + y, z);
    c.rotation.y = turn;
    scene.add(c);
  });
  scene.add(shadow(2.62, 0.82, 0.75, 0.75, 0.75));

  // the spoon: origin at the bottom of the bowl
  const metal = solid([0.16, 0.18, 0.21], { gloss: 0.55, power: 3 });
  const spoon = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), metal);
  bowl.scale.set(0.19, 0.28, 0.055);
  bowl.position.y = 0.27;
  spoon.add(bowl, new THREE.Mesh(tube([[0, 0.5, 0], [0, 0.8, 0.03], [0, 1.8, 0.02], [0, 3.1, 0]], 0.035, 0.06), metal));
  scene.add(spoon);

  // steam: two soft sheets of rising noise
  const u = { uTime: { value: 0 }, uFade: { value: 1 } };
  const steam = [0, 1].map((i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 4.2), shader(u, `uniform float uTime, uFade;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 q = l.xy; float h = q.y / 4.2 + .5;
        q.x += (noise(vec2(q.y * 1.1 - uTime * .55, ${i}.7)) - .5) * 1.1 * h;
        float s = noise(vec2(q.x * 3.4 + ${i * 7}., q.y * .8 - uTime * .7)) * .6 + noise(vec2(q.x * 7., q.y * 1.7 - uTime * 1.1)) * .4;
        float a = smoothstep(.48, .85, s) * smoothstep(0., .18, h) * smoothstep(1., .35, h) * smoothstep(1., .1, abs(q.x) / (.45 + .5 * h));
        gl_FragColor = vec4(.75, .82, .92, a * .20 * uFade); }`));
    m.position.set(i ? 0.18 : -0.12, 4.0, i ? 0.3 : -0.2);
    m.renderOrder = 20 + i;
    scene.add(m);
    return m;
  });
  return { spoon, steam, steamUniforms: u };
}

// Specks carried by the tea. Swirl is slower near the floor, which drives the slow loop:
// in along the floor, up the middle, out near the top and down the wall. Integrated once.
export const COUNT = 420;
const LOW = FLOOR + 0.05, HIGH = 1.62;
export const swirlAt = (y, slow) => 1 - (1 - slow) * Math.exp(-(((y - FLOOR) / 0.2) ** 2));
export function makeSpecks(scene, length, spin, slow) {
  const FPS = 30, frames = Math.ceil(length * FPS) + 2;
  const data = new Float32Array(frames * COUNT * 3);
  let seed = 91;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const s = Array.from({ length: COUNT }, () => ({ r: INNER * 0.97 * Math.sqrt(rnd()), y: LOW + (HIGH - LOW) * rnd(), a: rnd() * 6.2832 }));
  const R = INNER * 0.985, H = HIGH + 0.08 - (FLOOR + 0.02);
  for (let f = 0; f < frames; f++) {
    const w = spin(f / FPS);
    s.forEach((p, i) => {
      data.set([p.r * Math.cos(p.a), p.y, -p.r * Math.sin(p.a)], (f * COUNT + i) * 3);
      for (let k = 0; k < 2; k++) {
        const dt = 0.5 / FPS, x = p.r / R, h = Math.min(1, Math.max(0, (p.y - FLOOR - 0.02) / H));
        // stream function x^2 (1 - x^2) g(h), with g steep at the floor so the inflow stays thin
        const g = Math.sin(Math.PI * h ** 0.45), dg = Math.PI * 0.45 * Math.max(h, 0.02) ** -0.55 * Math.cos(Math.PI * h ** 0.45);
        const K = 0.085 * w;
        p.r = Math.min(R * 0.99, Math.max(0.004, p.r - K * R * x * (1 - x * x) * dg * dt));
        p.y = Math.min(HIGH + 0.05, Math.max(FLOOR + 0.03, p.y + K * H * (2 - 4 * x * x) * g * dt));
        p.a += w * swirlAt(p.y, slow) * dt;
      }
    });
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3);
  geometry.setAttribute("position", position);
  const u = { uFade: { value: 0 }, uScale: { value: 1 } };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: "uniform float uScale; varying float k; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); k = mix(.35, 1., smoothstep(-.3, .1, position.z)); gl_Position = projectionMatrix * q; gl_PointSize = uScale / -q.z; }",
    fragmentShader: "uniform float uFade; varying float k; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(1., .90, .68, smoothstep(1., .25, d) * uFade * k); }",
  }));
  points.frustumCulled = false;
  points.renderOrder = 8;
  scene.add(points);
  return (t, fade) => {
    points.visible = fade > 0.003;
    if (!points.visible) return;
    u.uFade.value = fade;
    u.uScale.value = 150;
    const f = Math.min(frames - 2, Math.floor(t * FPS)), m = t * FPS - f, a = f * COUNT * 3, b = a + COUNT * 3;
    for (let i = 0; i < COUNT * 3; i++) position.array[i] = data[a + i] + (data[b + i] - data[a + i]) * m;
    position.needsUpdate = true;
  };
}
