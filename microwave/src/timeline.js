// Narration, captions and the film clock. The scene is written in cue time (the shot table).
// The film clock follows Hooman's recording.
export const LENGTH = 118;
export const CUE_LENGTH = 128;

// How a recording is laid into the film: it starts at START (s into the recording) and extra room
// is opened inside existing silences, [recording time, seconds]. Nothing is cut out.
export const START = 0.1;
export const PAUSES = [[63.9, 0.8], [67.8, 0.6], [85.5, 0.6], [109.0, 0.6]];
export const film = (x) => x - START + PAUSES.reduce((sum, [at, d]) => sum + (at < x ? d : 0), 0);

// [start and end in the recording, cue time, caption]. Phrases with a cue pin the scene to the
// voice. Aligned by pauses in the recording, worded from the script.
export const PHRASES = [
  [0.58, 3.42, 0.5, "همین مرغ پخته رو از یخچال درآوردم و گذاشتم توی مایکروویو."],
  [3.82, 6.91, 3.0, "یه تیکه‌ش داغه، یه تیکه‌ی اون‌طرفش هنوز سرده."],
  [7.23, 8.77, 6.6, "توی این دو دقیقه چه اتفاقی افتاده؟"],
  [9.60, 12.02, 8.9, "هر دو هم توی یه ظرف بودن و هم‌زمان گرم شدن."],
  [12.37, 14.91, 12.2, "بیا از کنار ظرف بریم داخل مایکروویو ببینیم چرا."],
  [15.56, 18.32, 16.6, "کار از این قطعه شروع می‌شه. اسمش مگنترونه."],
  [18.68, 20.58, 20.7, "مگنترون موج تولید می‌کنه"],
  [20.62, 22.17, 23.2, "و موج‌ها وارد محفظه‌ی فلزی می‌شن."],
  [23.03, 25.64, 26.5, "یه بخش از موج‌ها به دیواره‌ها می‌خوره و برمی‌گرده"],
  [25.70, 28.34, 31.2, "و غذا هم بخشی از انرژی موج‌ها رو جذب می‌کنه."],
  [29.42, 30.58, 36.6, "حالا بریم توی خود غذا."],
  [30.93, 33.60, 39.3, "میدان الکتریکیِ موج مدام جهتش عوض می‌شه."],
  [33.78, 37.37, 43.7, "مولکول‌های آب هم سعی می‌کنن خودشون رو باهاش هم‌جهت کنن."],
  [38.32, 41.34, 49.5, "بخشی از انرژی موج همین‌جا به گرما تبدیل می‌شه."],
  [41.76, 43.66, null, "به این می‌گن گرمایش دی‌الکتریک؛"],
  [43.86, 46.89, null, "یعنی گرما از بیرون نمیاد، توی خود غذا ساخته می‌شه."],
  [48.41, 49.73, 55.6, "حالا چرا یه جا داغ‌تره؟"],
  [49.94, 52.84, 58.2, "موج‌هایی که از دیواره‌ها برگشتن، روی هم می‌افتن."],
  [53.19, 55.87, 62.9, "توی بعضی قسمت‌ها همدیگه رو تقویت می‌کنن"],
  [55.91, 58.67, 66.9, "و توی بعضی قسمت‌ها اثر هم رو کمتر می‌کنن."],
  [59.11, 60.89, null, "به این الگو می‌گن موج ایستاده."],
  [62.07, 63.52, 71.1, "این دو قسمت از مرغ رو ببین."],
  [64.65, 67.26, 74.1, "یکیشون انرژی بیشتری می‌گیره و زودتر گرم می‌شه."],
  [68.34, 71.14, 80.6, "برای همینه که اون بشقاب شیشه‌ای می‌چرخه."],
  [71.31, 75.82, 84.5, "با چرخیدنش، تیکه‌های مختلف غذا از قسمت‌های متفاوت رد می‌شن."],
  [76.61, 78.87, 90.1, "این کمک می‌کنه گرما یکنواخت‌تر پخش بشه."],
  [80.09, 82.26, 93.7, "اینکه کدوم قسمت اول داغ می‌شه،"],
  [82.30, 84.91, 95.8, "به شکل، ضخامت و جای خود غذا هم بستگی داره."],
  [86.06, 87.76, 102.4, "حالا برگردیم به همون تیکه‌ی سرد."],
  [89.04, 91.52, 105.0, "اگه غذا مثل این مرغ ضخیم باشه،"],
  [91.56, 94.70, null, "موج‌ها بیشتر لایه‌هایی رو گرم می‌کنن که بهشون می‌رسن."],
  [95.45, 98.43, 110.3, "بعد گرما از اون قسمت‌ها به بخش‌های داخلی منتقل می‌شه."],
  [98.85, 99.98, null, "به این می‌گن رسانش؛"],
  [100.08, 103.42, null, "همون اتفاقی که دسته‌ی قاشق رو توی چای داغ می‌کنه."],
  [104.62, 106.49, 114.3, "برای همین ممکنه سطح غذا داغ باشه"],
  [106.53, 108.53, 116.9, "و وسطش هنوز سرد مونده باشه."],
  [109.34, 112.52, 121.6, "پس دفعه‌ی بعد که یه طرف غذات داغ بود و یه طرفش سرد،"],
  [112.64, 113.58, null, "دیگه دلیلش رو می‌دونی."],
];
// The opening can be swapped on its own: it ends at HOOK_END (film s), in a silence, and parts.sh
// renders it as its own part. For a new hook put its captions here, [start, end, text] in film
// seconds, and leave PHRASES alone: they also pin the scene, and the rest must not move.
export const HOOK_END = 9;
export const HOOK = null;
const SPOKEN = PHRASES.map(([a, b, , text]) => [film(a), film(b), text]);
export const CAPTIONS = HOOK ? [...HOOK, ...SPOKEN.filter(([a]) => a > HOOK_END)] : SPOKEN;

const KEYS = [[0, 0], ...PHRASES.filter((p) => p[2] !== null).map(([a, , cue]) => [film(a), cue]), [LENGTH, CUE_LENGTH]];
// Monotone cubic through the keys, so the camera speeds up and slows down smoothly.
const slopes = (() => {
  const n = KEYS.length, h = [], s = [], m = [];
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
export const filmTime = (cue) => {
  let a = 0, b = LENGTH;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (cueTime(m) < cue) a = m; else b = m; }
  return (a + b) / 2;
};
