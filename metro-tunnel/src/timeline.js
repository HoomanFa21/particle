// Captions and the film clock. Until the recording arrives the times are Hooman's shot table.
export const LENGTH = 120;
export const CUE_LENGTH = 120; // scene.js and state.js are written in cue time, the shot table before the recording

// How the recording is laid into the film: it starts at START (s into the recording) and
// extra room is opened inside existing silences, [recording time, seconds]. Nothing is cut
// out, so every sentence keeps its natural ending.
export const START = 0;
export const PAUSES = [];
export const film = (x) => x - START + PAUSES.reduce((sum, [at, d]) => sum + (at < x ? d : 0), 0);

// [start and end in the recording, cue time, caption]. Phrases with a cue pin the scene to the
// voice. For the silent preview, recording time and cue time are the same.
const PHRASES = [
  [0.7, 2.2, 0.7, "این خیابون رو ببین."],
  [2.7, 4.7, 2.7, "ماشین‌ها دارن رد می‌شن"],
  [4.8, 9.0, 4.8, "و زیر همین خیابون، یه دستگاه داره برای مترو تونل می‌کَنه."],
  [9.7, 12.6, 9.7, "حالا سؤال اینه: وقتی این همه خاک رو برمی‌داره،"],
  [12.7, 15.6, 12.7, "چی جلوی ریزش تونل رو می‌گیره؟"],
  [17.2, 20.0, 17.2, "اول ببین این دستگاه چطوری رفته زیر زمین."],
  [20.5, 23.0, 20.5, "توی این نمونه، یه گودِ ورودی می‌سازن،"],
  [23.1, 25.4, 23.1, "قطعه‌های دستگاه رو می‌برن پایین"],
  [25.5, 27.7, 25.5, "و همون‌جا سر همش می‌کنن."],
  [28.6, 30.8, 28.6, "این صفحه‌ی گردِ جلو رو ببین."],
  [31.2, 35.0, 31.2, "همین قطعه می‌چرخه و خاک روبه‌روش رو می‌تراشه."],
  [36.6, 40.0, 36.6, "خاکی که کنده می‌شه از داخل دستگاه به عقب منتقل می‌شه"],
  [40.1, 42.0, 40.1, "و از تونل بیرون می‌ره."],
  [42.7, 46.0, 42.7, "هم‌زمان، دستگاه فشارِ جلوی محل حفاری رو کنترل می‌کنه"],
  [46.1, 48.8, 46.1, "تا خاک روبه‌روش پایدار بمونه."],
  [49.6, 52.2, 49.6, "بدنه‌ی فولادی دستگاه هم فضای دورِ خودش رو"],
  [52.3, 54.8, 52.3, "موقع پیشروی نگه می‌داره."],
  [57.2, 59.3, 57.2, "حالا پشت دستگاه رو نگاه کن."],
  [59.7, 64.2, 59.7, "یه بازو قطعه‌های بتنیِ خمیده رو یکی‌یکی سر جاشون می‌ذاره."],
  [66.6, 68.4, 66.6, "قطعه‌ی آخر که جا افتاد،"],
  [68.5, 70.2, 68.5, "یه حلقه‌ی کامل داریم."],
  [71.8, 74.6, 71.8, "این حلقه می‌شه بخشی از دیواره‌ی دائمی تونل."],
  [75.0, 77.4, 75.0, "بعد جک‌های دستگاه به همین حلقه تکیه می‌کنن"],
  [77.5, 80.0, 77.5, "و دستگاه رو برای مرحله‌ی بعد جلو می‌برن."],
  [81.6, 85.4, 81.6, "این چرخه ادامه پیدا می‌کنه و کم‌کم تونل بین ایستگاه‌ها شکل می‌گیره."],
  [86.0, 90.2, 86.0, "خود ایستگاه فضای بیشتری برای سکو، پله و ورودی می‌خواد."],
  [90.8, 94.8, 90.8, "برای همین توی بعضی پروژه‌ها، ایستگاه رو از سطح زمین می‌سازن"],
  [94.9, 97.6, 94.9, "و بعد مسیر تونل رو بهش وصل می‌کنن."],
  [102.2, 104.2, 102.2, "وقتی تونل و ایستگاه آماده شدن،"],
  [104.3, 107.6, 104.3, "نوبت ریل، برق، تهویه و سیستم کنترل قطاره."],
  [108.0, 110.4, 108.0, "بعد هم قطار رو توی مسیر آزمایش می‌کنن."],
  [111.0, 113.2, 111.0, "حالا دفعه‌ی بعد که سوار مترو شدی،"],
  [113.3, 115.4, 113.3, "از پنجره به دیواره‌ی تونل نگاه کن."],
  [115.8, 119.0, 115.8, "توی بعضی تونل‌ها هنوز می‌تونی مرز همون حلقه‌ها رو ببینی."],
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
