// Shared look: palette, light, materials, sky, water and the flowing "power" line.
import * as THREE from "three";

export const C = {
  ink: 0x050f1c, navy: 0x0a2036, petrol: 0x14505f, haze: 0x1c5563,
  steel: 0xb7c4cd, steelMid: 0x74858f, steelDark: 0x354653, jacket: 0x5f7480,
  north: 0x1d8492, south: 0xe4eaec, copper: 0xa3573a, seabed: 0x0f3040, land: 0x123440,
  amber: 0xf0ac4a, amberHi: 0xffdf9e,
};

export const std = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.46, metalness: 0.3, ...extra });
export const flat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra });
export const box = (w, h, d, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
};
export const curveOf = (points, tension = 0.5) =>
  new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "catmullrom", tension);

// A dark, soft studio: petrol gradient with two large panels, used for reflections only.
export function studio(renderer) {
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 p; void main(){ float h = normalize(p).y; gl_FragColor = vec4(mix(vec3(.02,.055,.08), vec3(.16,.27,.33), smoothstep(-.6,.9,h)), 1.); }",
  })));
  const panel = (w, h, color, power, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(34, 22, 0xfff3e4, 5.5, [18, 30, 22]);
  panel(26, 34, 0x9fd4e4, 2.6, [-34, 8, -14]);
  panel(30, 14, 0xeaf4ff, 3.2, [6, 26, -32]);
  return new THREE.PMREMGenerator(renderer).fromScene(scene, 0.03).texture;
}

const SKY = `
  vec3 skyColor(vec3 d) {
    float h = clamp(d.y, 0., 1.);
    vec3 c = mix(vec3(.016,.072,.098), vec3(.0062,.026,.052), smoothstep(0., .30, h));
    c = mix(c, vec3(.0020,.0068,.0165), smoothstep(.22, .95, h));
    float glow = max(0., dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(-.45, 0., -.9))));
    return c + vec3(.024,.066,.074) * pow(glow, 3.) * exp(-h * 7.);
  }`;

export function makeSky() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 p; ${SKY}
      float n(vec2 s){ return fract(sin(dot(s, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ gl_FragColor = vec4(skyColor(normalize(p)), 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (n(gl_FragCoord.xy) - .5) / 160.; }`,
  }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  return sky;
}

export function makeWater() {
  const uniforms = { uTime: { value: 0 }, uAlpha: { value: 0.9 }, uShore: { value: 1e5 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1300, 1300), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }",
    fragmentShader: `uniform float uTime, uAlpha, uShore; varying vec3 w; ${SKY}
      vec2 wave(vec2 p, vec2 dir, float k, float s, float a){ return dir * a * cos(dot(p, dir) * k + uTime * s); }
      void main(){
        if (w.z > uShore) discard;
        vec3 v = normalize(cameraPosition - w);
        float dist = length(cameraPosition - w);
        vec2 g = wave(w.xz, normalize(vec2(.3,1.)), .55, 1.0, .055) + wave(w.xz, normalize(vec2(-.7,.8)), .9, 1.4, .045)
               + wave(w.xz, normalize(vec2(.9,.35)), 1.7, 2.0, .035) + wave(w.xz, normalize(vec2(-.2,1.)), 3.1, 2.7, .026)
               + wave(w.xz, normalize(vec2(.6,-.7)), 5.3, 3.4, .018);
        g *= 1. / (1. + dist * .012);
        vec3 n = normalize(vec3(-g.x, 1., -g.y));
        if (v.y < 0.) n = -n;
        float f = .03 + .97 * pow(1. - max(0., dot(n, v)), 5.);
        vec3 r = reflect(-v, n); r.y = abs(r.y);
        vec3 deep = vec3(.0045,.034,.052);
        vec3 c = mix(deep, skyColor(r) * 1.25, min(1., f * 1.1));
        float s = pow(max(0., dot(r, normalize(vec3(-.42,.30,-.80)))), 90.);
        c += vec3(.30,.44,.46) * s * .2;
        float edge = w.z - uShore + .5 * sin(w.x * .5 + uTime * .5) + .25 * sin(w.x * 1.7 - uTime * .8);
        float foam = smoothstep(-1.5, -.6, edge) * .32 + exp(-pow((edge + 3.2) * 1.6, 2.)) * .12;
        c += vec3(.22,.32,.35) * foam;
        c = mix(c, skyColor(vec3(-v.x, 0.02, -v.z)), smoothstep(120., 520., dist));
        gl_FragColor = vec4(c, clamp(mix(uAlpha, 1., f) + s * .4 + foam, 0., 1.));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 5;
  return { mesh, uniforms };
}

// The power route: a dark cable, an amber core that grows along it with moving
// pulses, and a soft halo. uReveal 0..1 is how far the electricity has travelled.
export function powerLine(points, radius, { tension = 0.5, casing = C.steelDark, spacing = 2.4, speed = 3, halo = 2.6 } = {}) {
  const curve = curveOf(points, tension);
  const length = curve.getLength();
  const seg = Math.min(600, Math.max(60, Math.round(length * 5)));
  const uniforms = { uReveal: { value: 0 }, uTime: { value: 0 }, uLen: { value: length }, uGap: { value: spacing }, uSpeed: { value: speed }, uFade: { value: 1 }, uExtra: { value: 0 } };
  // uExtra thickens the line in wide shots, where its true width would be a pixel or two
  const vert = "uniform float uExtra; varying vec2 vUv; varying vec3 n, e; void main(){ vUv = uv; vec4 q = modelViewMatrix * vec4(position + normal * uExtra,1.); n = normalMatrix * normal; e = -q.xyz; gl_Position = projectionMatrix * q; }";
  const head = "uniform float uReveal, uTime, uLen, uGap, uSpeed, uFade; varying vec2 vUv; varying vec3 n, e; float pulse(){ float d = fract((vUv.x * uLen - uTime * uSpeed) / uGap); return smoothstep(.72, .96, d) * (1. - smoothstep(.97, 1., d)); }";
  const core = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, radius, 10), new THREE.ShaderMaterial({
    uniforms, transparent: true, vertexShader: vert,
    fragmentShader: `${head} void main(){ if (vUv.x > uReveal) discard; float k = pulse(); float shade = .72 + .28 * dot(normalize(n), normalize(e));
      gl_FragColor = vec4(mix(vec3(.93,.67,.34), vec3(1.,.93,.77), k) * shade, uFade); }`,
  }));
  const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, radius * halo, 10), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vert,
    fragmentShader: `${head} void main(){ float a = 1. - smoothstep(uReveal - .004, uReveal, vUv.x); float f = pow(abs(dot(normalize(n), normalize(e))), 2.6);
      gl_FragColor = vec4(vec3(.86,.55,.24) * f * a * (.20 + .34 * pulse()) * uFade, 1.); }`,
  }));
  core.renderOrder = 6;
  glow.renderOrder = 7;
  const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, radius * 0.86, 10), std(casing, { roughness: 0.7 }));
  const group = new THREE.Group();
  group.add(cable, core, glow);
  return { group, cable, curve, uniforms, set: (k, t, fade = 1) => { uniforms.uReveal.value = k; uniforms.uTime.value = t; uniforms.uFade.value = fade; core.visible = glow.visible = k > 0 && fade > 0; } };
}

// Air: a line whose brightness travels with the flow.
export function windLine(curve, radius, phase, color = [0.62, 0.86, 0.93]) {
  const uniforms = { uTime: { value: 0 }, uFade: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, radius, 6), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 vUv; varying float vDist; void main(){ vUv = uv; vec4 q = modelViewMatrix * vec4(position,1.); vDist = -q.z; gl_Position = projectionMatrix * q; }",
    fragmentShader: `uniform float uTime, uFade; varying vec2 vUv; varying float vDist; void main(){ float d = fract(vUv.x - uTime + ${phase.toFixed(3)});
      float a = smoothstep(.45, .98, d) * (1. - smoothstep(.985, 1., d)); a *= smoothstep(0., .08, vUv.x) * (1. - smoothstep(.85, 1., vUv.x));
      gl_FragColor = vec4(${color.map((c) => c.toFixed(3)).join(",")}, a * uFade * smoothstep(16., 38., vDist)); }`,
  }));
  mesh.renderOrder = 8;
  return { mesh, uniforms };
}
