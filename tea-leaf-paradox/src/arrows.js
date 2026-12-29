// Flow arrows: an unlit tube with a head, a dark outline and light running along it.
import * as THREE from "three";

export const BLUE = [0.30, 0.72, 1.0];
export const AMBER = [1.0, 0.70, 0.22];

export function flowArrow(points, radius, rgb, { pulses = 1.6, speed = 0.8 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const u = { uReveal: { value: 1 }, uTime: { value: 0 }, uFade: { value: 1 } };
  const make = (geometry, order, fragment, side = THREE.FrontSide) => {
    const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: u, transparent: true, side,
      vertexShader: "varying vec2 vUv; varying vec3 n, e; varying float vNear; void main(){ vUv = uv; vNear = mix(.30, 1., smoothstep(-.35, .15, (modelMatrix * vec4(position, 1.)).z)); vec4 q = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -q.xyz; gl_Position = projectionMatrix * q; }",
      fragmentShader: `uniform float uReveal, uTime, uFade; varying vec2 vUv; varying vec3 n, e; varying float vNear; void main(){ ${fragment} gl_FragColor.a *= vNear; }`,
    }));
    m.renderOrder = order;
    return m;
  };
  const col = `vec3(${rgb.map((c) => c.toFixed(3)).join(",")})`;
  const shade = "(.74 + .26 * max(0., dot(normalize(n), normalize(e))))";
  const tail = "smoothstep(0., .22, vUv.x)";
  const dark = "vec3(.020,.045,.090)";
  const tube = make(new THREE.TubeGeometry(curve, 64, radius, 10), 10, `if (vUv.x > uReveal) discard;
    float d = fract(vUv.x * ${pulses.toFixed(2)} - uTime * ${speed.toFixed(2)}); float k = smoothstep(.45, .92, d) * (1. - smoothstep(.93, 1., d));
    gl_FragColor = vec4(mix(${col} * .86, vec3(1.), k * .5) * ${shade}, uFade * ${tail});`);
  const line = make(new THREE.TubeGeometry(curve, 64, radius * 1.5, 10), 9, `if (vUv.x > uReveal) discard;
    gl_FragColor = vec4(${dark}, uFade * .75 * ${tail});`, THREE.BackSide);
  const cone = new THREE.ConeGeometry(radius * 3.1, radius * 7.5, 20);
  const head = new THREE.Group();
  const rim = make(cone, 9, `gl_FragColor = vec4(${dark}, uFade * .75);`, THREE.BackSide);
  rim.scale.setScalar(1.22);
  head.add(make(cone, 11, `gl_FragColor = vec4(${col} * ${shade}, uFade);`), rim);
  const group = new THREE.Group();
  group.add(line, tube, head);
  const up = new THREE.Vector3(0, 1, 0);
  return {
    group,
    set(reveal, time, fade = 1) {
      group.visible = reveal > 0.02 && fade > 0.003;
      if (!group.visible) return;
      u.uReveal.value = reveal;
      u.uTime.value = time;
      u.uFade.value = fade;
      const at = Math.min(1, reveal);
      const dir = curve.getTangentAt(at);
      head.position.copy(curve.getPointAt(at)).addScaledVector(dir, radius * 2.5);
      head.quaternion.setFromUnitVectors(up, dir);
      head.scale.setScalar(Math.min(1, reveal * 4));
    },
  };
}

// Counter-clockwise seen from above, like the tea and the leaves.
export const around = (r, y, angle) => [r * Math.cos(angle), y, -r * Math.sin(angle)];
export const arc = (r, y, from, span) => Array.from({ length: 13 }, (_, i) => around(r, y, from + (span * i) / 12));
