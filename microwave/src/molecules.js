// Inside the food: water molecules and the electric field that keeps turning round.
// Each molecule is pulled towards the field, held back and jostled by its neighbours.
import * as THREE from "three";
import { clamp01, mix, smooth } from "./physics.js";
import { lit, seeded } from "./kit.js";
import { MINT } from "./waves.js";
export const FROM = 37.6, TO = 56.2, HZ = 60, SWING = 3.4;
export const pull = (t) => Math.cos(((t - 39.6) * 2 * Math.PI) / SWING) * smooth(38.8, 40.2, t);
export const warmth = (t) => smooth(46.5, 54.5, t);

export function makeMolecules() {
  const scene = new THREE.Scene(), rnd = seeded(91), cold = new THREE.Color(0.006, 0.017, 0.042), hot = new THREE.Color(0.115, 0.030, 0.008);
  scene.background = cold.clone();
  scene.fog = new THREE.Fog(scene.background, 33, 56);
  scene.add(new THREE.HemisphereLight(0xcfe4f5, 0x40506a, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.6); key.position.set(-6, 10, 14); scene.add(key);
  const ember = new THREE.PointLight(0xff7a2a, 0, 60, 1.2); ember.position.set(0, -4, 6); scene.add(ember);
  const oxygen = lit(0xe2543f, { roughness: 0.32 }), hydrogen = lit(0xeef3f6, { roughness: 0.35 }), ball = new THREE.SphereGeometry(1, 40, 28), list = [];
  const places = [[-2.9, 6.2, 0], [2.6, 6.9, -1.2], [0.1, 3.3, 0.8], [-3.6, 1.7, -0.9], [3.5, 2.6, 0.2], [-1.6, -0.9, 0.6], [2.5, -1.3, -0.6], [-3.7, -3.9, 0], [0.7, -4.4, 0.8], [3.8, -5.0, -0.8], [0.2, 9.4, -0.6]];
  for (let i = 0; i < 26; i++) places.push([(rnd() * 2 - 1) * 10, rnd() * 22 - 9, -7 - rnd() * 12]);
  const N = Math.ceil((TO - FROM) * HZ) + 1;
  places.forEach((p, i) => {
    const g = new THREE.Group(), o = new THREE.Mesh(ball, oxygen);
    o.scale.setScalar(0.92);
    g.add(o);
    for (const s of [-1, 1]) { const h = new THREE.Mesh(ball, hydrogen), a = s * 0.912; h.position.set(Math.sin(a) * 0.98, Math.cos(a) * 0.98, 0); h.scale.setScalar(0.56); g.add(h); }
    scene.add(g);
    // angle from the field direction; worked out once, so every frame is the same each time
    const track = new Float32Array(N), lag = 0.75 + rnd() * 0.6; let a = (rnd() * 2 - 1) * 3, v = 0, push = 0;
    for (let k = 0; k < N; k++) {
      track[k] = a;
      const t = FROM + k / HZ, dt = 1 / HZ;
      if (k % 9 === 0) push = (rnd() * 2 - 1) * mix(8, 60, warmth(t));
      v += dt * (-58 * lag * pull(t) * Math.sin(a) - 7.5 * v + push + (Math.abs(a % Math.PI) < 0.05 ? 1.2 : 0));
      a += dt * v;
    }
    list.push({ g, p, track, yaw: (rnd() * 2 - 1) * 0.55, seed: rnd() * 40 });
  });
  // field arrows behind the molecules
  const mint = new THREE.MeshBasicMaterial({ color: new THREE.Color(...MINT), transparent: true, opacity: 0.8 }), field = new THREE.Group(), arrows = [];
  for (const x of [-4.4, 0.55, 5.0]) for (const y of [8.2, 1.2, -5.8]) {
    const g = new THREE.Group(), s = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1, 16).translate(0, 0.5, 0), mint), h = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.1, 24).translate(0, 0.55, 0), mint);
    g.add(s, h); g.position.set(x, y, -3.2); field.add(g); arrows.push([g, s, h]);
  }
  scene.add(field);
  const camera = new THREE.PerspectiveCamera(34, 1080 / 1920, 0.1, 120);
  return {
    scene, camera, place: (i) => list[i].g.position, arrowAt: () => arrows[3][0].position,
    set(t) {
      const k = Math.min(N - 1.001, Math.max(0, (t - FROM) * HZ)), i = Math.floor(k), w = warmth(t);
      for (const m of list) {
        m.g.rotation.set(0, m.yaw, mix(m.track[i], m.track[i + 1], k - i), "YXZ");
        const j = 0.10 + 0.34 * w, c = t * 0.9 + m.seed, f = t * 7 + m.seed * 3;
        m.g.position.set(m.p[0] + 0.28 * Math.sin(c) + j * 0.35 * Math.sin(f * 1.3), m.p[1] + 0.28 * Math.cos(c * 1.2) + j * 0.35 * Math.sin(f), m.p[2]);
      }
      const e = pull(t), L = Math.abs(e) * 5.2, h = clamp01(L / 1.6);
      for (const [g, s, c] of arrows) { g.visible = L > 0.05; g.scale.y = e < 0 ? -1 : 1; s.scale.y = Math.max(0.001, L - 1.1 * h); s.position.y = -L / 2; c.position.y = L / 2 - 1.1 * h; c.scale.setScalar(Math.max(0.001, h)); }
      scene.background.lerpColors(cold, hot, w);
      scene.fog.color.copy(scene.background);
      ember.intensity = 90 * w;
      camera.position.set(mix(-1.4, 1.2, smooth(FROM, TO, t)), 1.6, mix(52, 33, smooth(FROM - 0.4, FROM + 3, t)) - 1.6 * smooth(41, TO, t));
      camera.lookAt(0, 1.6, 0);
      camera.setViewOffset(1080, 1920, 0, 60, 1080, 1920);
      camera.updateMatrixWorld();
    },
  };
}
