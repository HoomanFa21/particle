// Narration, captions and the film clock, taken from Hooman's recording.
export const DURATION = 120;

// The finished film plays all of this slightly faster, voice and picture together. Times
// below are at the original pace; LENGTH is the running time after the speed-up.
export const LENGTH = 109;
export const SPEED = DURATION / LENGTH;

// How the recording is laid into the film: it starts at START (s into the recording) and
// extra room is opened inside existing pauses, [recording time, seconds]. Nothing is cut
// out, so every sentence keeps its natural ending.
export const START = 1.0;
export const PAUSES = [
  [10.2, 0.8], [24.4, 1.0], [26.68, 0.4], [37.6, 0.3], [47.4, 0.8], [58.95, 0.9], [65.5, 0.6],
  [69.1, 1.2], [84.2, 0.5], [96.36, 0.6], [102.7, 0.5],
];
const film = (x) => x - START + PAUSES.reduce((sum, [at, d]) => sum + (at < x ? d : 0), 0);

// [start and end in the recording, cue time, caption]. The end is where the last sound has
// died away. scene.js is written in cue time; phrases with a cue pin that clock to the voice.
const PHRASES = [
  [1.88, 4.93, 0.8, "باد که به پره‌ها می‌رسه، توربین شروع می‌کنه به چرخیدن."],
  [5.24, 7.03, 6.0, "ولی این چرخش، وسط دریا،"],
  [7.03, 9.44, 8.0, "چطور تبدیل می‌شه به برقی که به خونه‌ی ما می‌رسه؟"],
  [10.87, 13.43, 13.6, "هر پره شکلی شبیه بال هواپیما داره."],
  [14.1, 16.05, 17.0, "وقتی باد از دو طرفش رد می‌شه،"],
  [16.22, 17.75, null, "فشار یه طرف کمتر می‌شه"],
  [17.75, 20.05, 21.0, "و نیرویی به اسم بَرا به پره وارد می‌شه."],
  [20.64, 23.57, 25.2, "همین نیرو، پره‌ها و مرکزشون رو با هم می‌چرخونه."],
  [24.84, 26.5, 30.6, "حالا بریم توی محفظه‌ی بالای برج."],
  [26.85, 28.55, 34.2, "توی این مدل گیربکس نداریم؛"],
  [29.04, 30.96, null, "پره‌ها مستقیم به ژنراتور وصلن."],
  [32.05, 36.57, 39.6, "هر دوری که پره‌ها می‌زنن، بخش چرخان ژنراتور هم همون دور رو می‌زنه."],
  [38.59, 41.67, 46.2, "این حلقه‌ی بیرونی پر از آهن‌رباست و می‌چرخه."],
  [42.2, 44.82, 50.6, "سیم‌پیچ‌های مسیِ داخلش ثابتن."],
  [50.13, 52.75, 58.6, "هر آهن‌ربا که از جلوی سیم‌پیچ رد می‌شه،"],
  [52.75, 55.35, 61.6, "میدان مغناطیسی توی سیم‌پیچ عوض می‌شه"],
  [55.6, 58.33, 64.8, "و همین تغییر، توی سیم ولتاژ می‌سازه."],
  [59.67, 61.1, 68.6, "قطب بعدی برعکسه،"],
  [61.28, 63.05, null, "پس جهت ولتاژ هم برعکس می‌شه."],
  [63.17, 64.89, 72.8, "به این می‌گن برق متناوب."],
  [66.04, 68.26, 75.6, "برق توربین دقیقاً همین‌جا تولید می‌شه."],
  [69.84, 71.8, 80.8, "سرعت باد مدام عوض می‌شه،"],
  [72.11, 75.2, null, "پس این برق هنوز برای شبکه آماده نیست."],
  [75.57, 78.09, 86.0, "مبدل، اون رو با شبکه هماهنگ می‌کنه."],
  [78.54, 81.1, 89.4, "بعد ترانسفورماتور ولتاژ رو بالا می‌بره"],
  [81.5, 83.45, null, "تا توی کابل کمتر تلف بشه."],
  [84.77, 87.97, 94.8, "برق از داخل برج پایین می‌ره و می‌رسه به کف دریا."],
  [91.49, 95.95, 99.4, "کابل‌های کف دریا برق همه‌ی توربین‌ها رو به پست دریایی می‌برن."],
  [96.48, 98.77, 104.4, "اونجا ولتاژ باز هم بالاتر می‌ره"],
  [99.06, 101.97, 106.7, "و یه کابل اصلی، برق رو تا ساحل می‌رسونه."],
  [103.54, 106.0, 110.3, "پست ساحلی برق رو وارد شبکه می‌کنه؛"],
  [106.04, 108.42, 113.2, "و بادی که وسط دریا به پره‌ها خورد،"],
  [108.64, 110.94, null, "حالا یه چراغ رو روشن نگه می‌داره."],
];
export const CAPTIONS = PHRASES.map(([a, b, , text]) => [film(a), film(b), text]);

const KEYS = [[0, 0], ...PHRASES.filter((p) => p[2] !== null).map(([a, , cue]) => [film(a), cue]), [DURATION, DURATION]];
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
