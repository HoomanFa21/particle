// Soft steam over the hot side of the food.
import * as THREE from "three";
import { NOISE } from "./kit.js";
export function makeSteam(scene) {
  const u = { uTime: { value: 0 }, uShow: { value: 0 } }, group = new THREE.Group();
  for (const [x, z, k] of [[-6.2, 1.5, 0], [-4.2, -1.5, 3.1], [-3.0, 2.4, 6.3]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 15).translate(0, 7.5, 0), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `uniform float uTime, uShow; varying vec2 vUv; ${NOISE} void main(){ vec2 p = vUv; float w = (vn(vec2(${k.toFixed(1)}, p.y * 2.6 - uTime * .55)) - .5) * .55 * p.y; float d = abs(p.x - .5 - w) / (.10 + .22 * p.y);
        float n = vn(vec2(p.x * 5. + ${k.toFixed(1)}, p.y * 4. - uTime * 1.1)) * .6 + .4 * vn(vec2(p.x * 9., p.y * 9. - uTime * 1.9)); float a = exp(-d * d * 1.6) * smoothstep(0., .12, p.y) * (1. - smoothstep(.35, 1., p.y)) * smoothstep(.2, .75, n);
        gl_FragColor = vec4(vec3(.90,.95,1.), a * .55 * uShow); }` }));
    m.position.set(x, 7.6, z); m.renderOrder = 9; group.add(m);
  }
  scene.add(group);
  return (t, at, show) => { group.visible = show > 0.01; group.position.copy(at); u.uTime.value = t; u.uShow.value = show; };
}
