// Narration, captions and the film clock. The scene is written in cue time (the shot table).
// The film clock follows Hooman's recording.
export const LENGTH = 121;
export const CUE_LENGTH = 128;

// How a recording is laid into the film: it starts at START (s into the recording) and extra room
// is opened inside existing silences, [recording time, seconds]. Nothing is cut out.
export const START = 0.5;
export const PAUSES = [[90.8, 1.2]];
export const film = (x) => x - START + PAUSES.reduce((sum, [at, d]) => sum + (at < x ? d : 0), 0);

// [start and end in the recording, cue time, caption]. Phrases with a cue pin the scene to the
// voice. Aligned by pauses in the recording, worded from the script.
export const PHRASES = [
  [1.02, 2.88, 0.5, "همین مرغ پخته رو از یخچال درآوردم و گذاشتم توی مایکروویو."],
  [3.16, 6.38, 3.0, "یه تیکه‌ش داغه، یه تیکه‌ی اون‌طرفش هنوز سرده."],
  [7.15, 8.62, 6.6, "توی این دو دقیقه چه اتفاقی افتاده؟"],
  [9.91, 12.48, 8.9, "هر دو هم توی یه ظرف بودن و هم‌زمان گرم شدن."],
  [12.91, 15.48, 12.2, "بیا از کنار ظرف بریم داخل مایکروویو ببینیم چرا."],
  [16.69, 19.12, 16.6, "کار از این قطعه شروع می‌شه. اسمش مگنترونه."],
  [19.48, 21.3, 20.7, "مگنترون موج تولید می‌کنه"],
  [21.49, 23.59, 23.2, "و موج‌ها وارد محفظه‌ی فلزی می‌شن."],
  [24.51, 27.06, 26.5, "یه بخش از موج‌ها به دیواره‌ها می‌خوره و برمی‌گرده"],
  [27.6, 30.3, 31.2, "و غذا هم بخشی از انرژی موج‌ها رو جذب می‌کنه."],
  [31.75, 32.96, 36.6, "حالا بریم توی خود غذا."],
  [33.61, 36.42, 39.3, "میدان الکتریکیِ موج مدام جهتش عوض می‌شه."],
  [36.81, 40.02, 43.7, "مولکول‌های آب هم سعی می‌کنن خودشون رو باهاش هم‌جهت کنن."],
  [40.96, 43.67, 49.5, "بخشی از انرژی موج همین‌جا به گرما تبدیل می‌شه."],
  [44.11, 46.03, null, "به این می‌گن گرمایش دی‌الکتریک؛"],
  [46.34, 49.26, null, "یعنی گرما از بیرون نمیاد، توی خود غذا ساخته می‌شه."],
  [50.67, 51.87, 55.6, "حالا چرا یه جا داغ‌تره؟"],
  [52.39, 55.08, 58.2, "موج‌هایی که از دیواره‌ها برگشتن، روی هم می‌افتن."],
  [55.58, 58.11, 62.9, "توی بعضی ناحیه‌ها همدیگه رو تقویت می‌کنن"],
  [58.34, 61.17, 66.9, "و توی بعضی ناحیه‌ها اثر هم رو کمتر می‌کنن."],
  [61.78, 63.65, null, "به این الگو می‌گن موج ایستاده."],
  [65.7, 67.12, 71.1, "این دو قسمت از مرغ رو ببین."],
  [69.09, 71.79, 74.1, "یکیشون انرژی بیشتری می‌گیره و زودتر گرم می‌شه."],
  [73.05, 75.6, 80.6, "برای همینه که اون بشقاب شیشه‌ای می‌چرخه."],
  [77.0, 80.93, 84.5, "با چرخیدنش، قسمت‌های مختلف غذا از ناحیه‌های متفاوت رد می‌شن."],
  [81.08, 83.63, 90.1, "این کمک می‌کنه گرما یکنواخت‌تر پخش بشه."],
  [85.24, 87.6, 93.7, "اینکه کدوم قسمت اول داغ می‌شه،"],
  [87.76, 90.27, 95.8, "به شکل، ضخامت و جای خود غذا هم بستگی داره."],
  [91.4, 93.16, 102.4, "حالا برگردیم به همون تیکه‌ی سرد."],
  [93.84, 95.09, 105.0, "اگه غذا مثل این مرغ ضخیم باشه،"],
  [95.67, 98.6, null, "موج‌ها بیشتر لایه‌هایی رو گرم می‌کنن که بهشون می‌رسن."],
  [99.33, 102.49, 110.3, "بعد گرما از اون قسمت‌ها به بخش‌های داخلی منتقل می‌شه."],
  [103.18, 104.33, null, "به این می‌گن رسانش؛"],
  [104.52, 107.25, null, "همون اتفاقی که دسته‌ی قاشق رو توی چای داغ می‌کنه."],
  [108.29, 110.05, 114.3, "برای همین ممکنه سطح غذا داغ باشه"],
  [110.22, 112.15, 116.9, "و وسطش هنوز سرد مونده باشه."],
  [113.3, 116.6, 121.6, "پس دفعه‌ی بعد که یه طرف غذات داغ بود و یه طرفش سرد،"],
  [116.8, 118.2, null, "دیگه دلیلش رو می‌دونی."],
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
