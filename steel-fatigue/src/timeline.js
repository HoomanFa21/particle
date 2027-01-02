// Narration, captions and the film clock. The scene is written in cue time (the shot table).
export const LENGTH = 120;
export const CUE_LENGTH = 120;
export const HOOK_END = 15; // Hooman on camera until here; parts.sh renders it as its own part

// [cue start, cue end, caption]
export const PHRASES = [
  [15.8, 18.2, "این یه توربین بادی وسط دریاست."],
  [18.9, 20.3, "حالا بریم زیر آب."],
  [22.0, 25.9, "کل توربین روی این سه‌پایه‌ی فولادی وایساده. بهش می‌گن جکت."],
  [26.6, 29.9, "هر موجی که رد می‌شه، این سازه رو یه ذره تکون می‌ده."],
  [30.7, 34.3, "حالا این جوش رو ببین؛ جایی که مهاربند به پایه وصل شده."],
  [35.0, 37.7, "هرجا کهربایی می‌شه، فولاد داره زور بیشتری تحمل می‌کنه."],
  [38.1, 39.6, "به این می‌گن تنش."],
  [40.6, 42.8, "همین‌جا بمون و فقط جوش رو نگاه کن."],
  [43.5, 45.3, "موج میاد، تنش می‌ره بالا."],
  [45.7, 47.4, "رد می‌شه، تنش میاد پایین."],
  [48.3, 51.1, "هیچ‌کدوم از این موج‌ها به‌تنهایی این فولاد رو نمی‌شکنه."],
  [51.7, 55.4, "ولی این بالا و پایین شدن، توی عمر سازه ده‌ها میلیون بار تکرار می‌شه."],
  [56.3, 58.0, "بذار زمان رو ببریم جلو."],
  [60.0, 62.9, "حالا لبه‌ی جوش رو ببین. یه ترک ریز پیدا شده."],
  [63.6, 64.6, "چرا همین‌جا؟"],
  [64.9, 68.4, "چون شکل فولاد توی لبه‌ی جوش یهو عوض می‌شه و تنش اینجا جمع می‌شه."],
  [69.1, 73.0, "با موج‌ها، ترک باز و بسته می‌شه و نوکش ذره‌ذره جلو می‌ره."],
  [73.7, 75.1, "باز هم می‌ریم جلوتر."],
  [77.2, 78.9, "ببین، ترک بزرگ‌تر شده."],
  [79.5, 82.6, "لازم نبود موج‌ها قوی‌تر بشن؛ فقط خیلی تکرار شدن."],
  [83.3, 85.3, "گیره با چند تا خم بزرگ شکست."],
  [85.7, 89.4, "اینجا هر تغییر خیلی کوچیک‌تره، ولی تعدادش خیلی خیلی بیشتره."],
  [90.6, 93.0, "حالا بیا عقب و دوباره کل پایه رو ببین."],
  [94.0, 97.0, "به این اتفاق می‌گن خستگی فلز، یا Fatigue."],
  [97.8, 100.0, "یعنی بارهای کوچیک، وقتی خیلی تکرار بشن،"],
  [100.1, 102.6, "می‌تونن کم‌کم توی فلز ترک بندازن."],
  [103.5, 107.2, "برای همین، فقط حساب‌کردنِ بزرگ‌ترین موج کافی نیست."],
  [108.2, 110.8, "برای طراحی این پایه، باید حساب کنیم"],
  [111.0, 116.2, "موج‌ها در طول عمر سازه چند بار تنشِ این جوش رو بالا و پایین می‌برن."],
];

// When the recording arrives: one [film start, film end] per phrase above, in the same order. The
// scene then bends to the voice. Empty means the silent film, where film time is cue time.
export const VOICE = [];
const SPOKEN = VOICE.length ? VOICE : PHRASES.map(([a, b]) => [a, b]);
export const CAPTIONS = PHRASES.map(([, , text], i) => [...SPOKEN[i], text]);

const KEYS = [[0, 0], [HOOK_END, 15], ...PHRASES.map(([cue], i) => [SPOKEN[i][0], cue]), [LENGTH, CUE_LENGTH]];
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
