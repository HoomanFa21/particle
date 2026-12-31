// The numbers behind the picture. Lengths are centimetres.
// The field is a sum of real standing waves (modes) of an empty 34 cm metal box at 2.45 GHz; the
// food's own effect on it is left out. Heating follows the field squared. Times are not real times.
export const HALF = 17; // half the inside width and depth of the oven
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const fade = (t, a, b, d = 0.6) => Math.min(smooth(a, a + d, t), 1 - smooth(b - d, b, t));

export const MODES = [[5, 2, -0.1], [2, 5, 0.95], [4, 4, -0.05], [5, 3, 1], [3, 5, -0.25]]; // half waves in x, in z, weight
export const PEAK = 1.85;
export const field = (x, z) => MODES.reduce((s, [m, p, c]) => s + c * Math.sin((m * Math.PI * (x + HALF)) / (2 * HALF)) * Math.sin((p * Math.PI * (z + HALF)) / (2 * HALF)), 0) / PEAK;

// Field squared, blurred by 1.4 cm: heat spreads a little sideways. On a grid, for speed.
const G = 137, STEP = (2 * HALF) / (G - 1);
const POWER = (() => {
  const raw = new Float32Array(G * G), out = new Float32Array(G * G), tmp = new Float32Array(G * G), r = 12, w = [];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) raw[j * G + i] = field(-HALF + i * STEP, -HALF + j * STEP) ** 2;
  for (let k = -r; k <= r; k++) w.push(Math.exp(-((k * STEP) ** 2) / (2 * 1.4 ** 2)));
  const sum = w.reduce((a, b) => a + b, 0), at = (i) => Math.min(G - 1, Math.max(0, i));
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { let s = 0; for (let k = -r; k <= r; k++) s += w[k + r] * raw[j * G + at(i + k)]; tmp[j * G + i] = s / sum; }
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { let s = 0; for (let k = -r; k <= r; k++) s += w[k + r] * tmp[at(j + k) * G + i]; out[j * G + i] = s / sum; }
  return out;
})();
export function power(x, z) {
  const u = Math.min(G - 1.001, Math.max(0, (x + HALF) / STEP)), v = Math.min(G - 1.001, Math.max(0, (z + HALF) / STEP));
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, n = j * G + i;
  return (POWER[n] * (1 - a) + POWER[n + 1] * a) * (1 - b) + (POWER[n + G] * (1 - a) + POWER[n + G + 1] * a) * b;
}

// The turntable: angle at a moment, still at the ends.
export const TURN = [82.6, 95.0], SPEED = (2 * Math.PI) / 6.2;
export const angle = (t) => { const a = Math.min(Math.max(t, TURN[0]), TURN[1]) - TURN[0], L = TURN[1] - TURN[0], e = 1.2; const ramp = (u) => (u < e ? (u * u) / (2 * e) : u - e / 2); return SPEED * (a < L - e ? ramp(a) : ramp(L - e) + (a - L + e) - (a - L + e) ** 2 / (2 * e)); };
export const turned = (x, z, th) => [x * Math.cos(th) + z * Math.sin(th), -x * Math.sin(th) + z * Math.cos(th)]; // as three.js turns about y

// What each spot of the food has taken in, over the food's own grid.
export const NX = 48, NZ = 36, REACH = 11.5; // the grid covers -REACH..REACH both ways
const spot = (i, n) => -REACH + (2 * REACH * (i + 0.5)) / n;
const heatOf = (dose) => 1 - Math.exp(-dose);
export function stillHeat(out, seconds, dx = 0, dz = 0) {
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) out[j * NX + i] = heatOf(0.3 * seconds * power(spot(i, NX) + dx, spot(j, NZ) + dz));
}
export function turningHeat(out, t) {
  const dt = 0.1, n = Math.max(0, Math.round((Math.min(t, TURN[1]) - TURN[0]) / dt));
  out.fill(0);
  for (let k = 0; k < n; k++) {
    const th = angle(TURN[0] + (k + 0.5) * dt), c = Math.cos(th), s = Math.sin(th);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = spot(i, NX), z = spot(j, NZ); out[j * NX + i] += dt * power(x * c + z * s, -x * s + z * c); }
  }
  for (let i = 0; i < out.length; i++) out[i] = heatOf(0.66 * out[i]);
}

// The cut through a thick piece: waves fade on the way in, then the heat itself creeps inwards.
// solid(x, y) is below 0 inside the food; the grid covers -a..a and 0..h.
export const CX = 70, CY = 26, CUT = [104.4, 119.8], CUT_FPS = 10;
export const CUTS = (a, h, solid) => {
  const hx = (2 * a) / CX, hy = h / CY, T = new Float32Array(CX * CY), frames = [], sub = 8, dt = 1 / (CUT_FPS * sub), D = 0.034;
  const edge = [], fine = 0.15; // places where the outline crosses a fine grid
  for (let x = -a; x < a; x += fine) for (let y = 0; y < h + 1; y += fine) { const v = solid(x, y) < 0; if (v !== solid(x + fine, y) < 0 || v !== solid(x, y + fine) < 0) edge.push([x + fine / 2, y + fine / 2]); }
  const at = (n) => [-a + ((n % CX) + 0.5) * hx, (Math.floor(n / CX) + 0.5) * hy];
  const inside = Array.from({ length: CX * CY }, (_, n) => { const [x, y] = at(n); return solid(x, y) < 0; });
  const cells = inside.flatMap((v, n) => (v ? [n] : [])), near = inside.map((v, n) => { // cells outside copy their neighbour, for smooth edges
    if (v) return n;
    const [x, y] = at(n); let best = 1e9, m = n;
    for (const c of cells) { const [p, q] = at(c), d = (p - x) ** 2 + (q - y) ** 2; if (d < best) { best = d; m = c; } }
    return m;
  });
  const q = inside.map((v, n) => { if (!v) return 0; const [x, y] = at(n); let d = 1e9; for (const [p, r] of edge) d = Math.min(d, Math.hypot(p - x, r - y)); return (1.15 * Math.exp(-d / 0.66) + 0.75 * Math.exp(-y / 0.62)) * (1 + 0.16 * Math.sin(x * 1.03 + 0.8)); });
  for (let f = 0; f <= (CUT[1] - CUT[0]) * CUT_FPS; f++) {
    frames.push(T.map((_, n) => T[near[n]]));
    const t = CUT[0] + f / CUT_FPS, on = 0.68 * smooth(104.4, 105.6, t) * (1 - 0.85 * smooth(109, 111, t));
    for (let s = 0; s < sub; s++) {
      const old = T.slice(), side = (n, m, ok) => (ok && inside[m] ? old[m] : old[n]);
      for (const n of cells) {
        const i = n % CX, c = old[n], l = side(n, n - 1, i > 0), r = side(n, n + 1, i < CX - 1), b = side(n, n - CX, n >= CX), u = side(n, n + CX, n < CX * (CY - 1));
        T[n] = c + dt * (D * ((l + r - 2 * c) / hx ** 2 + (b + u - 2 * c) / hy ** 2) + on * q[n] * Math.max(0, 1 - c));
      }
    }
  }
  return frames;
};
