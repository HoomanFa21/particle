// What people build: two cofferdams, the dam, the tunnel gate, cranes and machines.
import * as THREE from "three";
import { cuttable, shadowMaterial, clamp01, mix, smooth, heightAt, plan, U_IN, TUNNEL_Y, TUNNEL_R, center } from "./land.js";
import { STATE } from "./state.js";

const AMBER = 0xf0a93c, STEEL = 0xc9d3d8;
const lit = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
const shadowed = (m) => { m.traverse?.((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return m; };
const box = (w, h, d, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); return m; };

// ---- cofferdam: rock tipped in from the left bank until it closes against the right one
function cofferdam(scene, spec) {
  const NX = 60, NZ = 26, X = 8.5, RIGHT = 5.4, HALF = 4.4, TOP = 3.35;
  const geometry = new THREE.PlaneGeometry(1, 1, NX, NZ);
  const p = geometry.attributes.position;
  const rough = Array.from({ length: p.count }, (_, i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s) - 0.5; });
  const mesh = new THREE.Mesh(geometry, cuttable(lit(0xffffff, { side: THREE.DoubleSide, flatShading: true, roughness: 1 }), {
    discard: "vW.y < -.3",
    color: "{ float n = vn(vW.xz * 2.3) * .5 + vn(vW.xz * 6.) * .5; diffuseColor.rgb = mix(vec3(.42,.27,.14), vec3(.74,.53,.30), n); }", key: "coffer",
  }));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return (t) => {
    const [a, b] = spec.rise, k = clamp01((t - a) / (b - a)), gone = spec.gone ? smooth(...spec.gone, t) : 0;
    mesh.visible = k > 0 && gone < 1;
    if (!mesh.visible) return;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const n = j * (NX + 1) + i, x = mix(-X, RIGHT, i / NX), dz = mix(-HALF, HALF, j / NZ);
      const here = smooth(0, 1, (k * 1.45 - (i / NX) * 1.0) / 0.42); // the head of the bank moves across
      const crest = mix(-1.2, TOP, here) - 4.4 * gone - 0.9 * smooth(3.9, RIGHT, x);
      p.setXYZ(n, x + rough[n] * 0.12, crest - Math.max(0, Math.abs(dz) - 0.75) * 0.95 + rough[n] * 0.2, spec.z + dz);
    }
    p.needsUpdate = true;
  };
}

// ---- dam: curved, in vertical blocks poured one lift at a time
const FULL = 7.5, BLOCKS = 14, REACH = 9.6, BASE = -0.6;
const axis = (x) => -0.5 + 0.035 * x * x;
const profile = (y) => { const u = clamp01((y - BASE) / (FULL - BASE)); return [-0.75 - 0.25 * (1 - u), mix(3.1, 0.55, u ** 0.8)]; };
function makeDam(scene) {
  const concrete = cuttable(lit(0xd4d9da, { roughness: 0.75 }), {
    color: "{ float lift = smoothstep(.06, .0, abs(fract(vW.y * 1.25) - .5) - .44) ; diffuseColor.rgb *= (.90 + .14 * vn(vW.xy * 1.7)) * (1. - .16 * step(.94, fract(vW.y * 1.25))); }", discard: "false", key: "concrete",
  });
  const blocks = Array.from({ length: BLOCKS }, (_, i) => {
    const geometry = new THREE.BoxGeometry(1, 1, 1, 1, 8, 1).toNonIndexed();
    const m = new THREE.Mesh(geometry, concrete);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    const a = mix(-REACH, REACH, i / BLOCKS), b = mix(-REACH, REACH, (i + 1) / BLOCKS);
    const foot = Math.max(BASE, Math.min(heightAt(a, axis(a)), heightAt(b, axis(b)), heightAt(a, axis(a) + 1.5), heightAt(b, axis(b) + 1.5)) - 1.1); // rests on the rock
    return { m, foot, base: geometry.attributes.position.array.slice(), x0: mix(-REACH, REACH, i / BLOCKS) + 0.03, x1: mix(-REACH, REACH, (i + 1) / BLOCKS) - 0.03, last: -1 };
  });
  const mouth = [-1.15, 1.15].map((x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.5, 24).rotateX(Math.PI / 2), lit(0x4a5a66)); m.position.set(x, 2.5, 1.42); scene.add(m); return m; });
  const rail = box(0.001, 0.001, 0.001, concrete);
  scene.add(rail);
  // the promise of a dam, before there is one
  const ghostShape = [];
  for (let i = 0; i <= 40; i++) ghostShape.push([mix(-REACH, REACH, i / 40)]);
  const ghostGeo = new THREE.BufferGeometry(), gp = [], gi = [], gu = [];
  ghostShape.forEach(([x], i) => { gp.push(x, Math.max(-0.2, Math.min(FULL, heightAt(x, 0))), axis(x), x, FULL, axis(x)); gu.push(i / 40, 0, i / 40, 1); if (i) gi.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1); });
  ghostGeo.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3));
  ghostGeo.setAttribute("uv", new THREE.Float32BufferAttribute(gu, 2));
  ghostGeo.setIndex(gi);
  const ghostU = { uShow: { value: 0 }, uTime: { value: 0 } };
  const ghost = new THREE.Mesh(ghostGeo, new THREE.ShaderMaterial({
    uniforms: ghostU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vS; varying vec3 vP; void main(){ vS = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float uShow, uTime; varying vec2 vS; varying vec3 vP; void main(){
      float sweep = step(abs(vS.x - .5) * 2., uShow * 1.05); vec2 g = abs(fract(vec2(vP.x * .7, vP.y * .9)) - .5);
      float line = max(smoothstep(.46, .49, g.x), smoothstep(.455, .485, g.y)) * .55, top = smoothstep(${(FULL - 0.22).toFixed(2)}, ${(FULL - 0.12).toFixed(2)}, vP.y);
      gl_FragColor = vec4(1., .70, .26, sweep * min(1., uShow * 2.) * (.20 + .06 * sin(uTime * 2.6) + line * .8 + top)); }`,
  }));
  ghost.renderOrder = 8;
  scene.add(ghost);

  return {
    ghost(show, t) { ghost.visible = show > 0.01; ghostU.uShow.value = show; ghostU.uTime.value = t; },
    set(k) {
      blocks.forEach((b, i) => {
        // the middle starts first, neighbours leapfrog each other, each lift is poured quickly
        const lead = Math.abs(i - (BLOCKS - 1) / 2) / BLOCKS * 0.16 + (i % 2) * 0.045;
        const lifts = 13, raw = clamp01((k - lead) / (1 - 0.125)) * lifts, n = Math.floor(raw);
        const u = k >= 1 ? 1 : Math.min(1, (n + smooth(0.45, 1, raw - n)) / lifts);
        b.m.visible = mix(BASE, FULL, u) > b.foot + 0.02;
        if (!b.m.visible || u === b.last) return;
        b.last = u;
        const pos = b.m.geometry.attributes.position, top = mix(BASE, FULL, u);
        for (let v = 0; v < pos.count; v++) {
          const x = mix(b.x0, b.x1, b.base[v * 3] + 0.5), y = mix(b.foot, top, b.base[v * 3 + 1] + 0.5), [a, c] = profile(y);
          pos.setXYZ(v, x, y, axis(x) + (b.base[v * 3 + 2] < 0 ? a : c));
        }
        pos.needsUpdate = true;
        b.m.geometry.computeVertexNormals();
      });
      mouth.forEach((m) => { m.visible = k > 0.5; });
    },
  };
}

function crane(scene, x, z, height, phase) {
  const g = new THREE.Group(), m = lit(AMBER, { roughness: 0.6 });
  g.add(box(0.24, height, 0.24, m, 0, height / 2, 0));
  const arm = new THREE.Group();
  arm.position.y = height;
  arm.add(box(7.4, 0.18, 0.18, m, 2.3, 0, 0), box(0.7, 0.45, 0.45, lit(0x5b6a75), -1.2, -0.05, 0), box(0.16, 0.9, 0.16, m, 0, 0.4, 0));
  const rope = box(0.05, 1, 0.05, lit(0xe8edf0)), load = box(0.55, 0.4, 0.55, lit(STEEL));
  arm.add(rope, load);
  g.add(arm);
  g.position.set(x, Math.max(0, heightAt(x, z)) - 0.2, z);
  scene.add(shadowed(g));
  return (show, t) => {
    g.visible = show > 0.01;
    g.scale.set(1, Math.max(0.01, show), 1);
    arm.rotation.y = phase + 0.9 * Math.sin(t * 0.55 + phase * 3);
    const reach = 3.6 + 1.6 * Math.sin(t * 0.8 + phase), drop = 1.7 + 0.8 * Math.sin(t * 1.1 + phase * 2);
    rope.position.set(reach, -drop / 2, 0);
    rope.scale.y = drop;
    load.position.set(reach, -drop, 0);
  };
}

function machine(scene, digger) {
  const g = new THREE.Group(), body = lit(AMBER, { roughness: 0.6 }), dark = lit(0x26323c);
  if (digger) {
    g.add(box(0.75, 0.2, 0.9, dark, 0, 0.12, 0), box(0.62, 0.42, 0.66, body, 0, 0.44, 0.05));
    const arm = new THREE.Group();
    arm.position.set(0, 0.5, -0.25);
    const boom = box(0.13, 0.13, 1.1, body, 0, 0.3, -0.5); boom.rotation.x = 0.5;
    const stick = box(0.11, 0.8, 0.11, body, 0, 0.2, -1.05), bucket = box(0.32, 0.24, 0.26, dark, 0, -0.22, -1.0);
    arm.add(boom, stick, bucket);
    g.add(arm);
    g.userData.arm = arm;
  } else g.add(box(0.62, 0.18, 1.3, dark, 0, 0.16, 0), box(0.6, 0.42, 0.85, body, 0, 0.46, 0.2), box(0.56, 0.42, 0.34, lit(STEEL), 0, 0.46, -0.44));
  g.scale.setScalar(0.95);
  scene.add(shadowed(g));
  return g;
}

export function makeWorks(scene, portals) {
  const coffers = [cofferdam(scene, STATE.up), cofferdam(scene, STATE.down)];
  const dam = makeDam(scene);
  const cranes = [crane(scene, -3.6, 5.4, 9.6, 0.5), crane(scene, 3.4, -4.6, 9.8, 2.5)];
  const diggers = [machine(scene, true), machine(scene, true)], trucks = [0, 1, 2].map(() => machine(scene, false));

  // tunnel gate, in a frame on the upstream portal, and the concrete plug behind it
  const at = plan.getPointAt(U_IN), dir = plan.getTangentAt(U_IN), gate = new THREE.Group();
  gate.position.set(at.x - dir.x * 0.62, 0, at.z - dir.z * 0.62);
  gate.rotation.y = Math.atan2(dir.x, dir.z);
  const leaf = new THREE.Group();
  leaf.add(box(2.7, 2.7, 0.18, lit(AMBER, { roughness: 0.55 })), ...[-0.8, 0, 0.8].map((y) => box(2.7, 0.14, 0.3, lit(0xb97a22), 0, y, 0)));
  gate.add(leaf, box(0.24, 5.0, 0.4, lit(0x5b6a75), -1.48, 3.6, 0), box(0.24, 5.0, 0.4, lit(0x5b6a75), 1.48, 3.6, 0), box(3.3, 0.3, 0.5, lit(0x5b6a75), 0, 6.1, 0));
  scene.add(shadowed(gate));
  const plugPoints = Array.from({ length: 9 }, (_, i) => plan.getPointAt(U_IN + 0.02 + 0.1 * (i / 8)).setY(TUNNEL_Y));
  const plug = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(plugPoints), 30, TUNNEL_R * 0.99, 24), cuttable(lit(0xdfe4e6), { key: "plug" }));
  // its cut face
  const faceShape = [];
  for (let i = 0; i <= 24; i++) { const s = U_IN + 0.02 + 0.1 * (i / 24), p = plan.getPointAt(s), d = plan.getTangentAt(s); faceShape.push([p, d]); }
  const fp = [], fi = [];
  faceShape.forEach(([p, d], i) => { for (const o of [-1.24, 1.24]) fp.push(p.x + d.z * o, 2.93, p.z - d.x * o); if (i) fi.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1); });
  const faceGeo = new THREE.BufferGeometry();
  faceGeo.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3));
  faceGeo.setIndex(fi);
  faceGeo.computeVertexNormals();
  const face = new THREE.Mesh(faceGeo, lit(0xe4e8ea, { side: THREE.DoubleSide }));
  scene.add(plug, face);

  // pump line over the lower cofferdam
  const pumpCurve = new THREE.CatmullRomCurve3([[-1.2, 0.15, 5.0], [-1.2, 1.2, 5.3], [-1.2, 3.75, 7.6], [-1.2, 3.75, 9.4], [-1.2, 2.1, 12.2], [-1.2, 1.7, 13.0]].map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const pumpU = { uTime: { value: 0 } };
  const pump = new THREE.Mesh(new THREE.TubeGeometry(pumpCurve, 80, 0.17, 12), new THREE.ShaderMaterial({ uniforms: pumpU,
    vertexShader: "varying vec2 vS; varying vec3 n; void main(){ vS = uv; n = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform float uTime; varying vec2 vS; varying vec3 n; void main(){ float d = fract(vS.x * 7. - uTime * 1.6); gl_FragColor = vec4(mix(vec3(.25,.60,.80), vec3(.9,.98,1.), smoothstep(.5, .95, d)) * (.55 + .5 * normalize(n).y * .5 + .25), 1.); }" }));
  scene.add(pump);
  const pumpBox = shadowed(new THREE.Group());
  pumpBox.add(box(0.9, 0.6, 0.9, lit(AMBER), 0, 0.3, 0));
  pumpBox.position.set(-1.2, 0.1, 4.7);
  scene.add(shadowed(pumpBox));

  return function works(t) {
    coffers.forEach((c) => c(t));
    dam.set(STATE.dam(t));
    dam.ghost(smooth(4.4, 6.6, t) * (1 - smooth(17.2, 18.8, t)) + 0.55 * smooth(74.5, 76, t) * (1 - smooth(81, 82.5, t)), t);
    portals[0].visible = t > 23.2;
    portals[1].visible = t > 27.3;
    portals[0].scale.setScalar(Math.max(0.01, smooth(23.2, 24, t)));
    portals[1].scale.setScalar(Math.max(0.01, smooth(27.3, 28.1, t)));
    const g = STATE.gate(t);
    gate.visible = t > 96;
    gate.scale.y = Math.max(0.01, smooth(96, 98, t));
    leaf.position.y = mix(4.7, 2.75, g);
    const full = STATE.plug(t);
    plug.visible = face.visible = full > 0.02 && STATE.cut(t) < 5;
    plug.scale.y = full; plug.position.y = 1.65 * (1 - full);
    face.position.y = (full - 1) * 1.25;
    const pumping = t > 64 && t < 80;
    pump.visible = pumpBox.visible = pumping;
    pumpU.uTime.value = t;

    const busy = smooth(80.4, 81.6, t) * (1 - smooth(98.5, 100.5, t));
    cranes.forEach((c) => c(busy, t));
    diggers.forEach((d, i) => {
      d.visible = t > 75.5 && t < 101;
      const x = [2.0, -1.7][i], z = [5.2, -5.4][i];
      d.position.set(x, heightAt(x, z), z);
      d.rotation.y = [0.7, 3.6][i] + 0.5 * Math.sin(t * 0.9 + i * 2);
      d.userData.arm.rotation.x = 0.3 * Math.sin(t * 1.9 + i);
    });
    trucks.forEach((d, i) => {
      // back and forth between the dam and the lower cofferdam
      d.visible = t > 77 && t < 101;
      const u = (t * 0.16 + i / 3) % 1, z = 4.4 + 1.6 * Math.sin(u * Math.PI * 2 + i), x = -1.6 + 3.2 * ((i + 0.5) / 3) + 0.25 * Math.cos(u * 6.283);
      d.position.set(x - 0.2, heightAt(x, z), z);
      d.rotation.y = Math.cos(u * Math.PI * 2 + i) > 0 ? Math.PI : 0;
    });
  };
}
