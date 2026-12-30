// Narration, captions and the film clock, taken from Hooman's recording.
export const LENGTH = 117;
export const CUE_LENGTH = 120; // scene.js and state.js are written in cue time, the shot table before the recording

// How the recording is laid into the film: it starts at START (s into the recording) and
// extra room is opened inside existing silences, [recording time, seconds]. Nothing is cut
// out, so every sentence keeps its natural ending.
export const START = 0.3;
export const PAUSES = [[57.7, 1.5], [92.0, 1.6]];
export const film = (x) => x - START + PAUSES.reduce((sum, [at, d]) => sum + (at < x ? d : 0), 0);

// [start and end in the recording, cue time, caption]. Phrases with a cue pin the scene to the
// voice. Aligned by pauses in the recording, worded from the script.
const PHRASES = [
  [0.92, 2.0, 0.7, "این خیابون رو ببین."],
  [2.28, 3.58, 2.7, "ماشین‌ها دارن رد می‌شن"],
  [3.62, 7.22, 4.8, "و زیر همین خیابون، یه دستگاه داره برای مترو تونل می‌کَنه."],
  [7.8, 10.87, 9.7, "حالا سؤال اینه: وقتی این همه خاک رو برمی‌داره،"],
  [11.15, 12.67, 12.7, "چی جلوی ریزش تونل رو می‌گیره؟"],
  [13.96, 16.21, 17.2, "اول ببین این دستگاه چطوری رفته زیر زمین."],
  [16.8, 19.3, 20.5, "توی این نمونه، یه گودِ ورودی می‌سازن،"],
  [19.54, 21.44, 23.1, "قطعه‌های دستگاه رو می‌برن پایین"],
  [21.5, 23.1, 25.5, "و همون‌جا سر همش می‌کنن."],
  [24.11, 25.69, 28.6, "این صفحه‌ی گردِ جلو رو ببین."],
  [26.02, 29.1, 31.2, "همین قطعه می‌چرخه و خاک روبه‌روش رو می‌تراشه."],
  [30.95, 34.68, 36.6, "خاکی که کنده می‌شه از داخل دستگاه به عقب منتقل می‌شه"],
  [34.94, 36.23, 40.1, "و از تونل بیرون می‌ره."],
  [37.13, 41.58, 42.7, "هم‌زمان، دستگاه فشارِ جلوی محل حفاری رو کنترل می‌کنه"],
  [41.9, 43.7, 46.1, "تا خاک روبه‌روش پایدار بمونه."],
  [44.99, 47.74, 49.6, "بدنه‌ی فولادی دستگاه هم فضای دورِ خودش رو"],
  [47.78, 49.16, 52.3, "موقع پیشروی نگه می‌داره."],
  [50.6, 52.37, 57.2, "حالا پشت دستگاه رو نگاه کن."],
  [53.59, 57.49, 59.7, "یه بازو قطعه‌های بتنیِ خمیده رو یکی‌یکی سر جاشون می‌ذاره."],
  [57.93, 59.15, 67.2, "قطعه‌ی آخر که جا افتاد،"],
  [59.2, 60.72, 69.3, "یه حلقه‌ی کامل داریم."],
  [63.47, 66.72, 71.8, "این حلقه می‌شه بخشی از دیواره‌ی دائمی تونل."],
  [67.19, 70.3, 75.0, "بعد جک‌های دستگاه به همین حلقه تکیه می‌کنن"],
  [70.36, 72.95, 77.5, "و دستگاه رو برای مرحله‌ی بعد جلو می‌برن."],
  [74.99, 79.22, 81.6, "این چرخه ادامه پیدا می‌کنه و کم‌کم تونل بین ایستگاه‌ها شکل می‌گیره."],
  [80.98, 84.42, 86.0, "خود ایستگاه فضای بیشتری برای سکو، پله و ورودی می‌خواد."],
  [84.98, 88.45, 90.8, "برای همین توی بعضی پروژه‌ها، ایستگاه رو از سطح زمین می‌سازن"],
  [88.66, 91.1, 94.9, "و بعد مسیر تونل رو بهش وصل می‌کنن."],
  [92.89, 94.56, 102.2, "وقتی تونل و ایستگاه آماده شدن،"],
  [94.6, 98.48, 104.3, "نوبت ریل، برق، تهویه و سیستم کنترل قطاره."],
  [99.1, 102.28, 108.0, "بعد هم قطار رو توی مسیر آزمایش می‌کنن."],
  [103.23, 105.32, 111.0, "حالا دفعه‌ی بعد که سوار مترو شدی،"],
  [105.36, 107.32, 113.3, "از پنجره به دیواره‌ی تونل نگاه کن."],
  [107.78, 111.49, 115.8, "توی بعضی تونل‌ها هنوز می‌تونی مرز همون حلقه‌ها رو ببینی."],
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
export const filmTime = (cue) => {
  let a = 0, b = LENGTH;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (cueTime(m) < cue) a = m; else b = m; }
  return (a + b) / 2;
};
