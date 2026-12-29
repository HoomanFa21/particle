// Water: three reaches of the river (above, between and below the cofferdams), the stream in
// the tunnel, and the light specks that show where the water goes.
import * as THREE from "three";
import { uniforms as land, GLSL, center, clamp01, mix, smooth, plan, PLAN_LENGTH, U_IN, U_OUT, heightAt, X0, X1, Z0, Z1, TUNNEL_R } from "./land.js";
import { STATE } from "./state.js";

const LIGHT = new THREE.Vector3(-0.5, 0.72, -0.38).normalize();
const WATER = `
  varying vec3 vW; varying vec2 vS; uniform float uTime, uFlow;
  vec3 shadeWater(vec2 along, float depth, float flow){
    float big = vn(vec2(along.x * 1.1, along.y * .30 - uTime * 1.35)), fine = vn(vec2(along.x * 3.4, along.y * .75 - uTime * 3.3));
    float calm = vn(vW.xz * 1.3 + uTime * .25) * .5 + vn(vW.xz * 2.9 - uTime * .33) * .5;
    float n = mix(calm, big * .6 + fine * .4, flow);
    vec3 c = mix(vec3(.060,.330,.430), vec3(.010,.115,.260), smoothstep(.0, 2.6, depth));
    c *= .82 + .36 * n;
    float e = .06; // sky glint from a tilted surface
    vec2 g = vec2(vn(vW.xz * 2.2 + vec2(e, uTime * .8)) - vn(vW.xz * 2.2 + vec2(-e, uTime * .8)), vn(vW.xz * 2.2 + vec2(0., e + uTime * .8)) - vn(vW.xz * 2.2 + vec2(0., -e + uTime * .8))) * 1.6;
    vec3 normal = normalize(vec3(g.x, 1., g.y)), v = normalize(cameraPosition - vW);
    float f = pow(1. - max(0., dot(normal, v)), 4.);
    c += vec3(.30,.48,.58) * f * .7 + vec3(1.,.93,.80) * pow(max(0., dot(reflect(-v, normal), vec3(${LIGHT.toArray().map((x) => x.toFixed(3))}))), 90.) * .05;
    c += vec3(.55,.75,.80) * smoothstep(.66, .86, fine * .65 + big * .35) * flow * .28;
    return c;
  }`;
const material = (extra, fragment) => new THREE.ShaderMaterial({
  uniforms: { ...land, uTime: { value: 0 }, uFlow: { value: 1 }, uRamp: { value: 0 }, ...extra },
  transparent: true, side: THREE.DoubleSide,
  vertexShader: "uniform float uRamp; varying vec3 vW; varying vec2 vS; void main(){ vS = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; vW.y -= uRamp * smoothstep(-12.5, -8.5, vW.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }",
  fragmentShader: `${GLSL}${WATER}${fragment}\n`,
});

export function makeWater(scene) {
  // the river: one flat sheet per reach
  const reach = (flowBand) => {
    const u = { uFrom: { value: 0 }, uTo: { value: 1 }, uDam: { value: 0 }, uStill: { value: 0 } };
    const m = material(u, `uniform float uFrom, uTo, uDam, uStill;
      void main(){
        if (vW.z < uFrom || vW.z > uTo) discard;
        float body = vW.z + .5 - .035 * vW.x * vW.x; if (uDam > .5 && body > 0.) discard; if (uDam < -.5 && body < 0.) discard;
        if (removed(vec3(vW.x, vW.y, vW.z)) && landAt(vW.xz).x > uCut) discard;
        float depth = vW.y - landAt(vW.xz).x; if (depth < -.03) discard;
        float bend = .9 * sin(vW.z * .085) * smoothstep(4., 26., abs(vW.z));
        float flow = uFlow * (1. - uStill * ${flowBand});
        vec3 c = shadeWater(vec2(vW.x - bend, vW.z), depth, flow);
        float lap = .10 + .05 * sin(uTime * 1.7 + vW.z * 1.3 + vW.x);
        c = mix(c, vec3(.62,.82,.86), smoothstep(lap, .02, depth) * .55);
        gl_FragColor = vec4(c, smoothstep(-.02, .16, depth) * mix(.72, .95, smoothstep(.1, 1.1, depth)));
        #include <colorspace_fragment>
      }`);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, 1, 196).rotateX(-Math.PI / 2).translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2), m);
    mesh.renderOrder = 3;
    scene.add(mesh);
    return { mesh, u: m.uniforms };
  };
  const pool = reach("1."), up = reach("smoothstep(-15.5, -12., vW.z)"), mid = reach("1."), down = reach("(1. - smoothstep(12., 16., vW.z))");

  // the stream along the tunnel plan
  const NS = 220, NW = 8;
  const geometry = new THREE.BufferGeometry();
  const pos = new Float32Array((NS + 1) * (NW + 1) * 3), uv = [], idx = [];
  const rows = [];
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, p = plan.getPointAt(s), d = plan.getTangentAt(s);
    const inside = smooth(U_IN - 0.01, U_IN + 0.01, s) * (1 - smooth(U_OUT - 0.01, U_OUT + 0.01, s));
    rows.push([p, d, mix(1.75, 1.14, inside)]);
    for (let j = 0; j <= NW; j++) {
      uv.push(j / NW, s);
      if (i < NS && j < NW) { const k = i * (NW + 1) + j; idx.push(k, k + 1, k + NW + 1, k + 1, k + NW + 2, k + NW + 1); }
    }
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(idx);
  const streamU = { uFront: { value: 0 }, uTail: { value: 0 } };
  const streamM = material(streamU, `uniform float uFront, uTail;
    void main(){
      float front = uFront + .012 * (vn(vec2(vS.x * 5., uTime * 2.)) - .5) - .012 * pow(abs(vS.x * 2. - 1.), 2.);
      if (vS.y > front || vS.y < uTail || removed(vW)) discard;
      float across = (vS.x - .5) * 2.4, along = vS.y * ${PLAN_LENGTH.toFixed(2)};
      vec3 c = shadeWater(vec2(across, along * 1.25), .55, 1.);
      float fall = smoothstep(${(U_OUT + 0.005).toFixed(4)}, ${(U_OUT + 0.05).toFixed(4)}, vS.y) * (1. - smoothstep(.93, 1., vS.y));
      c = mix(c, vec3(.80,.93,.95), max(smoothstep(.022, .0, front - vS.y) * .85, fall * (.25 + .5 * vn(vec2(across * 4., along * 1.4 - uTime * 5.)))));
      c = mix(c, vec3(.70,.88,.92), smoothstep(.86, 1., abs(vS.x * 2. - 1.)) * .35);
      float ends = smoothstep(0., .035, vS.y) * (1. - smoothstep(.965, 1., vS.y));
      gl_FragColor = vec4(c, .95 * ends);
      #include <colorspace_fragment>
    }`);
  const stream = new THREE.Mesh(geometry, streamM);
  stream.renderOrder = 4;
  stream.frustumCulled = false;
  scene.add(stream);
  const streamY = (s, level) => {
    const inTunnel = Math.min(level - 0.02, mix(2.5, 2.3, clamp01((s - U_IN) / (U_OUT - U_IN))));
    return mix(inTunnel, 1.39, smooth(U_OUT + 0.012, U_OUT + 0.075, s));
  };

  // the jets through the finished dam
  const jets = [-1.15, 1.15].map((x) => {
    const curve = new THREE.CatmullRomCurve3([[x, 2.5, 1.6], [x, 2.45, 2.7], [x, 2.05, 3.8], [x, 1.2, 4.9]].map((p) => new THREE.Vector3(...p)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.36, 12), material({ uFade: { value: 0 } }, `uniform float uFade; void main(){
      float n = vn(vec2(vS.y * 9., vS.x * 7. - uTime * 5.)); gl_FragColor = vec4(mix(vec3(.42,.70,.80), vec3(.95,.98,1.), n), uFade * (.6 + .4 * n) * smoothstep(1., .82, vS.x));
      #include <colorspace_fragment>
    }`));
    m.renderOrder = 6;
    scene.add(m);
    return m;
  });

  // ---- specks: each one is followed from upstream and takes the way that is open when it gets there
  const DT = 0.05, PERIOD = 26, FROM = -56, COUNT = 900, RIVER_SPEED = 4.6;
  const lanes = [-2.7, -2.1, -1.5, -0.9, -0.3, 0.3, 0.9, 1.5, 2.1, 2.7];
  const straight = lanes.map((o) => {
    const out = [];
    for (let z = FROM; z < Z1; z += RIVER_SPEED * DT) out.push([center(z) + o, z, -1]);
    return out;
  });
  const detour = lanes.map((o, k) => {
    // keep to the lane, then lean over into the approach and through the rock
    const squeeze = o / 2.7;
    const points = [];
    for (let z = FROM; z < -22; z += 2) points.push(new THREE.Vector3(center(z) + o, 0, z));
    const begin = 0.05, end = 0.95;
    for (let i = 0; i <= 60; i++) {
      const s = mix(begin, end, i / 60), p = plan.getPointAt(s), d = plan.getTangentAt(s);
      const inside = smooth(begin, U_IN, s) * (1 - smooth(U_OUT, end, s)), w = squeeze * mix(1.6, 0.92, inside);
      points.push(new THREE.Vector3(p.x - d.z * -w, 0, p.z + d.x * -w));
    }
    for (let z = 21; z < Z1 + 2; z += 2) points.push(new THREE.Vector3(center(z) + o * (z > 24 ? 1 : 0.8), 0, z));
    const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
    curve.arcLengthDivisions = 1200;
    const length = curve.getLength(), out = [];
    for (let s = 0; s < length; s += (Math.abs(out.at(-1)?.[1] ?? 99) < 17 ? 6.2 : RIVER_SPEED) * DT) {
      const p = curve.getPointAt(s / length);
      out.push([p.x, p.z, -1]);
    }
    let last = 0; // position along the tunnel plan, for the height of the stream
    out.forEach((q) => {
      if (Math.abs(q[1]) > 17.2) return;
      let best = 1e9;
      for (let i = last; i <= Math.min(400, last + 40); i++) { const p = plan.getPointAt(i / 400), e = (p.x - q[0]) ** 2 + (p.z - q[1]) ** 2; if (e < best) { best = e; last = i; } }
      q[2] = last / 400;
    });
    return out;
  });
  const BRANCH = Math.round((-17 - FROM) / RIVER_SPEED / DT); // step at which the ways part
  const geo = new THREE.PlaneGeometry(0.09, 0.95).rotateX(-Math.PI / 2);
  const alpha = new THREE.InstancedBufferAttribute(new Float32Array(COUNT), 1);
  geo.setAttribute("alpha", alpha);
  const specks = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: land,
    vertexShader: "attribute float alpha; varying float a; varying vec2 vS; varying vec3 vW; void main(){ a = alpha; vS = uv; vW = (instanceMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }",
    fragmentShader: `${GLSL} varying float a; varying vec2 vS; varying vec3 vW; void main(){ if (a < .01 || removed(vW)) discard; float e = smoothstep(0., .8, vS.y) * smoothstep(1., .9, vS.y) + smoothstep(1., .55, vS.y) * .3; e *= 1. - pow(abs(vS.x * 2. - 1.), 3.); gl_FragColor = vec4(.93, .99, 1., e * a); }`,
  }), COUNT);
  specks.renderOrder = 7;
  specks.frustumCulled = false;
  scene.add(specks);
  const rnd = (i) => { const s = Math.sin(i * 91.7 + 4.3) * 24634.6345; return s - Math.floor(s); };
  const seeds = Array.from({ length: COUNT }, (_, i) => [i % lanes.length, rnd(i + 9000) * PERIOD, rnd(i), rnd(i + 5000)]);
  const dummy = new THREE.Object3D();

  return function water(c, s) { // c is cue time, s is film time
    const L = STATE.levels(c);
    const dammed = c > STATE.lakeFrom;
    up.mesh.position.y = L.up;
    const ramp = (L.up - L.mid) * (1 - smooth(46.9, 47.9, c)); // the river still runs down through the gap
    up.u.uRamp.value = c < 60 ? ramp : 0;
    up.u.uTo.value = STATE.up.z;
    pool.mesh.visible = dammed && L.pool > -0.2;
    pool.mesh.position.y = L.pool;
    pool.u.uFrom.value = STATE.up.z;
    pool.u.uTo.value = 40;
    pool.u.uDam.value = 1;
    pool.u.uStill.value = 1;
    up.u.uFrom.value = Z0;
    up.u.uStill.value = smooth(44, 48, c);
    up.u.uFlow.value = 1 - smooth(103, 106, c);
    mid.mesh.position.y = L.mid;
    mid.mesh.visible = L.mid > -0.15;
    mid.u.uFrom.value = STATE.up.z;
    mid.u.uTo.value = STATE.down.z;
    mid.u.uDam.value = dammed ? -1 : 0;
    mid.u.uStill.value = smooth(46.5, 50, c) * (1 - smooth(106.5, 109, c));
    down.mesh.position.y = L.down;
    down.u.uFrom.value = STATE.down.z;
    down.u.uTo.value = Z1;
    down.u.uStill.value = smooth(48, 52, c) * (1 - smooth(106.5, 109, c));
    for (const w of [up, pool, mid, down]) w.u.uTime.value = s;

    const front = STATE.front(s), tail = STATE.tail(s);
    stream.visible = front > 0 && tail < 1;
    if (stream.visible) {
      const level = tail > 0 ? 2.6 : L.up;
      rows.forEach(([p, d, w], i) => {
        const y = streamY(i / NS, level);
        for (let j = 0; j <= NW; j++) { const o = (j / NW - 0.5) * 2 * w, k = (i * (NW + 1) + j) * 3; pos[k] = p.x + d.z * o; pos[k + 1] = y; pos[k + 2] = p.z - d.x * o; }
      });
      geometry.attributes.position.needsUpdate = true;
      streamM.uniforms.uTime.value = s;
      streamU.uFront.value = front;
      streamU.uTail.value = tail;
    }
    const jet = smooth(106, 107.5, c);
    jets.forEach((j) => { j.visible = jet > 0; j.material.uniforms.uTime.value = s; j.material.uniforms.uFade.value = jet; });

    seeds.forEach(([lane, phase, r], i) => {
      const age = (s + phase) % PERIOD, step = age / DT, k = Math.floor(step), atBranch = s - age + BRANCH * DT;
      const turned = atBranch > STATE.divert, shut = atBranch > STATE.shut;
      const path = turned && !shut ? detour[lane] : straight[lane];
      let a = 0;
      if (k < path.length - 1) {
        const [x0, z0, q] = path[k], [x1, z1] = path[k + 1], z = mix(z0, z1, step - k), len = Math.hypot(x1 - x0, z1 - z0) || 1,
          off = (r - 0.5) * (turned && !shut && q >= 0 ? 0.22 : 0.6), x = mix(x0, x1, step - k) + (off * (z1 - z0)) / len;
        a = (0.45 + 0.5 * r) * clamp01(age * 1.5);
        const zone = z < STATE.up.z ? "up" : z < STATE.down.z ? "mid" : "down";
        let y = L[zone] - (zone === "up" && c < 60 ? ramp * smooth(-12.5, -8.5, z) : 0);
        if (turned && !shut && q >= 0) { y = Math.max(streamY(q, 2.6), q > 0.9 ? L.down : 0); if (q > front || q < tail) a = 0; }
        else if (heightAt(x, z) > y - 0.12) a = 0;
        if (shut) a *= z > 4.6 && c > 107 ? 1 : k < BRANCH ? 1 - smooth(103, 106, c) : 0;
        else if (!turned && zone === "mid") a *= 1 - smooth(48.5, 51, c);
        if (k < BRANCH && c > 103) a *= 1 - smooth(103, 106, c);
        dummy.position.set(x, y + 0.04, z);
        dummy.rotation.set(0, Math.atan2(x0 - x1, z0 - z1), 0);
        dummy.scale.set(1, 1, 0.7 + 0.7 * r);
        dummy.updateMatrix();
        specks.setMatrixAt(i, dummy.matrix);
      }
      alpha.array[i] = a;
    });
    alpha.needsUpdate = true;
    specks.instanceMatrix.needsUpdate = true;
  };
}
