// Narration, captions and the film clock. The scene is written in cue time (the shot table).
// Until there is a recording, film time and cue time are the same and the captions are timed by length.
export const LENGTH = 120;
export const CUE_LENGTH = 120;

// How a recording is laid into the film: it starts at START (s into the recording) and extra room
// is opened inside existing silences, [recording time, seconds]. Nothing is cut out.
export const START = 0;
export const PAUSES = [];
export const film = (x) => x - START + PAUSES.reduce((sum, [at, d]) => sum + (at < x ? d : 0), 0);

// [first second, last second in the shot table, sentences]. A sentence with * was added later:
// it names what is on screen and has no picture of its own, the scene just runs a little slower.
const BLOCKS = [
  [0.5, 15.6, ["همین غذا رو گذاشتم توی ماکروفر.", "یه قاشقش داغه، یه قاشق اون‌طرفش هنوز سرده.", "توی این دو دقیقه چه اتفاقی افتاده؟", "هر دو هم توی یه ظرف بودن و هم‌زمان گرم شدن.", "بیا از کنار ظرف بریم داخل ماکروفر ببینیم چرا."]],
  [16.6, 35.4, ["کار از این قطعه شروع می‌شه. اسمش مگنترونه.", "مگنترون موج تولید می‌کنه", "و موج‌ها وارد محفظه‌ی فلزی می‌شن.", "یه بخش از موج‌ها به دیواره‌ها می‌خوره و برمی‌گرده", "و غذا هم بخشی از انرژی موج‌ها رو جذب می‌کنه."]],
  [36.6, 54.4, ["حالا بریم توی خود غذا.", "میدان الکتریکیِ موج مدام جهتش عوض می‌شه.", "مولکول‌های آب هم سعی می‌کنن خودشون رو باهاش هم‌جهت کنن.", "بخشی از انرژی موج همین‌جا به گرما تبدیل می‌شه.", "*به این می‌گن گرمایش دی‌الکتریک؛", "*یعنی گرما از بیرون نمیاد، توی خود غذا ساخته می‌شه."]],
  [55.6, 78.6, ["حالا چرا یه جا داغ‌تره؟", "موج‌هایی که از دیواره‌ها برگشتن، روی هم می‌افتن.", "توی بعضی ناحیه‌ها همدیگه رو تقویت می‌کنن", "و توی بعضی ناحیه‌ها اثر هم رو کمتر می‌کنن.", "*به این الگو می‌گن موج ایستاده.", "این دو قسمت از غذا رو ببین.", "یکیشون انرژی بیشتری می‌گیره و زودتر گرم می‌شه."]],
  [80.6, 101.2, ["برای همینه که اون بشقاب شیشه‌ای می‌چرخه.", "با چرخیدنش، قسمت‌های مختلف غذا از ناحیه‌های متفاوت رد می‌شن.", "این کمک می‌کنه گرما یکنواخت‌تر پخش بشه.", "اینکه کدوم قسمت اول داغ می‌شه،", "به شکل، ضخامت و جای خود غذا هم بستگی داره."]],
  [102.4, 119.2, ["حالا برگردیم به همون لقمه‌ی سرد.", "اگه غذا ضخیم باشه، موج‌ها بیشتر لایه‌هایی رو گرم می‌کنن که بهشون می‌رسن.", "بعد گرما از اون قسمت‌ها به بخش‌های داخلی منتقل می‌شه.", "*به این می‌گن رسانش؛", "*همون اتفاقی که دسته‌ی قاشق رو توی چای داغ می‌کنه.", "برای همین ممکنه سطح غذا داغ باشه", "و وسطش هنوز سرد مونده باشه."]],
];
// [start and end in the recording, cue time, caption]: with a recording, replace this by its own times.
export const PHRASES = (() => {
  const size = (x) => x.length + 7, plain = (x) => !x.startsWith("*"), out = [], GAP = 0.8, FIRST = 0.5, LAST = 119.4;
  const all = BLOCKS.flatMap((b) => b[2]).reduce((n, x) => n + size(x), 0), pace = (LAST - FIRST - GAP * (BLOCKS.length - 1)) / all;
  let at = FIRST;
  for (const [a, b, list] of BLOCKS) {
    const k = (b - a) / list.filter(plain).reduce((n, x) => n + size(x), 0);
    let cue = a;
    for (const x of list) { const end = at + size(x) * pace; out.push([at, end - 0.3, plain(x) ? cue : null, x.replace("*", "")]); if (plain(x)) cue += size(x) * k; at = end; }
    at += GAP;
  }
  return out;
})();
export const CAPTIONS = PHRASES.map(([a, b, , text]) => [film(a), film(b), text]);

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
