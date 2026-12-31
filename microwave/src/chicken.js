// A whole roast chicken, a drumstick and a flat fillet: smooth solids (distance fields) turned into meshes.
// Neck to the left (-x), legs to the right (+x), breast up. Lengths are centimetres.
import * as THREE from "three";
import { clamp01, mix } from "./physics.js";

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ball = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.hypot(a, b, c), g = Math.hypot(a / rx, b / ry, c / rz); return g < 1e-6 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / g; };
const limb = (x, y, z, [ax, ay, az], [bx, by, bz], ra, rb, g = 1) => { const u = bx - ax, v = by - ay, w = bz - az, t = clamp01(((x - ax) * u + (y - ay) * v + (z - az) * w) / (u * u + v * v + w * w)); return Math.hypot(x - ax - t * u, y - ay - t * v, z - az - t * w) - mix(ra, rb, t ** g); };
const wobble = (x, y, z) => 0.05 * Math.sin(x * 1.7 + 0.6 + z) * Math.cos(z * 1.9 + y) + 0.03 * Math.sin(x * 3.9 + y * 3.1) * Math.sin(z * 3.7 + 1);

const KNEE = [0.6, 2.7, 5.1], ANKLE = [8.0, 4.7, 2.7], TIP = [9.9, 5.25, 2.15];
const bones = (x, y, z) => Math.min(limb(x, y, z, ANKLE, TIP, 0.42, 0.48), ball(x, y, z, TIP[0] + 0.1, TIP[1] + 0.32, TIP[2] - 0.1, 0.6, 0.52, 0.56), ball(x, y, z, TIP[0] + 0.15, TIP[1] - 0.22, TIP[2] + 0.12, 0.58, 0.5, 0.55));
function body(x, y, z0, cut = false) { // cut: the near leg and wing are off, for the shot of the cut
  const z = Math.abs(z0), off = cut && z0 > 0;
  let d = smin(ball(x, y, z, -2.4, 3.7, 1.75, 6.0, 3.55, 3.5), ball(x, y, z, 2.6, 2.9, 0, 5.4, 3.0, 4.3), 1.6);
  d = smin(d, ball(x, y, z, -7.4, 3.2, 0, 1.7, 1.3, 1.9), 1.4); // neck
  d = smin(d, ball(x, y, z, 7.6, 2.9, 0, 1.5, 0.9, 1.1), 1.2); // tail
  d = smin(d, ball(x, y, z, 2.2, 2.6, 4.2, 3.2, 2.5, 1.9), 0.7); // thigh
  if (off) return Math.max(d + wobble(x, y, z), 0.02 - y);
  d = smin(d, limb(x, y, z, KNEE, ANKLE, 2.05, 0.66, 1.25), 0.5); // drumstick
  let w = smin(limb(x, y, z, [-5.6, 4.1, 4.3], [-2.5, 2.5, 5.9], 1.15, 0.9), limb(x, y, z, [-2.5, 2.4, 6.0], [-6.4, 1.7, 5.7], 0.9, 0.62), 0.35); // folded wing
  w = smin(w, limb(x, y, z, [-6.4, 1.7, 5.7], [-8.0, 2.6, 4.2], 0.6, 0.35), 0.4);
  return Math.max(smin(d, w, 0.45) + wobble(x, y, z), 0.02 - y);
}
const legMeat = (x, y, z) => smin(limb(x, y, z, [-3.4, 2.7, 0.3], [4.0, 1.9, -0.2], 2.75, 0.8, 0.85), ball(x, y, z, -3.2, 2.6, 0.2, 3.4, 2.7, 3.0), 1) + wobble(x, y, z);
const legBone = (x, y, z) => Math.min(limb(x, y, z, [3.6, 1.9, -0.2], [7.0, 1.7, -0.4], 0.52, 0.58), ball(x, y, z, 7.2, 1.75, 0.2, 0.85, 0.7, 0.75), ball(x, y, z, 7.2, 1.7, -0.95, 0.85, 0.7, 0.75));
const filletMeat = (x, y, z) => Math.max(smin(ball(x, y, z, -1.6, 0.75, 0.3, 5.6, 1.15, 4.3), ball(x, y, z, 3.6, 0.65, -0.7, 4.0, 0.85, 2.6), 1.5) + wobble(x, y, z), 0.02 - y);
const none = () => 9;

export const SOLIDS = {
  whole: { meat: body, bone: (x, y, z) => bones(x, y, Math.abs(z)), box: [[-9.6, 0, -7.4], [11, 7.8, 7.4]], step: 0.17 },
  half: { meat: (x, y, z) => body(x, y, z, true), bone: (x, y, z) => (z > 0 ? 9 : bones(x, y, -z)), box: [[-9.6, 0, -7.4], [11, 7.8, 5]], step: 0.17 },
  leg: { meat: legMeat, bone: legBone, box: [[-7.2, -0.4, -3.6], [8.6, 6, 3.8]], step: 0.16 },
  fillet: { meat: filletMeat, bone: none, box: [[-7.8, 0, -4.8], [8.2, 2.4, 5]], step: 0.16 },
};
export const halfAt = (x, y, z) => body(x, y, z, true);
export const topOf = (x, z) => { for (let y = 8; y > 0; y -= 0.05) if (body(x, y, z) < 0) return y; return 0; };

// Surface nets: one vertex in every grid cell the surface passes, moved to where the solid ends.
// The vertex colour carries how open the place is (r) and whether it is bone (g).
export function mesh({ meat, bone, box: [lo, hi], step }) {
  const f = (x, y, z) => Math.min(meat(x, y, z), bone(x, y, z)), n = lo.map((v, k) => Math.ceil((hi[k] - v) / step) + 3), o = lo.map((v) => v - step), [nx, ny, nz] = n;
  const id = (i, j, k) => i + nx * (j + ny * k), val = new Float32Array(nx * ny * nz), vert = new Int32Array(nx * ny * nz).fill(-1), P = [], C = [], N = [], I = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = f(o[0] + i * step, o[1] + j * step, o[2] + k * step);
  const E = [];
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  const corner = (c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    for (let c = 0; c < 8; c++) { v[c] = val[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m++; }
    if (m === 0 || m === 8) continue;
    const s = [0, 0, 0]; let q = 0;
    for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]), A = corner(a), B = corner(b); for (let e = 0; e < 3; e++) s[e] += mix(A[e], B[e], t); q++; }
    const p = [i, j, k].map((c, e) => o[e] + (c + s[e] / q) * step), h = 0.05;
    const g = [f(p[0] + h, p[1], p[2]) - f(p[0] - h, p[1], p[2]), f(p[0], p[1] + h, p[2]) - f(p[0], p[1] - h, p[2]), f(p[0], p[1], p[2] + h) - f(p[0], p[1], p[2] - h)], L = Math.hypot(...g) || 1;
    let open = 0;
    for (const r of [0.35, 0.8, 1.6]) open += clamp01(f(...p.map((c, e) => c + (g[e] / L) * r)) / r) / 3;
    vert[id(i, j, k)] = P.length / 3;
    P.push(...p); N.push(...g.map((c) => c / L)); C.push(open, clamp01(0.5 + (meat(...p) - bone(...p)) / 0.12), 0);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = val[id(i, j, k)] < 0;
    for (const [d, u, w] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) {
      if (a === val[id(i + d[0], j + d[1], k + d[2])] < 0) continue;
      const at = (x, y) => vert[id(i - x * u[0] - y * w[0], j - x * u[1] - y * w[1], k - x * u[2] - y * w[2])], q = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
      if (!a) q.reverse();
      I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  G.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  G.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  G.setIndex(I);
  return G;
}
