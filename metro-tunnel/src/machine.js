// The tunnel boring machine, its soil stream and its jacks. The cutting face is at x = 0, the tail at x < 0.
import * as THREE from "three";
import { lit, box, openable, patch, merge, seeded, shadowed, AMBER, STEEL, DARK } from "./kit.js";
import { AXIS, SKIN_IN, SKIN_OUT, BUILD, RING, R_IN, SHAFT, FLOOR, STATE, headTurn, face, mix, clamp01, smooth } from "./state.js";

const pipe = (r, x0, x1, material, seg = 56, r2 = r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, x1 - x0, seg, 1, true).rotateZ(-Math.PI / 2), material); m.position.x = (x0 + x1) / 2; return m; };
const plate = (r0, r1, x, material) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 56).rotateY(Math.PI / 2), material); m.position.x = x; return m; };

export function makeMachine(scene) {
  const open = { value: 4 }, jacksOpen = { value: 4 }, uTime = { value: 0 }, uShell = { value: 0 };
  const both = { side: THREE.DoubleSide };
  const skin = patch(lit(0x7f99ab, { roughness: 0.45, metalness: 0.25, ...both }), { uniforms: { uOpen: open, uShell }, head: "uniform float uOpen, uShell;", discard: "vW.z > uOpen", key: "skin", glow: "totalEmissiveRadiance += vec3(.25,.55,.8) * uShell * .55;" });
  const steel = openable(lit(STEEL, both), open, "s"), dark = openable(lit(DARK, both), open, "d"), amber = lit(AMBER, { roughness: 0.55 });
  const strip = patch(lit(0xdce8ef, { roughness: 0.5 }), { uniforms: { uShell }, head: "uniform float uShell;", key: "strip", glow: "totalEmissiveRadiance += vec3(.35,.75,1.) * uShell * .8;" });
  const machine = new THREE.Group(), sections = [0, 1, 2, 3].map(() => { const g = new THREE.Group(); machine.add(g); return g; });
  const [tail, middle, drive, headPart] = sections;

  // ---- shield: two lengths of steel skin, cut open on the section plane
  const strips = [];
  const shield = (g, x0, x1) => {
    g.add(pipe(SKIN_OUT, x0, x1, skin), pipe(SKIN_IN, x0, x1, skin), plate(SKIN_IN, SKIN_OUT, x0, skin), plate(SKIN_IN, SKIN_OUT, x1, skin));
    for (const s of [1, -1]) { const e = box(x1 - x0, SKIN_OUT - SKIN_IN + 0.06, 0.05, strip, (x0 + x1) / 2, (s * (SKIN_IN + SKIN_OUT)) / 2, 0.02); g.add(e); strips.push(e); }
  };
  shield(tail, -9.3, -5.0);
  shield(middle, -4.96, -0.62);
  middle.add(plate(0.5, SKIN_IN, -2.6, steel), plate(0.5, SKIN_IN, -2.42, dark), plate(2.62, SKIN_IN, -4.6, steel), plate(2.62, SKIN_IN, -4.1, steel), pipe(2.62, -4.6, -4.1, steel));

  // ---- drive behind the bulkhead
  drive.add(pipe(1.75, -3.5, -2.62, openable(lit(AMBER, { roughness: 0.55, ...both }), open, "a")), plate(0.7, 1.75, -3.5, steel));
  const motors = new THREE.Group();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; const m = pipe(0.27, -4.0, -3.5, dark, 14); m.position.y = 1.3 * Math.sin(a); m.position.z = 1.3 * Math.cos(a); const e = plate(0, 0.27, -4.0, steel); e.position.y = m.position.y; e.position.z = m.position.z; motors.add(m, e); }
  drive.add(motors);

  // ---- cutterhead
  const head = new THREE.Group();
  headPart.add(head);
  const disc = lit(0x80593a, { roughness: 1, ...both }), rim = lit(0xd99432, { roughness: 0.55, ...both }), tooth = lit(0xdfe6ea, { roughness: 0.35, metalness: 0.3 });
  head.add(plate(0, 3.35, -0.52, disc), pipe(3.55, -0.62, -0.08, rim), pipe(3.2, -0.62, -0.08, rim), plate(3.2, 3.55, -0.08, rim), plate(3.2, 3.55, -0.62, rim));
  const teeth = [];
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Group();
    spoke.rotation.x = (i * Math.PI) / 3;
    spoke.add(box(0.44, 2.9, 0.62, amber, -0.26, 1.85, 0));
    head.add(spoke);
    for (let k = 0; k < 6; k++) for (const z of [-0.33, 0.33]) teeth.push([0.0, 0.75 + k * 0.46, z, (i * Math.PI) / 3]);
    // plates between the spokes leave the openings the soil goes through
    const g = new THREE.Shape(), a0 = 0.30, a1 = 0.75;
    g.absarc(0, 0, 3.2, a0, a1); g.absarc(0, 0, 1.5, a1, a0, true);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(g, { depth: 0.26, bevelEnabled: false, curveSegments: 10 }).rotateY(Math.PI / 2), rim);
    m.position.x = -0.42; m.rotation.x = (i * Math.PI) / 3;
    head.add(m);
  }
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.75, 24).rotateZ(-Math.PI / 2), amber); cone.position.x = 0.12;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.5, 28).rotateZ(Math.PI / 2), amber); hub.position.x = -0.24;
  head.add(cone, hub);
  const bits = new THREE.InstancedMesh(new THREE.ConeGeometry(0.11, 0.34, 6).rotateZ(-Math.PI / 2), tooth, teeth.length), m4 = new THREE.Matrix4();
  teeth.forEach(([x, r, z, a], i) => bits.setMatrixAt(i, new THREE.Matrix4().makeRotationX(a).multiply(m4.makeTranslation(x + 0.1, r, z))));
  head.add(bits);

  // ---- working chamber full of soil, and the screw that empties it
  const muck = patch(lit(0xffffff, { roughness: 1, ...both }), { uniforms: { uTime }, key: "muck", discard: "vW.z > .01",
    head: "uniform float uTime;", color: "{ vec2 p = vec2(vW.x * 1.6 + uTime * .5, vW.y * 1.6 + uTime * .55); diffuseColor.rgb = mix(vec3(.20,.115,.060), vec3(.38,.235,.130), vn(p) * .6 + vn(p * 3.) * .4); }" });
  const chamber = new THREE.Group();
  chamber.add(box(1.7, SKIN_IN * 2 - 0.04, 0.02, muck, -1.55, 0, 0));
  middle.add(chamber);
  const from = new THREE.Vector3(-1.75, -2.75, 0), to = new THREE.Vector3(-8.9, 0.42, 0), len = from.distanceTo(to), screw = new THREE.Group();
  screw.position.copy(from);
  screw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  // the back half of its tube
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, len, 28, 1, true, Math.PI / 2, Math.PI), lit(0x8ea2b0, both));
  tube.position.y = len / 2;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, len, 10), amber); shaft.position.y = len / 2;
  const blade = (() => {
    const p = [], ix = [], T = 13, S = 26 * T;
    for (let i = 0; i <= S; i++) { const a = (i / 26) * Math.PI * 2, y = (i / S) * len; p.push(0.1 * Math.cos(a), y, 0.1 * Math.sin(a), 0.55 * Math.cos(a), y, 0.55 * Math.sin(a)); if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    return new THREE.Mesh(g, lit(AMBER, both));
  })();
  const spin = new THREE.Group(); spin.add(shaft, blade);
  screw.add(tube, spin);
  drive.add(screw);

  // ---- jacks: they stand on the shield and press on the last ring
  const JACKS = 16, HOME = -BUILD + 0.25, jacks = new THREE.Group();
  const body = openable(lit(0xb9c7d0, { roughness: 0.4, ...both }), jacksOpen, "jb"), rod = openable(lit(AMBER, { roughness: 0.4, ...both }), jacksOpen, "jr");
  const bodies = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.2, 1.5, 16).rotateZ(Math.PI / 2), body, JACKS);
  const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.125, 0.125, 1, 12).rotateZ(Math.PI / 2).translate(-0.5, 0, 0), rod, JACKS);
  const shoes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.34, 0.8), rod, JACKS);
  const at = Array.from({ length: JACKS }, (_, i) => ((i + 0.5) / JACKS) * Math.PI * 2);
  for (const m of [bodies, rods, shoes]) { m.frustumCulled = false; jacks.add(m); }
  at.forEach((a, i) => bodies.setMatrixAt(i, m4.makeTranslation(-5.3, 3.12 * Math.sin(a), 3.12 * Math.cos(a))));
  tail.add(jacks);

  // ---- erector: a turning collar with one telescopic arm
  const erector = new THREE.Group(), ex = -BUILD - RING / 2;
  const collar = new THREE.Group();
  collar.add(pipe(1.42, -0.34, 0.34, amber, 40), pipe(1.12, -0.34, 0.34, amber, 40), plate(1.12, 1.42, -0.34, lit(AMBER, both)), plate(1.12, 1.42, 0.34, lit(AMBER, both)));
  const sleeve = box(0.5, 0.75, 0.62, amber, 0, 1.5, 0), ram = box(0.3, 1, 0.36, lit(0xe9eef1), 0, 2, 0), pad = box(1.0, 0.16, 1.1, amber, 0, 2.9, 0);
  collar.add(sleeve, ram, pad);
  erector.add(collar, box(3.0, 0.2, 0.2, steel, 1.9, 0.98, -0.8), box(3.0, 0.2, 0.2, steel, 1.9, -0.98, -0.8));
  erector.position.x = ex;
  tail.add(erector);

  // slings to the crane while a part hangs
  const slings = [-7.2, -2.8, -3.2, -0.3].map((x, i) => { const m = box(0.09, 1, 0.09, lit(0xdfe6ea)); m.position.x = x; machine.add(m); return m; });
  shadowed(machine);
  chamber.children[0].castShadow = chamber.children[0].receiveShadow = false;
  scene.add(machine);
  machine.position.y = AXIS;

  // ---- belt: out along the tunnel, then up the shaft
  const LIFT = SHAFT[0] + 3, BY = -0.42, belt = new THREE.Group();
  const rubber = patch(lit(0x36444f), { uniforms: { uTime }, head: "uniform float uTime;", key: "belt", color: "diffuseColor.rgb *= 1. + .5 * step(.82, fract((vW.x + vW.y) * .7 + uTime * 1.5));" });
  const run = box(1, 0.14, 1.15, rubber), side = box(1, 0.2, 0.1, lit(0x8397a5)), side2 = side.clone(), up = box(0.16, 20, 1.15, rubber, LIFT, AXIS + BY + 10, -1.5);
  side.position.z = 0.6; side2.position.z = -0.6;
  belt.add(run, side, side2, up, box(4.4, 0.16, 1.15, rubber, LIFT - 2.0, AXIS + BY + 20, -1.5));
  const pile = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.2, 18, 4), lit(0x71492b, { flatShading: true, roughness: 1 }));
  pile.position.set(LIFT - 5.4, 1.6, -2.4);
  belt.add(pile);
  scene.add(shadowed(belt));

  // ---- soil lumps on their way: face, chamber, screw, belt
  const LUMPS = 520, rnd = seeded(9), lump = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 0), lit(0xffffff, { flatShading: true, roughness: 1 }), LUMPS), col = new THREE.Color();
  const seeds = Array.from({ length: LUMPS }, (_, i) => { lump.setColorAt(i, col.setRGB(0.20 + 0.09 * rnd(), 0.122 + 0.055 * rnd(), 0.068 + 0.03 * rnd())); return [rnd(), rnd(), rnd(), rnd(), 0.6 + 0.8 * rnd()]; });
  lump.frustumCulled = false; lump.castShadow = true;
  scene.add(lump);
  const q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), eul = new THREE.Euler();

  // cut-open parts must not shade what the cut shows
  let solid = null;
  const skins = [];
  machine.traverse((o) => { if (o.isMesh && [skin, steel, dark].includes(o.material)) skins.push(o); });
  return {
    set(t, s, arm) {
      const x = face(t), run0 = STATE.dig(t);
      open.value = STATE.machineOpen(t);
      jacksOpen.value = STATE.jacksOpen(t);
      uTime.value = s;
      const closed = open.value > 3.7;
      if (closed !== solid) { solid = closed; skins.forEach((m) => (m.castShadow = closed)); }
      uShell.value = smooth(49.6, 50.6, t) * (1 - smooth(54.6, 55.8, t)) * (0.75 + 0.25 * Math.sin(s * 3));
      chamber.visible = open.value < 0.6 && t < 97;
      strips.forEach((e) => (e.visible = open.value < 0.1));
      machine.position.x = x;
      sections.forEach((g, i) => {
        const k = STATE.part(t, i);
        g.visible = k < 0.985;
        g.position.y = 25 * k;
        const y0 = 25 * k + [SKIN_OUT, SKIN_OUT, 1.7, 3.5][i], top = 10.9 - AXIS;
        slings[i].visible = k > 0.004 && k < 0.985 && y0 < top; slings[i].scale.y = Math.max(0.1, top - y0); slings[i].position.y = (top + y0) / 2;
        g.position.x = i === 3 && t < 40 ? 1.6 * smooth(0, 0.12, k) : 0;
      });
      head.rotation.x = -headTurn(t) * 1.15;
      spin.rotation.y = -s * 2.6 * run0;
      // jacks
      const d = STATE.jacks(t);
      at.forEach((a, i) => {
        const y = 3.12 * Math.sin(a), z = 3.12 * Math.cos(a);
        rods.setMatrixAt(i, m4.makeScale(Math.max(0.05, d + 0.45), 1, 1).setPosition(HOME + 0.45, y, z));
        shoes.setMatrixAt(i, m4.makeRotationX(Math.PI / 2 - a).setPosition(HOME - d + 0.08, y, z));
      });
      rods.instanceMatrix.needsUpdate = shoes.instanceMatrix.needsUpdate = true;
      rod.emissive.setHex(0xf0a93c); rod.emissiveIntensity = 0.55 * STATE.push(t);
      // arm: local up is angle 90
      collar.rotation.x = Math.PI / 2 - (arm.angle * Math.PI) / 180;
      collar.position.x = clamp01(arm.slide > 0 ? 1 : 0) * arm.slide;
      const tip = R_IN + arm.reach - 0.1;
      pad.position.y = tip; ram.position.y = (tip + 1.5) / 2; ram.scale.y = Math.max(0.1, tip - 1.5);
      // belt
      const end = x - 8.6, live = t > 33.4 || t < 17 ? 1 - smooth(97.2, 98.4, t) : 0;
      belt.visible = live > 0.01 && end > LIFT + 1;
      const w = Math.max(1, end - LIFT);
      for (const m of [run, side, side2]) { m.scale.x = w; m.position.x = (end + LIFT) / 2; }
      run.position.y = AXIS + BY; side.position.y = side2.position.y = AXIS + BY + 0.06;
      // lumps: distance along the way, in metres; each keeps its own place in the stream
      const screwLen = len, S1 = 2.6, S2 = S1 + screwLen, S3 = S2 + w, S4 = S3 + 20, S5 = S4 + 3.6, SPEED = 2.6;
      const total = 62 + 24; // a fixed period, so a lump never jumps when the tunnel grows
      lump.visible = live > 0.01;
      seeds.forEach(([a, b, c, e, size], i) => {
        const u = ((i / LUMPS) * total + s * SPEED) % total;
        let px, py, pz, k = 1;
        if (u < S1) { // from the face through the openings, down to the screw
          const v = u / S1, r = 3.1 * Math.sqrt(b), th = Math.PI + (c - 0.5) * Math.PI * 1.0 + Math.PI * 0, y0 = r * Math.cos(th * 2), z0 = -Math.abs(r * Math.sin(th * 2));
          px = x + mix(0.35, -1.75, smooth(0, 0.75, v)); py = mix(y0, -2.6, smooth(0.35, 1, v)); pz = mix(z0 * 0.9, 0.12, smooth(0.3, 1, v)); k = smooth(0, 0.12, v) * run0;
        } else if (u < S2) { const v = (u - S1) / screwLen; px = x + mix(from.x, to.x, v); py = mix(from.y, to.y, v) - 0.12 + (b - 0.5) * 0.5; pz = 0.05 + 0.32 * c; k = open.value < 1 ? 0.9 : 0;
        } else if (u < S3) { px = end - (u - S2); py = BY + 0.16 + 0.2 * b; pz = (c - 0.5) * 0.8;
        } else if (u < S4) { px = LIFT + 0.25; py = BY + (u - S3); pz = -1.5 + (c - 0.5) * 0.8;
        } else if (u < S5) { px = LIFT - (u - S4); py = BY + 20.25; pz = -1.5 + (c - 0.5) * 0.8;
        } else { px = LIFT - 4 - e * 0.8; py = BY + 20.2 - (u - S5) ** 2 * 2.5; pz = -1.6 + (c - 0.5); k = py > -AXIS + 2 ? 1 : 0; }
        eul.set(a * 6 + u * 0.3 * (u < S1 ? 1 : 0), b * 6, c * 6);
        m4.compose(pos.set(px, AXIS + py, pz), q.setFromEuler(eul), scl.setScalar(Math.max(0.0001, k * size * live)));
        lump.setMatrixAt(i, m4);
      });
      lump.instanceMatrix.needsUpdate = true;
    },
  };
}
