// Sky, water, seabed, light shafts, drifting specks, fish, and the cutaway sheets of the last shot.
import * as THREE from "three";
import { U, NOISE, rnd, wet } from "./kit.js";

export const BED = -38, CUT_FRONT = 25, CUT_BACK = -48;
const LEN = 74, K = (2 * Math.PI) / LEN, AMP = 2.1;
export const S = { uPhase: { value: 0 }, uCut: { value: 0 }, uEye: { value: new THREE.Vector3() } };
// one clear wave running to the right, with small ones on top; the same formula for every sheet
const WAVE = `uniform float uPhase, uTime;
  float sea(vec2 p){ float a = ${K.toFixed(5)} * p.x - uPhase; return ${AMP.toFixed(2)} * (sin(a) + .16 * cos(2. * a)) + .30 * sin(p.x * .21 + p.y * .17 - uTime * 1.1) + .22 * sin(-p.x * .13 + p.y * .31 - uTime * 1.3); }`;
export const seaAt = (x, z, ph, time) => { const a = K * x - ph; return AMP * (Math.sin(a) + 0.16 * Math.cos(2 * a)) + 0.3 * Math.sin(x * 0.21 + z * 0.17 - time * 1.1) + 0.22 * Math.sin(-x * 0.13 + z * 0.31 - time * 1.3); };
// under water: bright turquoise towards the surface, navy below
const DEEP = `vec3 deepColor(float h){ vec3 c = mix(vec3(.004, .095, .165), vec3(.0015, .016, .052), smoothstep(.05, -.75, h)); return mix(c, vec3(.05, .50, .56), pow(smoothstep(-.05, 1., h), 1.25)); }`;
const SKY = `vec3 skyColor(vec3 d){ float h = clamp(d.y, 0., 1.);
    vec3 c = mix(vec3(.20, .47, .56), vec3(.022, .125, .26), smoothstep(0., .34, h)); c = mix(c, vec3(.006, .030, .095), smoothstep(.22, .95, h));
    float g = max(0., dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(-.55, 0., -.83)))); return c + vec3(.62, .44, .27) * pow(g, 5.) * exp(-h * 6.5) * .62; }`;
export const FOG = new THREE.Color().setRGB(0.004, 0.095, 0.165, THREE.LinearSRGBColorSpace);
const out = `#include <tonemapping_fragment>\n#include <colorspace_fragment>`;

export function makeSea(scene) {
  const u = { ...U, ...S };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u,
    vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 p; uniform float uUnder; ${NOISE} ${SKY} ${DEEP}
      void main(){ vec3 d = normalize(p); vec3 a = skyColor(d);
        float cl = fbm(vec2(atan(d.x, -d.z) * 5., d.y * 26.)); a += vec3(.20, .22, .22) * smoothstep(.50, .80, cl) * smoothstep(.0, .05, d.y) * smoothstep(.42, .08, d.y);
        gl_FragColor = vec4(mix(a, deepColor(d.y), uUnder), 1.); 
${out}

        gl_FragColor.rgb += (h21(gl_FragCoord.xy * .013) - .5) / 140.; }`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false;

  const surface = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 360, 360).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, uniforms: u,
    vertexShader: `${WAVE} varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.); q.y += sea(q.xz); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
    fragmentShader: `varying vec3 w; uniform float uUnder, uCut; ${WAVE} ${NOISE} ${SKY} ${DEEP}
      float fine(vec2 p){ return .30 * vn(p * .55 + uTime * vec2(.5, .2)) + .17 * vn(p * 1.3 - uTime * vec2(.3, .7)) + .07 * vn(p * 3.1 + uTime * vec2(.9, .3)); }
      void main(){ if (uCut > .5 && (w.z > ${CUT_FRONT.toFixed(1)} || w.z < ${CUT_BACK.toFixed(1)})) discard;
        vec3 v = normalize(cameraPosition - w); float dist = length(cameraPosition - w), e = .12 + dist * .0015, f = 1. / (1. + dist * .010);
        float h0 = sea(w.xz) + fine(w.xz) * f;
        vec3 n = normalize(vec3(h0 - sea(w.xz + vec2(e, 0.)) - fine(w.xz + vec2(e, 0.)) * f, e, h0 - sea(w.xz + vec2(0., e)) - fine(w.xz + vec2(0., e)) * f));
        vec3 c; float al = 1.;
        if (v.y > 0. || !gl_FrontFacing && false) {
          float fr = .03 + .97 * pow(1. - max(0., dot(n, v)), 5.); vec3 r = reflect(-v, n); r.y = abs(r.y);
          float crest = smoothstep(-1.5, 3., w.y);
          c = mix(mix(vec3(.002, .050, .085), vec3(.010, .21, .24), crest), skyColor(r), min(1., fr * 1.15));
          c += vec3(1., .80, .55) * pow(max(0., dot(r, normalize(vec3(-.52, .30, -.80)))), 120.) * 1.1;
          c += vec3(.55, .68, .68) * smoothstep(.66, .86, fbm(w.xz * vec2(.16, .5) + vec2(uTime * .1, 0.))) * crest * .45;
          c = mix(c, skyColor(vec3(-v.x, .015, -v.z)), smoothstep(160., 430., dist)); al = mix(.97, .90, uCut);
        } else {
          float fr = pow(1. - max(0., dot(-n, v)), 2.2);
          c = mix(vec3(.20, .80, .82), deepColor(.12), clamp(fr * 1.15, 0., 1.));
          c += vec3(.65, 1., .95) * pow(vn(w.xz * .8 + n.xz * 7. + uTime * .3), 5.) * (1. - fr) * 1.3;
          c = mix(c, deepColor(-v.y), smoothstep(40., 190., dist));
        }
        gl_FragColor = vec4(c, al); 
${out}
 }`,
  }));
  surface.renderOrder = 4; surface.frustumCulled = false;

  const bedG = new THREE.PlaneGeometry(420, 260, 260, 160).rotateX(-Math.PI / 2), p = bedG.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.35 * Math.sin(x * 0.11 + 0.9 * Math.sin(z * 0.08)) + 0.14 * Math.sin(z * 0.7 + 0.8 * Math.sin(x * 0.21))); }
  bedG.computeVertexNormals();
  const bed = new THREE.Mesh(bedG, wet(new THREE.MeshStandardMaterial({ color: 0x8c7f63, roughness: 0.96 }), { grow: "0.", key: "bed", color: `diffuseColor.rgb *= .62 + .6 * fbm(vW.xz * .5); if (vW.z > ${CUT_FRONT.toFixed(1)} + 60.) discard;` }));
  bed.position.set(0, BED, 0); bed.receiveShadow = true;

  // the cutaway: a glassy front sheet and a solid back sheet whose top edge is the wave itself
  const sheet = (z, alpha, order, line) => {
    const g = new THREE.PlaneGeometry(420, 1, 420, 1).translate(0, 0.5, 0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `${WAVE} varying vec3 w; varying float top; void main(){ float s = sea(vec2(position.x, ${z.toFixed(1)})); w = vec3(position.x, mix(${(BED - 30).toFixed(1)}, s, position.y), ${z.toFixed(1)}); top = s; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec3 w; varying float top; uniform float uCut; ${DEEP} void main(){ float d = top - w.y; vec3 c = mix(vec3(.012, .30, .36), vec3(.0015, .020, .062), smoothstep(0., 46., d));
        float e = ${line.toFixed(2)} * (1. - smoothstep(.16, .42, d)); c = mix(c, vec3(.45, .95, .95), e); gl_FragColor = vec4(c, max(e, ${alpha}) * uCut); 
${out}
 }` }));
    m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m;
  };
  const sheets = [sheet(CUT_BACK, "1.", -5, 0), sheet(CUT_FRONT, "mix(.34, .62, smoothstep(4., 44., d))", 6, 0.85)];

  // light shafts
  const shafts = new THREE.Group();
  for (let i = 0; i < 11; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), new THREE.ShaderMaterial({ uniforms: { ...u, uK: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec2 v; uniform float uK; void main(){ float a = pow(sin(3.14159 * v.x), 2.) * pow(v.y, 1.6) * smoothstep(1., .93, v.y); gl_FragColor = vec4(vec3(.16, .66, .68) * a * uK, 1.); }" }));
    m.scale.set(3 + 6 * rnd(i), 34, 1); m.rotation.z = -0.30 + 0.05 * (rnd(i + 5) - 0.5); m.position.set(-46 + i * 9 + 6 * rnd(i + 20), 0.5, -24 + 30 * rnd(i + 40)); m.renderOrder = 7;
    m.userData.i = i; shafts.add(m);
  }

  // specks that swing with the water: round and round as each wave goes over
  const n = 2600, far = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { const close = i < 1100; seed[i] = rnd(i + 3);
    far.set(close ? [-16 + 20 * rnd(i), -14 + 13 * rnd(i + 500), 2 + 20 * rnd(i + 900)] : [-45 + 90 * rnd(i), BED + 37 * rnd(i + 500), -30 + 90 * rnd(i + 900)], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(far, 3)); g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const swing = { uSwing: { value: new THREE.Vector2() } };
  const motes = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...u, ...swing }, transparent: true, depthWrite: false,
    vertexShader: `attribute float seed; uniform vec2 uSwing; uniform float uTime; varying float a; void main(){ vec3 p = position; p.xy += uSwing * exp(p.y * .045); p.y += .25 * sin(uTime * .3 + seed * 40.); p.x += .25 * sin(uTime * .21 + seed * 70.);
      vec4 q = modelViewMatrix * vec4(p, 1.); float d = -q.z; gl_PointSize = clamp((.022 + .045 * seed * seed) * 3600. / d, 1.5, 15.); a = smoothstep(2., 6., d) * smoothstep(75., 20., d) * (.25 + .5 * seed) * smoothstep(0., -1.5, p.y); gl_Position = projectionMatrix * q; }`,
    fragmentShader: "varying float a; uniform float uUnder; void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(.62, .95, .95, a * uUnder * smoothstep(.5, .12, r)); }" }));
  motes.frustumCulled = false; motes.renderOrder = 9;

  // a school of fish, for scale and life
  const body = new THREE.SphereGeometry(1, 14, 10); body.scale(0.62, 0.2, 0.09);
  const fishG = body, tailG = new THREE.BufferGeometry();
  tailG.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, -0.95, 0.24, 0, -0.82, 0, 0, -0.5, 0, 0, -0.82, 0, 0, -0.95, -0.24, 0], 3)); tailG.computeVertexNormals();
  const silver = new THREE.MeshStandardMaterial({ color: 0xbfe6ea, roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide });
  const COUNT = 46, fish = [new THREE.InstancedMesh(fishG, silver, COUNT), new THREE.InstancedMesh(tailG, silver, COUNT)];
  for (const f of fish) { f.frustumCulled = false; scene.add(f); }
  const o = new THREE.Object3D();
  scene.add(sky, surface, bed, shafts, motes);

  return { sky, set({ t, time, under, cut, camera, phase, swingK }) {
    S.uPhase.value = phase; S.uCut.value = cut; U.uTime.value = time; U.uUnder.value = under;
    sky.position.copy(camera.position); surface.position.set(Math.round(camera.position.x / 5) * 5, 0, 0);
    for (const s of sheets) s.visible = cut > 0.004;
    shafts.visible = under > 0.02;
    for (const m of shafts.children) { const i = m.userData.i; m.material.uniforms.uK.value = under * (0.10 + 0.13 * (0.5 + 0.5 * Math.sin(time * (0.25 + 0.2 * rnd(i + 7)) + i * 2.1))); }
    motes.visible = under > 0.02;
    swing.uSwing.value.set(Math.cos(phase) * swingK, Math.sin(phase) * swingK * 0.8);
    for (let i = 0; i < COUNT; i++) { const a = rnd(i), b = rnd(i + 60), c = rnd(i + 120), x = -19 + (t - 23) * 4.2 + 11 * (a - 0.5) + 0.5 * Math.sin(time * 0.9 + i);
      o.position.set(x, -9.5 + 5 * (b - 0.5) + 0.5 * Math.sin(time * 0.7 + i * 1.7), 11 + 6 * (c - 0.5)); o.rotation.set(0, 0.16 * Math.sin(time * 7 + i), 0.08 * Math.sin(time * 0.7 + i)); o.scale.setScalar(0.55 + 0.35 * b); o.updateMatrix(); fish.forEach((f) => f.setMatrixAt(i, o.matrix)); }
    fish.forEach((f) => { f.visible = t > 20 && t < 36; f.instanceMatrix.needsUpdate = true; });
  } };
}
