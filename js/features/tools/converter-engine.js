// NEXORA — Unit Converter engine (pure logic, no DOM, no eval, no floating-point Number)
// সব হিসাব exact rational (BigInt numerator / denominator) দিয়ে হয়।
// শেষে ফলাফল ১২ decimal place পর্যন্ত round-half-up করে দেখানো হয়।
import { CATEGORIES } from './converter-data.js';

const DP = 12; // সর্বোচ্চ দশমিক ঘর
const MAX_INPUT_LENGTH = 30;
const MAX_INTEGER_DIGITS = 30;

class ConvError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const MESSAGES = {
  empty: '',
  invalid: 'সঠিক সংখ্যা লিখুন (যেমন 12.5)',
  too_long: 'সংখ্যাটি অনেক লম্বা',
  negative: 'এই ইউনিটে ঋণাত্মক মান অনুমোদিত নয়',
  absolute_zero: 'এই তাপমাত্রা পরম শূন্যের (absolute zero) নিচে, তাই অবৈধ',
  unknown_category: 'অজানা ক্যাটাগরি',
  unknown_unit: 'অজানা ইউনিট',
  too_large: 'ফলাফল অনেক বড়',
};

// Rational arithmetic (BigInt) -------------------------------------------

function gcd(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y) {
    [x, y] = [y, x % y];
  }
  return x;
}

function rat(n, d = 1n) {
  if (d === 0n) throw new ConvError('invalid', MESSAGES.invalid);
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d) || 1n;
  return { n: n / g, d: d / g };
}

const ratAdd = (a, b) => rat(a.n * b.d + b.n * a.d, a.d * b.d);
const ratSub = (a, b) => rat(a.n * b.d - b.n * a.d, a.d * b.d);
const ratMul = (a, b) => rat(a.n * b.n, a.d * b.d);
const ratDiv = (a, b) => {
  if (b.n === 0n) throw new ConvError('invalid', MESSAGES.invalid);
  return rat(a.n * b.d, a.d * b.n);
};

// Parsing ----------------------------------------------------------------

// ইউজারের ইনপুট: শুধু সাধারণ দশমিক সংখ্যা। "-", "+", "1e5", "1.2.3", "12a" — সব অবৈধ।
const DECIMAL_PATTERN = /^-?(\d+\.?\d*|\.\d+)$/;

function parseDecimal(text) {
  if (typeof text !== 'string') throw new ConvError('invalid', MESSAGES.invalid);
  const s = text.trim();
  if (s.length === 0 || s.length > MAX_INPUT_LENGTH) {
    throw new ConvError(s.length === 0 ? 'empty' : 'too_long', MESSAGES[s.length === 0 ? 'empty' : 'too_long']);
  }
  if (!DECIMAL_PATTERN.test(s)) throw new ConvError('invalid', MESSAGES.invalid);

  const negative = s.startsWith('-');
  const body = negative ? s.slice(1) : s;
  const [intPart = '', fracPart = ''] = body.split('.');
  const digits = (intPart || '0') + fracPart;
  const n = BigInt(digits) * (negative ? -1n : 1n);
  const d = 10n ** BigInt(fracPart.length);
  return rat(n, d);
}

// Factor-এর জন্য: "0.0254" বা "5/18"
function parseFactor(text) {
  if (text.includes('/')) {
    const [a, b] = text.split('/');
    return ratDiv(parseDecimal(a), parseDecimal(b));
  }
  return parseDecimal(text);
}

// Formatting --------------------------------------------------------------

// round-half-up to DP decimals, শেষের শূন্য বাদ
function formatRational(r) {
  if (r.n === 0n) return '0';
  const negative = r.n < 0n;
  const n = negative ? -r.n : r.n;
  const scale = 10n ** BigInt(DP);
  const scaled = (n * scale * 2n + r.d) / (2n * r.d); // floor(n*10^DP/d + 1/2)

  const intPart = scaled / scale;
  const fracPart = (scaled % scale).toString().padStart(DP, '0').replace(/0+$/, '');

  if (intPart.toString().length > MAX_INTEGER_DIGITS) {
    throw new ConvError('too_large', MESSAGES.too_large);
  }
  const body = fracPart ? `${intPart}.${fracPart}` : intPart.toString();
  if (body === '0') return '0';
  return negative ? `-${body}` : body;
}

// Temperature ------------------------------------------------------------

const C_TO_K = parseDecimal('273.15');
const F_OFFSET = parseDecimal('459.67'); // °F = (K × 9/5) − 459.67

const TEMPERATURE = {
  celsius: {
    toKelvin: (v) => ratAdd(v, C_TO_K),
    fromKelvin: (k) => ratSub(k, C_TO_K),
  },
  fahrenheit: {
    // K = (°F + 459.67) × 5/9
    toKelvin: (v) => ratMul(ratAdd(v, F_OFFSET), rat(5n, 9n)),
    // °F = K × 9/5 − 459.67
    fromKelvin: (k) => ratSub(ratMul(k, rat(9n, 5n)), F_OFFSET),
  },
  kelvin: {
    toKelvin: (v) => v,
    fromKelvin: (k) => k,
  },
};

// Lookup -----------------------------------------------------------------

export function listCategories() {
  return CATEGORIES.map(({ id, name }) => ({ id, name }));
}

export function getCategory(categoryId) {
  const cat = CATEGORIES.find((c) => c.id === categoryId);
  if (!cat) throw new ConvError('unknown_category', MESSAGES.unknown_category);
  return cat;
}

function getUnit(cat, unitId) {
  const unit = cat.units.find((u) => u.id === unitId);
  if (!unit) throw new ConvError('unknown_unit', MESSAGES.unknown_unit);
  return unit;
}

// Public API -------------------------------------------------------------

// convert("length", "inch", "cm", "2.5") → { ok: true, value: "6.35" }
// ব্যর্থ হলে { ok: false, code, error }; খালি ইনপুটে code = "empty"
export function convert(categoryId, fromId, toId, input) {
  try {
    const cat = getCategory(categoryId);
    const from = getUnit(cat, fromId);
    const to = getUnit(cat, toId);

    const value = parseDecimal(input);
    if (!cat.allowNegative && value.n < 0n) {
      throw new ConvError('negative', MESSAGES.negative);
    }

    let result;
    if (cat.kind === 'temperature') {
      const kelvin = TEMPERATURE[from.id].toKelvin(value);
      if (kelvin.n < 0n) throw new ConvError('absolute_zero', MESSAGES.absolute_zero);
      result = TEMPERATURE[to.id].fromKelvin(kelvin);
    } else {
      // value × (from→base) ÷ (to→base)
      const base = ratMul(value, parseFactor(from.factor));
      result = ratDiv(base, parseFactor(to.factor));
    }
    return { ok: true, value: formatRational(result) };
  } catch (error) {
    if (error instanceof ConvError) {
      return { ok: false, code: error.code, error: error.message };
    }
    return { ok: false, code: 'invalid', error: MESSAGES.invalid };
  }
}