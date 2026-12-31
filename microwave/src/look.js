// Light and backdrop: a dark kitchen, soft boxes for the reflections, a warm lamp inside the oven.
import * as THREE from "three";
import { HALF } from "./physics.js";
export function makeLook(scene, renderer) {
  const c = document.createElement("canvas"); c.width = 8; c.height = 512;
  const g = c.getContext("2d"), grad = g.createLinearGradient(0, 0, 0, 512);
  [[0, "#06101f"], [0.3, "#0a2338"], [0.52, "#0f3850"], [0.7, "#0a1f36"], [1, "#060d1b"]].forEach(([k, v]) => grad.addColorStop(k, v));
  g.fillStyle = grad; g.fillRect(0, 0, 8, 512);
  const sky = new THREE.CanvasTexture(c); sky.colorSpace = THREE.SRGBColorSpace;
  scene.background = sky;
  scene.fog = new THREE.Fog(0x0b2438, 130, 330);

  const room = new THREE.Scene(), panel = (w, h, color, power, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.background = new THREE.Color(0.012, 0.032, 0.06);
  panel(9, 3, 0xffe6c4, 6, -6, 8, 4); panel(3, 9, 0x5fc3ff, 3.2, 10, 2, 2); panel(12, 1.4, 0x2f86b8, 1.4, 0, 3, -10); panel(5, 5, 0xffffff, 2.6, 3, 9, 7);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, 0.03).texture;
  scene.environmentIntensity = 0.75;

  const sun = new THREE.DirectionalLight(0xffe0b0, 2.9);
  sun.position.set(-34, 78, 58);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.08;
  sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 10, far: 200 });
  const rim = new THREE.DirectionalLight(0x4fb4ff, 1.7);
  rim.position.set(50, 34, -46);
  const lamp = new THREE.PointLight(0xffb468, 380, 62, 1.55); // the lamp of the oven, up in the right corner
  lamp.position.set(HALF - 5, 18.5, -6);
  scene.add(sun, sun.target, rim, lamp, new THREE.HemisphereLight(0x8fc0e8, 0x1a1420, 0.55));
  const counter = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0b2036, roughness: 0.42, metalness: 0.25 }));
  counter.position.y = -2.3;
  counter.receiveShadow = true;
  scene.add(counter);
  return { sun, lamp };
}
