// Narration, captions and the film clock, taken from Hooman's recording.
export const LENGTH = 61;
export const CUE_LENGTH = 63; // scene.js is written in cue time, the timing before the recording

// How the recording is laid into the film: it starts at START (s into the recording) and
// extra room is opened inside existing silences, [recording time, seconds]. Nothing is cut
// out, so every sentence keeps its natural ending.
export const START = 0.23;
export const PAUSES = [
  [10.5, 0.8], [13.2, 0.9], [14.84, 0.5], [17.5, 0.9], [21.42, 0.5], [25.14, 0.3], [29.25, 0.8],
  [35.6, 1.0], [38.35, 0.9], [40.14, 0.3], [43.78, 0.7], [46.72, 1.0],
];
const film = (x) => x - START + PAUSES.reduce((sum, [at, d]) => sum + (at < x ? d : 0), 0);

// [start and end in the recording, cue time, caption]. The end is where the last sound has died
// away. Phrases with a cue pin the scene to the voice. Aligned by pauses, worded from the script.
const PHRASES = [
  [0.93, 3.6, 0.6, "چای رو هم بزن و یه نگاه به ته لیوان بنداز."],
  [4.02, 5.42, 4.2, "آب داره دور می‌چرخه."],
  [5.7, 7.5, 6.1, "پس چرا برگ‌ها وسط جمع می‌شن؟"],
  [9.19, 10.42, 10.0, "حالا از بغل نگاه کن."],
  [10.65, 12.9, 12.6, "این بالا، چای راحت داره می‌چرخه."],
  [13.5, 14.64, 16.0, "حالا اون پایین رو ببین."],
  [14.95, 17.25, 18.4, "آب به کف لیوان گیر می‌کنه و کند می‌شه."],
  [18.17, 21.34, 22.8, "آبی که تند می‌چرخه، خودش رو هل می‌ده سمت دیواره."],
  [21.57, 24.95, 26.6, "ولی این آبِ کند، دیگه زورش نمی‌رسه کنار بمونه."],
  [25.28, 26.97, 30.2, "سُر می‌خوره سمت وسط،"],
  [27.27, 29.05, 31.8, "برگ‌ها رو هم با خودش می‌بره."],
  [30.47, 32.42, 35.8, "بعد آب از وسط می‌ره بالا،"],
  [32.55, 35.18, 37.9, "ولی برگ‌ها سنگین‌ترن و همون ته می‌مونن."],
  [35.86, 38.08, 42.0, "دوباره از بالا ببین. همه‌شون وسطن!"],
  [38.72, 40.06, 46.0, "این یه مسئله‌ی معروفه."],
  [40.18, 43.3, 47.9, "توی مکانیک سیالات بهش می‌گن پارادوکس برگ چای."],
  [43.84, 46.64, 52.4, "اینشتین هم سال ۱۹۲۶ توضیحش داد."],
  [47.18, 48.76, 57.4, "دفعه‌ی بعد که چای هم زدی،"],
  [48.88, 50.42, 60.4, "یه نگاه به ته لیوان بنداز."],
];
export const CAPTIONS = PHRASES.map(([a, b, , text]) => [film(a), film(b), text]);

const KEYS = [[0, 0], ...PHRASES.filter((p) => p[2] !== null).map(([a, , cue]) => [film(a), cue]), [LENGTH, CUE_LENGTH]];
// Monotone cubic through the keys, so the camera speeds up and slows down smoothly.
const slopes = (() => {
  const n = KEYS.length;
  const h = [], s = [], m = [];
  for (let i = 0; i < n - 1; i++) { h[i] = KEYS[i + 1][0] - KEYS[i][0]; s[i] = (KEYS[i + 1][1] - KEYS[i][1]) / h[i]; }
  m[0] = s[0];
  m[n - 1] = s[n - 2];
  for (let i = 1; i < n - 1; i++) {
    const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / s[i - 1] + w2 / s[i]);
  }
  return m;
})();
export const cueTime = (sec) => {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= sec) i++;
  const [a, ca] = KEYS[i], [b, cb] = KEYS[i + 1], h = b - a, u = Math.min(1, Math.max(0, (sec - a) / h));
  return (1 + 2 * u) * (1 - u) ** 2 * ca + u * (1 - u) ** 2 * h * slopes[i] + u * u * (3 - 2 * u) * cb + u * u * (u - 1) * h * slopes[i + 1];
};
