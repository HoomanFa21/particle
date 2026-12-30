// What is built at each moment, in cue time. Lengths are metres; x runs the way the machine drives.
import { filmTime } from "./timeline.js";
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };

export const AXIS = -12;             // depth of the tunnel axis
export const RING = 1.8;             // width of one concrete ring
export const R_IN = 3.05, R_OUT = 3.38, SKIN_IN = 3.44, SKIN_OUT = 3.58, BORE = 3.64;
export const SHAFT = [-40, -22], STATION = [24.8, 66], FLOOR = -16.4;
const FIRST = SHAFT[1] - 5 * RING;   // the first rings stand inside the shaft, as on a real drive
export const RINGS = Math.round((STATION[0] - FIRST) / RING);
export const ringStart = (j) => FIRST + j * RING;
export const BUILD = 6.55;           // the ring being built ends this far behind the cutting face
export const HERO = 15;              // the ring of the main shot
export const X_HERO = ringStart(HERO + 1) + BUILD;
const X_START = SHAFT[1] - 3.8;

// [cue time, position of the cutting face]; eased between keys
const DRIVE = [[0, -1.5], [16.4, 2.6], [18.9, X_START], [33, X_START], [35.6, -20], [38.4, 0.6], [56, X_HERO], [77.3, X_HERO], [80.6, X_HERO + RING], [82.2, X_HERO + RING], [96.4, STATION[0] - 0.4], [99.4, STATION[0] + 11.5], [200, STATION[0] + 11.5]];
const LINEAR = new Set([0, 5]); // steady digging
export function face(t) {
  let i = 0;
  while (i < DRIVE.length - 2 && DRIVE[i + 1][0] <= t) i++;
  const [a, xa] = DRIVE[i], [b, xb] = DRIVE[i + 1], u = clamp01((t - a) / (b - a));
  return mix(xa, xb, LINEAR.has(i) ? u : u * u * (3 - 2 * u));
}
const beats = [57.8, 59.4, 60.8, 62.1, 63.3, 64.5, 65.6, 66.7, 69.6]; // one block after the other, the last one slower
const heroSteps = beats.slice(1).map((b, i) => [beats[i], b]);
export const STATE = {
  hero: (t, i) => clamp01((t - heroSteps[i][0]) / (heroSteps[i][1] - heroSteps[i][0])),
  heroSteps,
  heroOn: (t) => t > 57.4 && t < 85,
  heroOpen: (t) => mix(4, 0, smooth(82.2, 84.6, t)),
  ringFlash: (t) => smooth(69.5, 69.9, t) * (1 - smooth(70.4, 71.8, t)),
  rings(t) {
    if (t > 40 && t <= 70) return Math.min(HERO, Math.floor((face(t) - BUILD - FIRST) / RING + 1e-4));
    return Math.max(0, Math.min(RINGS, Math.floor((face(t) - BUILD - FIRST) / RING + 1e-4) + 0));
  },
  // how far the jacks reach back from the shield, and the gap they leave while a ring is built
  jacks(t) {
    if (t > 56 && t < 77.3) return 0.25 * smooth(75.2, 76.6, t);
    const lead = ringStart(STATE.rings(t));
    return Math.max(0, Math.min(2.15, face(t) - BUILD + 0.25 - lead));
  },
  push: (t) => smooth(76.6, 77.0, t) * (1 - smooth(80.4, 81.2, t)),
  shaft: (t) => (t < 20.45 ? 1 - smooth(19.7, 20.4, t) : smooth(20.6, 23, t)),
  // each part of the machine comes down the shaft and, at the end, up through the station
  part: (t, i) => (t < 21 ? smooth(18.8, 19.7, t) : t < 60 ? 1 - smooth(22.8 + i * 1.0, 25.0 + i * 1.0, t) : smooth(99.6 + i * 0.35, 101.0 + i * 0.35, t)),
  machineOpen: (t) => mix(4, -0.02, smooth(36.4, 39, t)),
  jacksOpen: (t) => mix(-0.1, 4, smooth(56.4, 58.2, t) * (1 - smooth(82, 84.4, t))) + (t < 36.4 ? 4 : 0),
  dig: (t) => (t < 17 || t > 32.8 ? 1 : 0) * (t > 56 && t < 77.2 ? 0 : 1) * (t > 80.6 && t < 82.4 ? 0 : 1),
  station: (t) => smooth(87.4, 91.6, t),
  frame: (t) => smooth(91, 94, t),
  fit: (t) => smooth(101.2, 103.6, t),
  rails: (t) => smooth(103.6, 105.4, t),
  power: (t) => smooth(104.7, 106.2, t),
  air: (t) => smooth(105.4, 106.8, t),
  signal: (t) => smooth(106.4, 107.4, t),
  joints: (t) => smooth(114.0, 115.2, t) * (1 - smooth(118.4, 119.2, t)),
};
// The cutterhead angle: it turns only while it cuts (or is shown), and stops for the ring.
const N = 1200, turns = new Float32Array(N + 1);
for (let i = 1; i <= N; i++) { const t = i / 10; turns[i] = turns[i - 1] + 0.1 * (t < 17 ? 0.9 : t < 28.6 ? 0 : t < 56 ? 0.95 * smooth(28.6, 30, t) : t < 77.2 ? 0.95 * (1 - smooth(56, 57.5, t)) : t < 97 ? 0.95 * smooth(77.2, 78, t) : 0); }
export const headTurn = (t) => { const a = Math.min(N - 0.001, t * 10), i = Math.floor(a); return mix(turns[i], turns[i + 1], a - i); };

// Test train: nose position, two passes. It comes out of the tunnel and goes through the station.
export const TRAIN = 38;
export const train = (t) => (t < 113.6 ? mix(-34, 100, clamp01((t - 107.6) / 6)) : mix(-34, 62, clamp01((t - 116.4) / 3.6)));
export { filmTime };
