// The microwaves: a sheet across the oven that shows fronts leaving the waveguide and bouncing off
// the walls (mirror images of the source), then the standing pattern they add up to; and arrows
// that show the electric field over the food. Mint green is always the field, never the heat.
import * as THREE from "three";
import { HALF, MODES, PEAK, field } from "./physics.js";
import { PORT } from "./oven.js";
export const MINT = [0.36, 1.0, 0.74], BEAT = 1.5; // seconds per swing, slowed down some billion times
export const swing = (s) => Math.cos((s * 2 * Math.PI) / BEAT);

export function makeWaves(scene) {
  const u = { uTime: { value: 0 }, uAge: { value: 0 }, uPackets: { value: 0 }, uStand: { value: 0 }, uSwing: { value: 1 }, uLift: { value: 1 }, uClear: { value: 0 }, uHole: { value: new THREE.Vector4(0, 0, 8.6, 6.2) }, uTurn: { value: 0 } };
  const modes = MODES.map(([m, p, c]) => `${(c / PEAK).toFixed(4)} * sin(${((m * Math.PI) / (2 * HALF)).toFixed(5)} * (p.x + ${HALF}.)) * sin(${((p * Math.PI) / (2 * HALF)).toFixed(5)} * (p.y + ${HALF}.))`).join(" + ");
  const common = `uniform float uTime, uAge, uPackets, uStand, uSwing, uLift, uClear, uTurn; uniform vec4 uHole;
    float standing(vec2 p){ return ${modes}; }
    float packets(vec2 p){ // a front that left at uAge = 0, and one more every 5.2 s
      float s = 0.;
      for (int i = 0; i < 2; i++) for (int j = -1; j <= 1; j++) { // the source and its mirror images
        vec2 c = vec2(${HALF.toFixed(1)} - ${(4 * HALF).toFixed(1)} * float(i), ${(2 * HALF).toFixed(1)} * float(j) + (j == 0 ? 1. : -1.) * ${PORT.z.toFixed(1)});
        float r = distance(p, c);
        float flip = (i == 0 ? 1. : -1.) * (j == 0 ? 1. : -1.);
        for (int k = 0; k < 6; k++) { float a = uAge - 5.2 * float(k); if (a < 0.) break; float d = (r - 9. * a) / 5.2; s += flip * exp(-d * d) * cos((r - 9. * a) * 1.2) * 3.2 / (3.2 + sqrt(r)) * exp(-a * .10); }
      }
      return s; }
    float height(vec2 p){ return uPackets * packets(p) * 1.9 + uStand * standing(p) * uSwing; }`;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF - 0.1, 2 * HALF - 0.1, 150, 150).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${common} varying vec2 vP; varying float vH; void main(){ vec3 q = position; vP = q.xz; vH = height(vP); q.y += vH * uLift; gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
    fragmentShader: `${common} varying vec2 vP; varying float vH; void main(){
      float amp = uStand * abs(standing(vP)), crest = smoothstep(.05, .85, vH), dip = smoothstep(.05, .85, -vH);
      vec2 g = abs(fract(vP / 1.7 + .5) - .5) / fwidth(vP / 1.7); float line = 1. - smoothstep(.6, 1.7, min(g.x, g.y));
      float a = uPackets * (1.15 * crest + .35 * dip + .04) + uStand * (.05 + .62 * pow(amp, 1.5) + .10 * crest);
      a += line * (.07 * uStand + .05 * uPackets + .45 * uStand * amp);
      float c = cos(uTurn), s = sin(uTurn); vec2 l = vec2(vP.x * c - vP.y * s, vP.x * s + vP.y * c) - uHole.xy;
      float hole = 1. - smoothstep(.85, 1.35, length(l / uHole.zw)); a *= 1. - uClear * hole;
      vec3 mint = vec3(${MINT.join(",")}); gl_FragColor = vec4(mix(mint * .62, mix(mint, vec3(1.), .35), max(crest, .55 * dip)), clamp(a, 0., .92)); }`,
  }));
  sheet.renderOrder = 6;
  scene.add(sheet);

  // field arrows: same place, length = strength there, swinging with the wave
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...MINT), transparent: true }), rimM = new THREE.MeshBasicMaterial({ color: 0x05131c, transparent: true, side: THREE.BackSide });
  const shaftG = new THREE.CylinderGeometry(0.17, 0.17, 1, 14).translate(0, 0.5, 0), headG = new THREE.ConeGeometry(0.44, 1.05, 20).translate(0, 0.575, 0), rimG = new THREE.CylinderGeometry(0.28, 0.28, 1, 14).translate(0, 0.5, 0), rimH = new THREE.ConeGeometry(0.58, 1.35, 20).translate(0, 0.6, 0);
  const arrows = [], holder = new THREE.Group();
  for (let x = -7.8; x < 8; x += 1.3) for (const z of [0]) { // one row, so the standing wave reads as a curve
    const g = new THREE.Group(), parts = [new THREE.Mesh(rimG, rimM), new THREE.Mesh(rimH, rimM), new THREE.Mesh(shaftG, mat), new THREE.Mesh(headG, mat)];
    parts.forEach((p, i) => (p.renderOrder = i < 2 ? 7 : 8));
    g.add(...parts);
    g.position.set(x, 0, z);
    holder.add(g);
    arrows.push({ g, parts, f: field(x, z) });
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.12, 0.12), mat);
  base.renderOrder = 8;
  holder.add(base);
  scene.add(holder);
  return {
    sheet, u, holder,
    arrows(show, seconds, y, scale = 3.4) {
      holder.visible = show > 0.01;
      holder.position.y = y;
      mat.opacity = show; rimM.opacity = show * 0.6;
      for (const { g, parts, f } of arrows) {
        const v = Math.min(1, Math.abs(f) ** 1.0) * Math.sign(f) * swing(seconds) * scale, L = Math.abs(v), h = Math.min(1, L / 1.4);
        g.scale.set(1, v < 0 ? -1 : 1, 1);
        for (const i of [0, 2]) parts[i].scale.y = Math.max(0.001, L - 1.0 * h);
        for (const i of [1, 3]) { parts[i].position.y = Math.max(0, L - 1.0 * h); parts[i].scale.setScalar(Math.max(0.001, h)); }
        g.visible = L > 0.05;
      }
    },
  };
}
