// What the site looks like at each moment. c is cue time, s is film time (see timeline.js). Camera and labels live in scene.js.
import { clamp01, mix, smooth, NO_CUT, CUT_Y, U_IN } from "./land.js";
import { filmTime, WATER_IN, WATER_RUN } from "./timeline.js";

const RIVER = 1.35, RAISED = 2.6; // the tunnel floor sits between the two: only the raised river can enter it
export const STATE = {
  up: { z: -8.5, rise: [42.4, 47.4], gone: null },
  down: { z: 8.5, rise: [59, 64.4], gone: [104.6, 107.4] },
  divert: WATER_IN - 0.2, // from here the river takes the tunnel
  shut: filmTime(103.8), // gate closed
  lakeFrom: 102,
  cut: (t) => (t < 60 ? mix(NO_CUT, CUT_Y, smooth(18.6, 23, t)) : mix(CUT_Y, NO_CUT, smooth(105.4, 108.4, t))),
  bore: (t) => mix(U_IN - 0.02, 1, clamp01((t - 23.4) / 5.4)),
  front: (s) => clamp01((s - WATER_IN) / WATER_RUN) * 1.03,
  tail: (s) => (s < STATE.shut ? 0 : U_IN + clamp01((s - STATE.shut) / 3.4) * 1.03),
  gate: (t) => smooth(102.2, 104, t),
  plug: (t) => smooth(104.2, 105.4, t),
  dam: (t) => clamp01((t - 82) / 15),
  wet: (t) => smooth(60, 66, t) * mix(1, 0.3, smooth(76, 86, t)),
  levels(t) {
    let up = mix(RIVER, RAISED, smooth(43.6, 48.4, t));
    if (t > 103.6) up = mix(RAISED, 6.35, 1 - (1 - clamp01((t - 103.6) / 16)) ** 1.6);
    let mid = mix(RIVER, -0.3, smooth(65, 74, t));
    if (t > 90) mid = mix(-0.3, RIVER, smooth(102.8, 105.2, t));
    const pool = mix(-0.3, up, smooth(102.4, 106.4, t)); // between the upper cofferdam and the dam
    return { up, pool, mid, down: RIVER };
  },
};
