// The one section through the city: soil, street level, the entry shaft and the station box.
import * as THREE from "three";
import { patch, lit, box } from "./kit.js";
import { AXIS, BORE, SHAFT, STATION, FLOOR, STATE, face, mix } from "./state.js";

export const U = { uFace: { value: 0 }, uShaft: { value: 0 }, uStation: { value: 0 }, uSoil: { value: 0 }, uRoof: { value: 0 } };
const f = (v) => v.toFixed(2);
const HEAD = `uniform float uFace, uShaft, uStation, uSoil, uRoof;
  bool inX(float x, float a, float b){ return x > a && x < b; }
  vec3 soil(vec2 p){
    float wave = vn(p * vec2(.10, .3)) * 2.4 + vn(p * vec2(.5, .9)) * .5, y = p.y + wave;
    vec3 c = vec3(.215,.132,.075);
    c = mix(c, vec3(.160,.095,.053), smoothstep(-6.2, -6.6, y));
    c = mix(c, vec3(.190,.116,.066), smoothstep(-13.4, -13.9, y));
    c = mix(c, vec3(.125,.074,.043), smoothstep(-20.2, -20.8, y));
    c *= .80 + .26 * vn(p * 1.7) + .16 * vn(p * 6.5);
    float band = abs(fract(y * .55) - .5); c *= 1. - .10 * smoothstep(.44, .5, band);
    vec2 g = p * 1.15, i = floor(g), q = fract(g) - .5 - (vec2(h21(i), h21(i + 7.)) - .5) * .5; // stones
    float r = .08 + .14 * h21(i + 3.); float stone = step(.80, h21(i + 11.)) * (1. - smoothstep(r - .03, r, length(q * vec2(1., 1.4))));
    return mix(c, vec3(.27,.21,.155) * (.8 + .5 * h21(i)), stone * .75);
  }`;
const inShaft = `(inX(vW.x, ${f(SHAFT[0])}, ${f(SHAFT[1])}) && vW.y > uShaft)`;
const inStation = `(inX(vW.x, ${f(STATION[0])}, ${f(STATION[1])}) && vW.y > uStation)`;
const inBore = `(length(vec2(vW.y - (${f(AXIS)}), vW.z)) < ${f(BORE)} && inX(vW.x, ${f(SHAFT[1] - 0.1)}, uFace))`;
// concrete walls and slabs of a pit, where the section cuts them
const lined = (a, b, floor) => `(vW.y > ${floor} - .8 && ${floor} < -.05 && inX(vW.x, ${f(a - 0.7)}, ${f(b + 0.7)}))`;

export function makeGround(scene) {
  const lined2 = `if (${lined(...SHAFT, "uShaft")} || ${lined(...STATION, "uStation")}) { diffuseColor.rgb = vec3(.50,.53,.55) * (.86 + .2 * vn(vW.xy * 2.)); }`;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(190, 46), patch(lit(0xffffff, { roughness: 1 }), {
    uniforms: U, head: HEAD, key: "face",
    discard: `${inShaft} || ${inStation} && !(uRoof > 0. && vW.y > -.7 && vW.x < mix(${f(STATION[0])}, ${f(STATION[1])}, uRoof)) || ${inBore}`,
    color: `diffuseColor.rgb = soil(vW.xy);
      ${lined2}
      if (${inStation}) diffuseColor.rgb = vec3(.50,.53,.55);
      else if (vW.y > -.55) diffuseColor.rgb = vW.y > -.16 ? vec3(.30,.33,.36) : vec3(.23,.20,.17) * (.7 + .6 * vn(vW.xy * 9.));
      float ring = length(vec2(vW.y - (${f(AXIS)}), 0.)); if (inX(vW.x, ${f(SHAFT[1])}, uFace) && ring < ${f(BORE + 0.12)}) diffuseColor.rgb *= .55;`,
  }));
  front.position.set(12, -23, 0);
  front.receiveShadow = true;
  // street level: a paved strip with trees over the tunnel, then the road, then the houses
  const top = new THREE.Mesh(new THREE.PlaneGeometry(260, 140).rotateX(-Math.PI / 2), patch(lit(0xffffff, { roughness: 0.95 }), {
    uniforms: U, head: HEAD, key: "street",
    discard: `vW.z > -5. && (${inShaft.replace("vW.y > uShaft", "uShaft < -.05")} || inX(vW.x, ${f(STATION[0])}, ${f(STATION[1])}) && uStation < -.05 && !(vW.x < mix(${f(STATION[0])}, ${f(STATION[1])}, uRoof)))`,
    color: `{ float z = -vW.z, x = vW.x; vec3 c = vec3(.40,.42,.43) * (.92 + .1 * vn(vW.xz * 3.));
      vec2 t = abs(fract(vW.xz * vec2(.8, .8)) - .5); c *= 1. - .16 * smoothstep(.46, .49, max(t.x, t.y));
      if (z > 5.2 && z < 11.8) { c = vec3(.075,.088,.105) * (.9 + .2 * vn(vW.xz * 4.)); if (abs(z - 8.5) < .09 && fract(x / 4.) < .5) c = vec3(.78); if (abs(z - 5.5) < .06 || abs(z - 11.5) < .06) c = vec3(.6); }
      else if (z > 5. && z < 12.) c = vec3(.52);
      else if (z > 14.6) c = vec3(.16,.19,.20);
      diffuseColor.rgb = c; }`,
  }));
  top.position.set(12, 0, -70);
  top.receiveShadow = true;
  // the bored hole, before concrete covers it
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(BORE, BORE, 90, 48, 1, true).rotateZ(Math.PI / 2), patch(lit(0xffffff, { side: THREE.BackSide, roughness: 1 }), {
    uniforms: U, head: HEAD, key: "hole", discard: `vW.z > 0. || !inX(vW.x, ${f(SHAFT[1])}, min(uFace, ${f(STATION[0])}))`, color: "diffuseColor.rgb = soil(vec2(vW.x, vW.z * 2. - 9.)) * .62;",
  }));
  hole.position.set(10, AXIS, 0);
  scene.add(front, top, hole);

  const pit = ([a, b], depthU, depth, z1, name) => {
    const g = new THREE.Group(), w = b - a;
    const wall = patch(lit(0xffffff, { side: THREE.DoubleSide, roughness: 0.9 }), {
      uniforms: { ...U, uDepth: depthU }, head: `uniform float uDepth; ${HEAD}`, key: `pit-${name}`,
      discard: `vW.y < uDepth || (vW.x > ${f(name === "shaft" ? b - 0.3 : a - 0.3)} && vW.x < ${f(name === "shaft" ? b + 0.3 : a + 0.3)} && length(vec2(vW.y - (${f(AXIS)}), vW.z)) < ${f(BORE)} && uFace > ${f(name === "shaft" ? b : a)})`,
      color: "{ float j = abs(fract((abs(vW.x) + abs(vW.z)) / 3.) - .5); diffuseColor.rgb = vec3(.36,.39,.42) * (.86 + .22 * vn(vec2(vW.x + vW.z, vW.y) * .9)) * (1. - .28 * smoothstep(.475, .49, j)); }",
    });
    const plane = (pw, ph, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), wall); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; g.add(m); };
    const h = -depth;
    if (z1 < -5) { plane(w, 2.6, (a + b) / 2, -1.3, -5, 0); plane(w, h - 2.6, (a + b) / 2, -2.6 - (h - 2.6) / 2, z1, 0); const lid = box(w, 0.1, -z1 - 5, lit(0x59636c), (a + b) / 2, -2.6, (z1 - 5) / 2); g.add(lid); g.userData.lid = lid; }
    else plane(w, h, (a + b) / 2, -h / 2, z1, 0);
    plane(-z1, h, a, -h / 2, z1 / 2, Math.PI / 2);
    plane(-z1, h, b, -h / 2, z1 / 2, Math.PI / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, -z1).rotateX(-Math.PI / 2), patch(lit(0xffffff, { roughness: 1 }), { uniforms: U, head: HEAD, key: "pitfloor", color: "diffuseColor.rgb = vec3(.30,.32,.34) * (.8 + .3 * vn(vW.xz * 1.5));" }));
    floor.position.set((a + b) / 2, 0, z1 / 2);
    floor.receiveShadow = true;
    g.add(floor);
    scene.add(g);
    return (y) => { g.visible = y < -0.05; floor.position.y = y; if (g.userData.lid) g.userData.lid.visible = y < -2.7; };
  };
  const shaft = pit(SHAFT, U.uShaft, FLOOR, -5, "shaft"), station = pit(STATION, U.uStation, FLOOR, -12, "station");

  return (t) => {
    U.uFace.value = face(t);
    shaft((U.uShaft.value = FLOOR * STATE.shaft(t)));
    station((U.uStation.value = FLOOR * STATE.station(t)));
    U.uRoof.value = STATE.fit(t);
  };
}
