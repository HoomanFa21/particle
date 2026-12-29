// Narration, captions and the film clock, taken from Hooman's recording.
export const LENGTH = 117;
export const CUE_LENGTH = 120; // scene.js and state.js are written in cue time, the shot table before the recording

// How the recording is laid into the film: it starts at START (s into the recording) and
// extra room is opened inside existing silences, [recording time, seconds]. Nothing is cut
// out, so every sentence keeps its natural ending.
export const START = 1.0;
export const PAUSES = [[33.4, 0.4], [46.4, 1.3], [51.8, 0.4], [71.8, 0.4], [94.1, 0.3], [102.8, 0.5]];
export const film = (x) => x - START + PAUSES.reduce((sum, [at, d]) => sum + (at < x ? d : 0), 0);

// [start and end in the recording, cue time, caption]. The end is where the last sound has died
// away. Phrases with a cue pin the scene to the voice. Aligned by pauses, worded from the script.
const PHRASES = [
  [1.44, 4.86, 0.6, "فرض کن قراره درست اینجا، وسط این رودخونه، یه سد بسازیم."],
  [5.36, 6.44, 4.6, "همین نقطه رو نگاه کن."],
  [6.8, 7.55, 6.8, "الان زیر آبه."],
  [8.16, 10.1, 8.2, "پس قبل از اینکه اصلاً دستمون به کف رودخونه برسه،"],
  [10.2, 12.23, null, "باید جواب یه سؤال رو بدونیم."],
  [12.82, 14.4, 13.2, "این همه آب رو کجا بفرستیم؟"],
  [16.01, 19.45, 17.4, "یکی از راه‌ها اینه که توی دیواره‌ی دره یه تونل بزنیم."],
  [20.38, 22.8, 23.2, "ورودی تونل قبل از محل ساخت قرار می‌گیره"],
  [22.9, 24.48, 27.8, "و خروجیش بعد از اونه."],
  [25.2, 26.28, 30.0, "حالا از بالا نگاه کن."],
  [26.94, 28.67, 32.3, "اگه آب از این تونل رد بشه،"],
  [28.96, 30.77, 33.8, "می‌تونه کل کارگاه رو دور بزنه"],
  [31.0, 32.89, 35.4, "و دوباره به بستر رودخونه برگرده."],
  [33.97, 35.25, 39.0, "خب، تونل آماده‌ست."],
  [35.63, 36.95, 40.6, "چی باعث می‌شه آب بره توش؟"],
  [37.49, 39.14, 42.3, "این بند موقت رو ببین."],
  [39.48, 42.3, 44.2, "مسیر آب رو به سمت دهانه‌ی تونل هدایت می‌کنه."],
  [42.98, 44.99, 47.0, "حالا فقط آب رو دنبال کن."],
  [47.73, 49.52, 51.4, "از این طرف وارد کوه می‌شه"],
  [49.82, 51.34, 54.4, "و اون پایین دوباره بیرون میاد."],
  [52.34, 54.51, 59.8, "یه بند موقت دیگه هم این پایین می‌سازن"],
  [54.7, 57.31, 62.4, "که آب از سمت پایین‌دست وارد کارگاه نشه."],
  [58.01, 61.49, 64.4, "الان این تکه از بستر رودخونه بین دو تا بند قرار گرفته."],
  [62.68, 65.45, 66.0, "آب باقی‌مونده رو از محوطه خارج می‌کنن."],
  [65.87, 67.95, 70.2, "اینجاست که برای اولین بار می‌تونی"],
  [68.0, 70.72, 73.4, "کف جایی رو ببینی که سد قراره روش ساخته بشه."],
  [72.89, 75.41, 79.2, "از اینجا تازه کارِ سد اصلی شروع می‌شه."],
  [75.79, 78.91, 82.0, "بستر رو آماده می‌کنن و بدنه‌ی سد کم‌کم بالا میاد."],
  [79.65, 82.0, 86.6, "چیزی که از این نما قشنگ دیده می‌شه اینه که"],
  [82.05, 85.2, 89.4, "ساخت سد و جریان رودخونه هم‌زمان دارن اتفاق می‌افتن."],
  [86.08, 88.7, 93.4, "این وسط کارگاهه و اون کنار،"],
  [89.13, 90.48, 96.4, "آب هنوز از توی کوه رد می‌شه."],
  [91.69, 93.21, 99.6, "حالا سرِ اون تونل چی میاد؟"],
  [95.01, 97.16, 102.0, "وقتی سد و خروجی‌هاش آماده شدن،"],
  [97.46, 99.92, 102.6, "مسیر انحراف رو می‌شه کنترل‌شده بست"],
  [100.3, 102.17, 105.0, "تا آب پشت سد جمع بشه."],
  [103.38, 104.81, 109.4, "توی یک قاب ببین چی شد."],
  [105.21, 108.57, 110.8, "اول رودخونه رو موقتاً از کنار محل ساخت رد کردیم"],
  [108.91, 111.99, 115.5, "و حالا سد آماده‌ست که جریان آب رو کنترل کنه."],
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
// The water runs at a steady speed, so its front is written in film time: it sets off as
// "follow the water" ends and comes out of the rock on "comes out again down there".
export const WATER_IN = film(44.6), WATER_RUN = 6.9;
