// The welded joint of the main shot: a brace meets the leg. Everything is computed in brace
// coordinates, so the weld, the stress colour and the crack all sit on the same edge.
// Local frame: y runs up the leg, the brace leaves in the xy plane, z looks at the camera.
import * as THREE from "three";
import { wet, steel, U } from "./kit.js";

export const R = 0.9, r = 0.5, BEAD = 0.105; // leg and brace radius, weld size (drawn large)
export const AT = 0.95; // where along the weld the crack starts: 0 is under the brace, pi/2 the side facing us

export function makeJoint(theta, length, legBelow, legAbove) {
  const sn = Math.sin(theta), cs = Math.cos(theta), D = new THREE.Vector3(sn, cs, 0);
  const E1 = new THREE.Vector3(0, 0, 1), E2 = new THREE.Vector3(cs, -sn, 0);
  const reach = (phi, rho) => (Math.sqrt(R * R - (rho * Math.sin(phi)) ** 2) - rho * Math.cos(phi) * cs) / sn;
  const ring = (phi, rho, s) => new THREE.Vector3().addScaledVector(D, s).addScaledVector(E2, rho * Math.cos(phi)).addScaledVector(E1, rho * Math.sin(phi));
  const onLeg = (phi, d = 0) => ring(phi, r + BEAD + d, reach(phi, r + BEAD + d));
  const onBrace = (phi, d = 0) => ring(phi, r, reach(phi, r) + BEAD + d);
  const legNormal = (p) => new THREE.Vector3(p.x, 0, p.z).normalize();

  const uniforms = { uStress: { value: 0 }, uCrack: { value: 0 }, uOpen: { value: 0 }, uShow: { value: 1 } };
  const head = `uniform float uStress, uCrack, uOpen, uShow;
    const vec3 D = vec3(${sn.toFixed(6)}, ${cs.toFixed(6)}, 0.), E2 = vec3(${cs.toFixed(6)}, ${(-sn).toFixed(6)}, 0.);
    const float RL = ${R.toFixed(4)}, RB = ${r.toFixed(4)}, BEAD = ${BEAD.toFixed(4)}, AT = ${AT.toFixed(4)};
    vec3 amber(float k){ return mix(vec3(1., .27, .015), vec3(1., .40, .035), k); }
    // x: along the weld from the hot spot, y: distance from the weld's edge
    vec2 weld(vec3 p, int part){ float s = dot(p, D); vec3 q = p - s * D; float rho = length(q), phi = atan(q.z, dot(q, E2));
      float a = (phi - AT); a = a > 3.14159 ? a - 6.28318 : a < -3.14159 ? a + 6.28318 : a;
      float d = 0.;
      if (part == 0) d = rho - RB - BEAD + 1.3 * smoothstep(.80, -.25, p.x);
      if (part == 1) d = s - (sqrt(RL * RL - RB * RB * sin(phi) * sin(phi)) - RB * cos(phi) * D.y) / D.x - BEAD;
      return vec2(a * (RB + BEAD), max(d, part == 0 ? -1. : 0.)); }
    float spread(vec2 w){ return exp(-max(w.y, 0.) / .25) * (.14 + .86 * exp(-w.x * w.x / .42)); }
    // after a crack the load goes around it: pale beside the crack, strongest at its two tips
    float heat(vec2 w, float leg){ float k = spread(w); if (uCrack > .001) { float c = uCrack;
        float beside = exp(-max(w.y, 0.) / (.05 + .35 * c)) * smoothstep(c, c * .55, abs(w.x));
        float tips = exp(-length(vec2(abs(w.x) - c, w.y)) / .13);
        k = k * (1. - .72 * leg * beside) + .75 * leg * tips; }
      return clamp(k, 0., 1.25) * uStress * uShow; }`;
  const tint = (part) => `vec2 wq = weld(vL, ${part}); float hk = heat(wq, ${part === 0 ? '1.' : '.35'});
      diffuseColor.rgb = mix(diffuseColor.rgb, amber(hk), clamp(hk * .86, 0., .86));`;
  const clean = (part) => `smoothstep(.55, 1.3, weld(vL, ${part}).y)`;
  const glow = "totalEmissiveRadiance += amber(hk) * hk * hk * .42;";

  // the crack, drawn on the leg right at the edge of the weld
  const crack = `
    float ck = 0.;
    if (uCrack > .001 && wq.y < .6) {
      float a = wq.x, c = uCrack, e = clamp(1. - (a / c) * (a / c), 0., 1.);
      float path = .016 + .026 * (vn(vec2(a * 9., 3.)) - .5) + .010 * (vn(vec2(a * 34., 8.)) - .5) + .10 * max(0., abs(a) - .25) * max(0., abs(a) - .25);
      float wide = (.0030 + .025 * c * (.45 + .55 * uOpen)) * sqrt(e) * (.65 + .6 * vn(vec2(a * 24., 1.)));
      float d = abs(wq.y - path), px = fwidth(wq.y);
      ck = e > 0. ? 1. - smoothstep(wide - px * .5, wide + px * .8, d) : 0.;
      float lip = e > 0. ? (1. - smoothstep(wide + px, wide + px * 2. + .010, d)) * (1. - ck) : 0.;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, .95), lip * .55 * step(path, wq.y));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .045, .02), lip * .6 * step(wq.y, path));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.004, .005, .008), ck);
    }`;

  const group = new THREE.Group();
  const H = legBelow + legAbove;
  const legG = new THREE.CylinderGeometry(R, R, H, 160, 1, true).translate(0, H / 2 - legBelow, 0);
  const leg = new THREE.Mesh(legG, wet(steel(), { head, uniforms, grow: clean(0), color: tint(0) + crack, glow: glow.replace("* .42", "* .42 * (1. - ck)"), rough: "roughnessFactor = mix(roughnessFactor, 1., ck);", key: "leg" }));

  // brace: starts exactly on the leg, far end left open inside the next leg
  const n = 200, pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const phi = (i / n) * 2 * Math.PI; pos.push(...ring(phi, r, reach(phi, r)), ...ring(phi, r, length)); }
  for (let i = 0; i < n; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  const braceG = new THREE.BufferGeometry();
  braceG.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const bn = []; for (let i = 0; i <= n; i++) { const phi = (i / n) * 2 * Math.PI, v = ring(phi, 1, 0); bn.push(...v, ...v); }
  braceG.setAttribute("normal", new THREE.Float32BufferAttribute(bn, 3));
  braceG.setIndex(idx);
  const brace = new THREE.Mesh(braceG, wet(steel(0x8096a2, { side: THREE.DoubleSide }), { head, uniforms, grow: clean(1), color: tint(1), glow, key: "brace" }));

  // weld bead: three passes laid side by side, each with the small scales a welder leaves
  const M = 1400, K = 30, wp = [], wi = [];
  for (let i = 0; i <= M; i++) {
    const phi = (i / M) * 2 * Math.PI, a = onLeg(phi, 0.004), b = onBrace(phi, 0.004), corner = ring(phi, r, reach(phi, r));
    const out = legNormal(a).add(ring(phi, 1, 0)).normalize();
    for (let j = 0; j <= K; j++) {
      const u = j / K, v = u * 3, pass = Math.floor(Math.min(v, 2.999)), f = v - pass;
      const round = Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2));
      const scale = ((phi * 15.5 + pass * 0.37 + 0.55 * (f - 0.5) ** 2 * 4 * 0.5) % 1 + 1) % 1;
      const p = a.clone().lerp(b, u).lerp(corner, 0.10 * Math.sin(Math.PI * u));
      p.addScaledVector(out, Math.sin(Math.PI * u) * 0.034 + round * (0.013 + 0.007 * Math.sqrt(1 - scale)) - 0.004);
      wp.push(p.x, p.y, p.z);
      if (i < M && j < K) { const q = i * (K + 1) + j; wi.push(q, q + K + 1, q + 1, q + 1, q + K + 1, q + K + 2); }
    }
  }
  const beadG = new THREE.BufferGeometry();
  beadG.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3));
  beadG.setIndex(wi);
  beadG.computeVertexNormals();
  const bead = new THREE.Mesh(beadG, wet(steel(0x87959d, { roughness: 0.36, metalness: 0.55, side: THREE.DoubleSide }), { head, uniforms, grow: "0.", color: tint(2), glow, key: "bead" }));
  group.add(leg, brace, bead);
  group.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });

  // where the load flows: lines come down the brace, crowd together at the hot spot, spread in the leg
  const flowU = { uTime: U.uTime, uFade: { value: 0 } };
  const flow = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const k = (i - 3) / 3, pts = [];
    for (let j = 0; j <= 14; j++) { const u = 1 - j / 14, phi = AT + k * (0.22 + 0.95 * u ** 0.8); pts.push(ring(phi, r + 0.02, reach(phi, r) + BEAD + 0.02 + 1.5 * u)); }
    { const phi = AT + k * 0.2, a = onLeg(phi), b = onBrace(phi); pts.push(a.clone().lerp(b, 0.5).addScaledVector(legNormal(a).add(ring(phi, 1, 0)).normalize(), 0.075)); }
    { const p0 = onLeg(AT + k * 0.2, 0.03), a0 = Math.atan2(p0.z, p0.x); // then round and down the leg
      for (let j = 0; j <= 10; j++) { const u = j / 10, a = a0 + 0.30 * u - k * 0.34 * u; pts.push(new THREE.Vector3((R + 0.02) * Math.cos(a), p0.y - 0.95 * u, (R + 0.02) * Math.sin(a))); } }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.0085, 8), new THREE.ShaderMaterial({
      uniforms: flowU, transparent: true, depthWrite: false,
      vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `uniform float uTime, uFade; varying vec2 v; void main(){ float d = fract(v.x * 5. - uTime * .7); float a = smoothstep(.0, .1, v.x) * smoothstep(1., .85, v.x);
        gl_FragColor = vec4(mix(vec3(1., .72, .30), vec3(1., .97, .86), smoothstep(.55, .95, d)), a * uFade * (.45 + .55 * smoothstep(.45, .9, d))); }`,
    }));
    m.renderOrder = 8;
    flow.add(m);
  }
  group.add(flow);
  const crackPoint = (a) => onLeg(AT + a / (r + BEAD), 0.016);
  return { group, uniforms, flow, flowU, crackPoint, onLeg, onBrace, ring, reach };
}
