// The table, the glass, the tea and the leaves. Units: the glass has an outer radius of 1.
import * as THREE from "three";

export const FLOOR = 0.17;   // top of the glass base, where the leaves lie
export const LEVEL = 1.78;   // mean height of the tea
export const INNER = 0.93;
export const surfaceY = (r) => LEVEL + 0.13 * ((r / INNER) ** 2 - 0.5); // the spinning surface dips in the middle

// One soft studio for every reflective surface: a window on the left, a panel overhead.
const STUDIO = `
  float soft(float x, float a, float b, float e){ return smoothstep(a - e, a + e, x) * (1. - smoothstep(b - e, b + e, x)); }
  vec3 studio(vec3 d){
    vec3 c = mix(vec3(.010,.026,.060), vec3(.040,.085,.16), smoothstep(-.3, 1., d.y));
    float az = atan(d.x, d.z);
    c += vec3(1.,.93,.82) * 1.5 * soft(az, -1.25, -.72, .10) * soft(d.y, -.15, .72, .12);
    c += vec3(.55,.75,1.) * .8 * soft(az, 1.15, 1.42, .06) * soft(d.y, -.3, .7, .15);
    c += vec3(1.,.95,.88) * .9 * soft(d.x, -.55, .10, .14) * soft(d.z, -.75, -.25, .14) * step(0., d.y);
    return c;
  }`;
const VERT = `varying vec3 w, n, l; void main(){ l = position; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; n = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * q; }`;
export const OUT = "\n#include <colorspace_fragment>\n";
export const shader = (uniforms, fragmentShader, extra = {}) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: `varying vec3 w, n, l; ${STUDIO} ${fragmentShader}`, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...extra });

export const v2 = (points) => points.map(([x, y]) => new THREE.Vector2(x, y));
const GLASS = [[0, 0.02], [0.8, 0.02], [0.9, 0.05], [0.96, 0.12], [0.985, 0.24], [1, 0.6], [1, 2.4], [0.985, 2.44], [0.955, 2.44], [0.94, 2.4],
  [INNER, 0.6], [0.915, 0.32], [0.87, 0.21], [0.78, FLOOR], [0, FLOOR]];
const TEA = [[0, FLOOR], [0.78, FLOOR], [0.87, 0.21], [0.915, 0.32], [INNER, 0.6], [INNER, surfaceY(INNER)]];
const FRONT = [-Math.PI / 2, Math.PI];
const BACK = [Math.PI / 2, Math.PI];
const lathe = (points, [start, span], material) => new THREE.Mesh(new THREE.LatheGeometry(v2(points), 72, start, span), material);
const face = (points, material) => new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(v2(points))), material);

export function makeTable(scene) {
  const table = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), shader({}, `
    float grain(vec2 s){ return fract(sin(dot(s, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ float r = length(w.xz);
      vec3 c = mix(vec3(.0085,.026,.066), vec3(.0022,.0066,.019), smoothstep(1., 10., length(w.xz - vec2(-.6,-.4))));
      c += vec3(.36,.15,.030) * .05 * exp(-pow(max(0., r - 1.5), 1.3) * 1.5);
      c *= 1. - .62 * exp(-pow(max(0., length(w.xz - vec2(.28,.20)) - 1.32) * 3.2, 1.4));
      gl_FragColor = vec4(c, 1.); ${OUT} gl_FragColor.rgb += (grain(gl_FragCoord.xy) - .5) / 140.; }`, { transparent: false, depthWrite: true }));
  table.rotation.x = -Math.PI / 2;
  table.position.y = -0.16;
  const saucer = new THREE.Mesh(new THREE.LatheGeometry(v2([[0, 0], [0.98, 0], [1.08, 0.015], [1.3, 0.07], [1.52, 0.15], [1.545, 0.15], [1.54, 0.12], [1.3, 0.01], [1.05, -0.1], [0.9, -0.15], [0, -0.15]]), 128),
    shader({}, `void main(){ vec3 N = normalize(n); vec3 v = normalize(cameraPosition - w); if (dot(N, v) < 0.) N = -N;
      float r = length(l.xz); float lit = .35 + .65 * max(0., dot(N, normalize(vec3(-.5,.75,.45))));
      vec3 c = mix(vec3(.014,.044,.100), vec3(.026,.070,.145), smoothstep(1., 1.5, r)) * lit;
      c = mix(c, vec3(.62,.34,.10) * lit, smoothstep(1.485, 1.497, r));
      c += vec3(.55,.23,.04) * .42 * exp(-max(0., r - .98) * 7.) * mix(.22, 1., smoothstep(.94, 1.04, r));
      c *= 1. - .35 * exp(-abs(r - 1.) * 14.);
      float f = .04 + .5 * pow(1. - max(0., dot(N, v)), 4.);
      gl_FragColor = vec4(c + studio(reflect(-v, N)) * f, 1.); ${OUT} }`, { transparent: false, depthWrite: true }));
  scene.add(table, saucer);
}

export function makeGlass(scene) {
  const u = { uCut: { value: 0 }, uTurn: { value: 0 }, uSide: { value: 0 }, uLayer: { value: 0 }, uTime: { value: 0 } };

  // light comes up through the base, so the leaves read as dark shapes from above
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.8, 96), shader(u, `uniform float uSide, uLayer; void main(){ float r = length(l.xy) / .8;
      vec3 c = mix(vec3(1.,.50,.085), vec3(.42,.115,.012), smoothstep(.05, 1., r));
      c = mix(c, vec3(.34,.125,.022) * (1.3 - .75 * r), uSide);
      c += vec3(.75,.34,.06) * uLayer * .30 * smoothstep(.2, 1., r);
      gl_FragColor = vec4(c, 1.); ${OUT} }`, { transparent: false, depthWrite: true }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR + 0.002;

  const teaWall = (front) => shader(u, `uniform float uCut, uSide; void main(){ float h = l.y / ${LEVEL.toFixed(2)};
      vec3 v = normalize(cameraPosition - w); float k = abs(dot(normalize(n), v));
      vec3 c = mix(vec3(.62,.21,.022), vec3(.30,.078,.009), h) * (.55 + .6 * k);
      gl_FragColor = vec4(c, ${front ? ".55 * (1. - uCut)" : "mix(.55, .72, uSide)"}); ${OUT} }`);
  const back = lathe(TEA, BACK, teaWall(false));
  const frontTea = lathe(TEA, FRONT, teaWall(true));

  const rim = [];
  for (let i = 0; i <= 24; i++) { const x = INNER * (1 - i / 12); rim.push([x, surfaceY(Math.abs(x))]); }
  const cut = face([...TEA.slice(1), ...rim, ...TEA.slice(1, -1).reverse().map(([x, y]) => [-x, y])], shader(u, `uniform float uCut, uLayer; void main(){
      float x = abs(l.x) / ${INNER}; float h = (l.y - ${FLOOR}) / 1.6;
      vec3 c = mix(vec3(.72,.27,.032), vec3(.27,.070,.008), smoothstep(0., .9, h)) * (1.12 - .45 * x * x);
      float layer = exp(-pow((l.y - ${FLOOR}) / .16, 2.));
      c += vec3(.85,.42,.09) * layer * uLayer * .55;
      gl_FragColor = vec4(c, uCut * mix(.46, .66, layer * uLayer)); ${OUT} }`));

  // the surface: thin amber, reflections, and faint streaks that show how fast the tea turns
  const top = (front) => lathe(Array.from({ length: 25 }, (_, i) => [INNER * i / 24, surfaceY(INNER * i / 24)]), front ? FRONT : BACK, shader(u, `uniform float uTurn, uCut, uSide;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main(){ float r = length(l.xz) / ${INNER}; float a = atan(-l.z, l.x) - uTurn;
        vec2 q = vec2(cos(a - r * 2.6), sin(a - r * 2.6));
        float s = noise(vec2(r * 17., 0.) + q * 1.7) * .65 + noise(vec2(r * 34., 9.) + q * 2.6) * .35;
        float g = noise(vec2(r * 17. + .35, 0.) + q * 1.7) * .65 + noise(vec2(r * 34. + .5, 9.) + q * 2.6) * .35 - s;
        vec3 N = normalize(vec3(l.x, 0., l.z) * (-.30 + g * .42) + vec3(0., 1., 0.));
        vec3 v = normalize(cameraPosition - w); float f = .025 + .97 * pow(1. - max(0., dot(N, v)), 5.);
        float streak = smoothstep(.56, .82, s) * smoothstep(.10, .35, r) * (1. - smoothstep(.93, 1., r));
        vec3 c = vec3(.50,.15,.014); float alpha = .16 + .08 * r;
        vec3 add = studio(reflect(-v, N)) * f * vec3(2.2, 1.7, 1.1) + vec3(1.,.70,.32) * streak * .20 + vec3(.9,.5,.16) * smoothstep(.965, .985, r) * .35;
        float o = ${front ? "1. - uCut" : "1."};
        gl_FragColor = vec4((c * alpha + add) / max(alpha, .16 + streak * .2 + f), max(alpha, .16 + streak * .2 + f) * o); ${OUT} }`));

  const wall = (front) => shader(u, `uniform float uCut; void main(){ vec3 N = normalize(n); vec3 v = normalize(cameraPosition - w); if (dot(N, v) < 0.) N = -N;
      float f = .04 + .96 * pow(1. - max(0., dot(N, v)), 3.2); vec3 e = studio(reflect(-v, N));
      float glint = max(max(e.r, e.g), e.b);
      vec3 c = e + vec3(.32,.50,.66) * f;
      float a = clamp(.02 + f * .55 + glint * .20, 0., .9) * ${front ? "(1. - uCut * .93)" : "1."};
      gl_FragColor = vec4(c, a); ${OUT} }`);
  const backGlass = lathe(GLASS, BACK, wall(false));
  const frontGlass = lathe(GLASS, FRONT, wall(true));
  const edgeMat = shader(u, `uniform float uCut; void main(){ gl_FragColor = vec4(vec3(.42,.62,.78), uCut * .62); ${OUT} }`);
  const edge = face([...GLASS, ...GLASS.slice(1, -1).reverse().map(([x, y]) => [-x, y])], edgeMat);

  [[backGlass, 1], [back, 2], [top(false), 3], [cut, 5], [edge, 6], [frontTea, 2], [top(true), 3], [frontGlass, 14]].forEach(([m, o]) => { m.renderOrder = o; scene.add(m); });
  scene.add(floor);
  return u;
}

// Leaves: where each one starts and where it ends up. scene.js moves them between the two.
export const LEAVES = 84;
export function makeLeaves(scene) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.bezierCurveTo(-0.25, 0.24, 0.2, 0.22, 0.5, 0);
  shape.bezierCurveTo(0.2, -0.2, -0.25, -0.24, -0.5, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false, curveSegments: 8 });
  geometry.rotateX(-Math.PI / 2);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.55 * p.getX(i) ** 2 + 0.9 * p.getZ(i) ** 2); // curled
  geometry.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }), LEAVES);
  mesh.frustumCulled = false;
  const info = [];
  const color = new THREE.Color();
  for (let i = 0; i < LEAVES; i++) {
    const q = (i + 0.5) / LEAVES;
    info.push({
      r0: Math.sqrt(0.05 ** 2 + q * (0.76 ** 2 - 0.05 ** 2)) + (rnd() - 0.5) * 0.05,
      r1: 0.27 * Math.sqrt(q), angle: i * 2.39996 + rnd() * 0.5, drift: (rnd() - 0.5) * 0.1,
      size: 0.10 + 0.075 * rnd(), wide: 0.8 + 0.5 * rnd(), turn: rnd() * 6.283, tilt: (rnd() - 0.5) * 0.7, phase: rnd() * 6.283,
      pile: 0.085 * (1 - Math.sqrt(q)) + 0.02 * rnd(),
    });
    mesh.setColorAt(i, color.setHSL(0.075 + 0.05 * rnd(), 0.55, 0.018 + 0.03 * rnd()));
  }
  scene.add(mesh);
  return { mesh, info };
}
