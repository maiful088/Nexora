// NEXORA — Password engine (PG.1)
// Pure logic: কোনো DOM, storage, network, console, eval বা innerHTML নেই।
// Randomness: crypto.getRandomValues() + unbiased rejection sampling।
// Password কোথাও persist বা log হয় না; caller শুধু ফলাফল পায়।

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 64;
export const PASSWORD_DEFAULT_LENGTH = 16;

export const CHARSETS = Object.freeze({
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?',
});

export const CATEGORY_IDS = Object.freeze(['uppercase', 'lowercase', 'numbers', 'symbols']);

// একই রকম দেখতে অক্ষর (ঐচ্ছিকভাবে বাদ)
export const SIMILAR_CHARS = Object.freeze('O0Il1|');

const MESSAGES = Object.freeze({
  invalid_length: 'পাসওয়ার্ডের দৈর্ঘ্য ৮ থেকে ৬৪-এর মধ্যে হতে হবে',
  no_category: 'অন্তত একটি ধরন নির্বাচন করুন',
  charset_empty: 'নির্বাচিত ধরনে কোনো অক্ষর বাকি নেই',
  length_too_short: 'নির্বাচিত ধরনের জন্য দৈর্ঘ্য যথেষ্ট নয়',
  random_unavailable: 'নিরাপদ র‍্যান্ডম সংখ্যা এই ব্রাউজারে পাওয়া যাচ্ছে না',
  invalid_options: 'পাসওয়ার্ড বিকল্প বৈধ নয়',
});

function fail(code) {
  return { ok: false, code, message: MESSAGES[code] || MESSAGES.invalid_options };
}

// Unbiased: 0..n-1 এর একটি সংখ্যা, crypto দিয়ে, rejection sampling।
function randomIndex(n) {
  if (!Number.isInteger(n) || n < 1 || n > 256) throw new Error('bad n');
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (!c || typeof c.getRandomValues !== 'function') throw new Error('no crypto');
  // একটি byte-এর পরিসর (256) থেকে n-এর সবচেয়ে বড় গুণিতক পর্যন্ত গ্রহণ
  const limit = 256 - (256 % n);
  const buf = new Uint8Array(1);
  for (;;) {
    c.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % n;
  }
}

// সব বাদ দেওয়ার পর একটি ধরনের অক্ষর-তালিকা।
export function buildCharset(category, excludeSimilar) {
  const base = CHARSETS[category];
  if (typeof base !== 'string') return '';
  if (!excludeSimilar) return base;
  let out = '';
  for (const ch of base) {
    if (!SIMILAR_CHARS.includes(ch)) out += ch;
  }
  return out;
}

// বিকল্প যাচাই। ফেরত: { ok:true, length, categories, excludeSimilar } বা fail।
export function validateOptions(options) {
  if (!options || typeof options !== 'object') return fail('invalid_options');
  const { length, categories, excludeSimilar } = options;

  if (!Number.isInteger(length) || length < PASSWORD_MIN_LENGTH || length > PASSWORD_MAX_LENGTH) {
    return fail('invalid_length');
  }
  if (!Array.isArray(categories)) return fail('invalid_options');
  const unique = [];
  for (const c of categories) {
    if (!CATEGORY_IDS.includes(c)) return fail('invalid_options');
    if (!unique.includes(c)) unique.push(c);
  }
  if (unique.length === 0) return fail('no_category');

  const exclude = excludeSimilar === true;
  for (const c of unique) {
    if (buildCharset(c, exclude).length === 0) return fail('charset_empty');
  }
  if (length < unique.length) return fail('length_too_short');

  return { ok: true, length, categories: unique, excludeSimilar: exclude };
}

// Fisher–Yates shuffle, crypto-based, unbiased।
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

// মূল API: নির্বাচিত ধরন থেকে প্রতিটি থেকে অন্তত একটি অক্ষর নিশ্চিত করে পাসওয়ার্ড বানায়।
// ফেরত: { ok:true, password } বা { ok:false, code, message }।
// password শুধু ফেরত মানে থাকে; এই ফাইল কোথাও সংরক্ষণ বা log করে না।
export function generatePassword(options) {
  const v = validateOptions(options);
  if (!v.ok) return v;

  try {
    const pools = v.categories.map((c) => buildCharset(c, v.excludeSimilar));
    const all = pools.join('');
    const chars = [];

    // প্রতিটি নির্বাচিত ধরন থেকে অন্তত একটি
    for (const pool of pools) chars.push(pool[randomIndex(pool.length)]);
    // বাকি অংশ সব নির্বাচিত ধরনের সম্মিলিত সেট থেকে
    while (chars.length < v.length) chars.push(all[randomIndex(all.length)]);

    shuffle(chars);
    return { ok: true, password: chars.join('') };
  } catch (error) {
    return fail('random_unavailable');
  }
}

// আনুমানিক শক্তি মূল্যায়ন। এটি নির্ভুল নিরাপত্তার গ্যারান্টি নয়।
// ফেরত: { level: 0..4, label, entropyBits } (entropy: অনুমান, দৈর্ঘ্য × log2(pool))।
export function estimateStrength(options) {
  const v = validateOptions(options);
  if (!v.ok) return { level: 0, label: 'অবৈধ', entropyBits: 0 };
  const poolSize = v.categories
    .map((c) => buildCharset(c, v.excludeSimilar).length)
    .reduce((a, b) => a + b, 0);
  const entropyBits = Math.round(v.length * Math.log2(poolSize));
  let level;
  if (entropyBits < 40) level = 1;
  else if (entropyBits < 60) level = 2;
  else if (entropyBits < 80) level = 3;
  else level = 4;
  const labels = ['', 'দুর্বল', 'মোটামুটি', 'ভালো', 'খুব শক্তিশালী'];
  return { level, label: labels[level], entropyBits };
}
