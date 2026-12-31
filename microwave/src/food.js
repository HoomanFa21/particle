// A plate of chelo kebab: a mound of rice made of grains, saffron on top, two kebabs, a tomato.
// The rice carries the schematic temperature; the food's own colours stay visible under it.
import * as THREE from "three";
import { NX, NZ, REACH, CX, CY, CUT, CUT_FPS, CUTS, clamp01, mix, profile } from "./physics.js";
import { lit, patch, seeded } from "./kit.js";
export const SIZE = { a: 8.6, b: 6.0, h: 4.7, n: 2.8 };
const AROUND = 120, RINGS = 34, GRAINS = 9000, CUT_GRAINS = 2600;

export function makeFood(scene) {
  const texture = (w, h) => { const t = new THREE.DataTexture(new Float32Array(w * h), w, h, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; return t; };
  const top = texture(NX, NZ), cut = texture(CX, CY), frames = CUTS(SIZE.a, SIZE.h);
  const u = { uTop: { value: top }, uCutT: { value: cut }, uTint: { value: 1 }, uSect: { value: 0 }, uHalf: { value: 0 }, uH: { value: SIZE.h }, uA: { value: SIZE.a } };
  const head = `uniform sampler2D uTop, uCutT; uniform float uTint, uSect, uHalf, uH, uA;
    float heatAt(vec3 p){
      float t = texture2D(uTop, p.xz / ${(2 * REACH).toFixed(1)} + .5).r, k = clamp(p.y / uH, 0., 1.);
      t *= mix(.72, 1., smoothstep(0., .7, k));
      return mix(t, texture2D(uCutT, vec2(p.x / (2. * uA) + .5, k)).r, uSect); }
    vec3 warm(vec3 own, vec3 p, float much){ // the heat colour over the food's own colour
      float T = heatAt(p), g = dot(own, vec3(.36,.5,.14));
      return mix(own, ramp(T) * mix(.55, 1.12, smoothstep(.1, .8, g)), much * uTint); }`;
  const glow = (k, base = 0.1) => `{ float T = heatAt(vL); totalEmissiveRadiance += ramp(T) * uTint * ${k.toFixed(2)} * (${base.toFixed(2)} + .55 * smoothstep(.45, 1., T)); }`;
  const half = "uHalf > .5 && vL.z > .001";
  const saffron = "smoothstep(3.9, 1.2, length((vL.xz - vec2(.9, -.7)) * vec2(.8, 1.)) + 2.2 * (vSeed - .5)) * smoothstep(.72, .86, vL.y / uH)";
  // rice: the bed under the grains, the grains, and the cut face
  const bedM = patch(lit(0xffffff, { roughness: 0.9 }), { uniforms: u, head, discard: half, color: "diffuseColor.rgb = warm(vec3(.50,.46,.39), vL, .72);", glow: glow(0.5), key: "bed" });
  const faceM = patch(lit(0xffffff, { roughness: 0.9, side: THREE.DoubleSide }), { uniforms: u, head, color: "diffuseColor.rgb = warm(vec3(.74,.70,.62), vL, .78);", glow: glow(0.5), key: "face" });
  const grainM = (much, key, discard, base = 0.1) => patch(lit(0xffffff, { roughness: 0.55 }), { uniforms: u, head, discard, color: `{ vec3 own = mix(vec3(.93,.90,.83), vec3(.80,.76,.67), vSeed); own = mix(own, vec3(.95,.50,.035), ${saffron}); diffuseColor.rgb = warm(own, vL, ${much}); }`, glow: glow(0.75, base), key });
  const grainG = new THREE.SphereGeometry(1, 6, 4).scale(0.135, 0.125, 0.47);
  const grains = new THREE.InstancedMesh(grainG, grainM(".78", "grain", half), GRAINS), cutGrains = new THREE.InstancedMesh(grainG, grainM(".80", "cutgrain", "vL.z > .34", 0.3), CUT_GRAINS);

  const pos = new Float32Array((RINGS + 1) * (AROUND + 1) * 3), index = [];
  for (let r = 0; r < RINGS; r++) for (let i = 0; i < AROUND; i++) { const a = r * (AROUND + 1) + i, b = a + AROUND + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geometry.setIndex(index);
  const bed = new THREE.Mesh(geometry, bedM);
  const M = 70, cg = new THREE.BufferGeometry(), cpos = new Float32Array((M + 1) * 6), ci = [];
  for (let i = 0; i < M; i++) ci.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  cg.setAttribute("position", new THREE.BufferAttribute(cpos, 3));
  cg.setIndex(ci);
  const face = new THREE.Mesh(cg, faceM), section = new THREE.Group();
  section.add(face, cutGrains);

  const rim = (phi, n) => (Math.abs(Math.cos(phi)) ** n + Math.abs(Math.sin(phi)) ** n) ** (-1 / n);
  const bump = (x, z) => 0.17 * Math.sin(x * 1.1 + 0.6) * Math.cos(z * 1.3) + 0.12 * Math.sin(x * 2.3 + z * 1.9);
  const surface = (s, phi, k) => { const R = rim(phi, s.n), x = R * Math.cos(phi) * s.a * k, z = R * Math.sin(phi) * s.b * k; return [x, s.h * profile(k) + bump(x, z) * (1 - k ** 4), z]; };
  // where each grain lies: random, but the same in every frame
  const rnd = seeded(5077), seeds = Array.from({ length: GRAINS }, () => [rnd() * 2 * Math.PI, Math.min(0.995, rnd() ** 0.47), rnd() * Math.PI * 2, (rnd() - 0.5) * 0.9, rnd() * 0.20 - 0.04, 0.8 + rnd() * 0.4]);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), P = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1);
  let last = "";
  function shape(s) {
    const key = JSON.stringify(s);
    if (key === last) return;
    last = key;
    let q = 0;
    for (let r = 0; r <= RINGS; r++) for (let i = 0; i <= AROUND; i++) { const v = surface(s, (i / AROUND) * 2 * Math.PI, Math.sin((r / RINGS) * Math.PI * 0.5)); pos[q++] = v[0]; pos[q++] = v[1]; pos[q++] = v[2]; }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    seeds.forEach(([phi, k, turn, tilt, out, size], i) => {
      P.set(...surface(s, phi, k));
      A.set(...surface(s, phi, Math.max(0, k - 0.02))).sub(P).negate().normalize();
      B.set(...surface(s, phi + 0.03, k)).sub(P).normalize();
      N.crossVectors(B, A).normalize();
      if (N.y < 0) N.negate();
      D.copy(A).multiplyScalar(Math.cos(turn)).addScaledVector(B, Math.sin(turn)).normalize().addScaledVector(N, tilt * 0.7).normalize();
      Q.setFromUnitVectors(Z, D);
      grains.setMatrixAt(i, m4.compose(P.addScaledVector(N, out), Q, S.setScalar(size)));
    });
    grains.instanceMatrix.needsUpdate = true;
    q = 0;
    for (let i = 0; i <= M; i++) { const x = -Math.cos((i / M) * Math.PI), y = Math.max(0.01, s.h * profile(Math.abs(x)) + bump(x * s.a, 0) * (1 - x ** 4)); cpos[q++] = x * s.a; cpos[q++] = 0; cpos[q++] = 0; cpos[q++] = x * s.a; cpos[q++] = y; cpos[q++] = 0; }
    cg.attributes.position.needsUpdate = true;
    cg.computeVertexNormals();
    u.uH.value = s.h; u.uA.value = s.a;
  }
  { // the grains in the cut face
    const r = seeded(911);
    for (let i = 0; i < CUT_GRAINS;) {
      const x = r() * 2 - 1, y = r();
      if (y > profile(Math.abs(x)) - 0.01) continue;
      D.set(r() - 0.5, r() - 0.5, (r() - 0.5) * 0.5).normalize();
      cutGrains.setMatrixAt(i++, m4.compose(P.set(x * SIZE.a, y * SIZE.h, -0.02 + r() * 0.1), Q.setFromUnitVectors(Z, D), S.setScalar(0.85 + r() * 0.35)));
    }
  }
  shape(SIZE);

  // two koobideh kebabs in front of the rice
  const meatM = patch(lit(0xffffff, { roughness: 0.5 }), { uniforms: u, head, discard: "uHalf > .5", color: `{ float n = vn(vL.xz * vec2(1.3, 2.6)) * .6 + vn(vL.xz * 6.) * .4; vec3 own = mix(vec3(.34,.135,.038), vec3(.17,.058,.018), n); own = mix(own, vec3(.055,.024,.014), smoothstep(.56, .76, vn(vL.xz * vec2(1.1, 3.1) + 9.)) * smoothstep(1.2, 1.9, vL.y)); diffuseColor.rgb = warm(own, vL, .22); }`, glow: glow(0.18), key: "meat" });
  const kebab = (len, x0, z0, tilt) => {
    const g = new THREE.SphereGeometry(1, 28, 140).rotateZ(Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // a long flat finger with the dents the cook presses into it
      const t = Math.asin(Math.max(-1, Math.min(1, p.getX(i)))) / (Math.PI / 2), x = (t * len) / 2, e = Math.min(1, (1 - Math.abs(t)) * 9) ** 0.5, l = Math.hypot(p.getY(i), p.getZ(i)) || 1, r = e * (1.13 + 0.10 * Math.sin(x * 2.9 + z0) + 0.05 * Math.sin(x * 4.7 + 1) + 0.03 * Math.sin(x * 9));
      p.setXYZ(i, x * Math.cos(tilt) + x0, Math.max(0, (p.getY(i) / l) * r * 0.86 + 0.8), (p.getZ(i) / l) * r + z0 + x * Math.sin(tilt));
    }
    g.computeVertexNormals();
    return new THREE.Mesh(g, meatM);
  };
  const tomatoM = patch(lit(0xffffff, { roughness: 0.32 }), { uniforms: u, head, color: `{ float n = vn(vL.xz * 2.4); vec3 own = mix(vec3(.62,.045,.02), vec3(.74,.13,.04), n); own = mix(own, vec3(.06,.018,.012), smoothstep(.52, .74, vn(vL.xz * 1.9 + 4.)) * smoothstep(1.2, 2., vL.y)); diffuseColor.rgb = warm(own, vL, .16); }`, glow: glow(0.1), key: "tomato" });
  const tomato = (x, z, r) => { const g = new THREE.SphereGeometry(r, 40, 26).scale(1, 0.78, 1).translate(x, r * 0.72, z); return new THREE.Mesh(g, tomatoM); };
  const herbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6).scale(0.42, 0.07, 0.24), lit(0x2f6b22, { roughness: 0.7 }), 46), rh = seeded(33);
  for (let i = 0; i < 46; i++) { const a = rh() * 6.28, d = rh() * 1.7; Q.setFromEuler(new THREE.Euler((rh() - 0.5) * 1.6, rh() * 6.28, (rh() - 0.5) * 1.6)); herbs.setMatrixAt(i, m4.compose(P.set(-7.4 + d * Math.cos(a) * 1.2, 0.25 + rh() * 0.8, -6.3 + d * Math.sin(a) * 0.7), Q, S.setScalar(0.8 + rh() * 0.7))); }
  const plate = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [8.6, 0], [9.6, 0.12], [12.2, 0.95], [12.6, 1.0], [12.7, 1.18], [12.2, 1.22], [9.6, 0.45], [0, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)), 96), lit(0xd9dee0, { roughness: 0.32, side: THREE.DoubleSide }));
  plate.position.y = 1.85;
  const lump = new THREE.Group(), sides = new THREE.Group();
  sides.add(kebab(15, 0, 7.1, 0.02), kebab(12.4, 0.5, 9.35, -0.03));
  lump.position.y = 2.3;
  lump.add(bed, grains, section, sides, tomato(7.7, -6.0, 1.75), tomato(4.4, -8.3, 1.6), herbs);
  const all = new THREE.Group(), group = new THREE.Group();
  all.add(plate, lump);
  group.add(all);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = o !== face && o !== cutGrains && o !== grains; o.receiveShadow = true; o.frustumCulled = false; } });
  scene.add(group);
  return {
    group, all, u, shape, heat: top.image.data, section, sides,
    update() { top.needsUpdate = true; },
    cutHeat(t) {
      const f = clamp01((t - CUT[0]) / (CUT[1] - CUT[0])) * (frames.length - 1), i = Math.min(frames.length - 2, Math.floor(f)), k = f - i;
      for (let n = 0; n < CX * CY; n++) cut.image.data[n] = mix(frames[i][n], frames[i + 1][n], k);
      cut.needsUpdate = true;
    },
  };
}
