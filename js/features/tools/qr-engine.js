// NEXORA — QR Engine (pure logic)
// কোনো DOM নেই। library factory ও TextEncoder বাইরে থেকে dependency হিসেবে আসে।
// কোনো network request, persistent storage বা dynamic code execution নেই।

export const QR_MAX_INPUT_CHARS = 500;

const MESSAGES = {
  empty: 'এখানে কিছু লিখুন',
  too_long: 'লেখা ৫০০ অক্ষরের বেশি হতে পারবে না',
  invalid_url: 'শুধু http:// বা https:// দিয়ে শুরু হওয়া ঠিকানা দিন',
  invalid_phone: 'ফোন নম্বরে শুধু সংখ্যা ও শুরুতে + থাকতে পারে, ৬ থেকে ১৫ অঙ্ক',
  invalid_email: 'সঠিক ইমেইল ঠিকানা লিখুন',
  invalid_wifi_ssid: 'Wi-Fi নাম (SSID) দিতে হবে',
  invalid_wifi_password: 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে',
  invalid_wifi_security: 'Wi-Fi নিরাপত্তার ধরন বৈধ নয়',
  capacity_exceeded: 'এই লেখা QR-এ ধরছে না। লেখা ছোট করুন',
  unsupported_browser: 'এই ব্রাউজারে বাংলা QR তৈরি সম্ভব নয়',
  library_error: 'QR তৈরি করা যায়নি, আবার চেষ্টা করুন',
  invalid_input: 'সঠিক ইনপুট দিন',
  unknown_mode: 'অজানা QR ধরন',
};

const OVERFLOW_PREFIX = 'code length overflow.';
const URL_PROTOCOLS = new Set(['http:', 'https:']);
const PHONE_PATTERN = /^\+?\d{6,15}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WIFI_SECURITY = new Set(['WPA', 'WEP', 'nopass']);

function fail(code) {
  return { ok: false, code, message: MESSAGES[code] || MESSAGES.library_error };
}

function ok(data) {
  return { ok: true, ...data };
}

// অক্ষর (code point) গণনা; ইমোজি ও বাংলা যুক্তবর্ণে Array.from সঠিক সংখ্যা দেয়
function charCount(text) {
  return Array.from(text).length;
}

// library-র capacity ব্যর্থতা শুধু এই string দিয়ে চিহ্নিত হয়
function isOverflow(error) {
  return typeof error === 'string' && error.startsWith(OVERFLOW_PREFIX);
}

// UTF-8 byte তৈরি। প্রতিটি byte 0–255 কিনা যাচাই হয়।
export function utf8Bytes(text, encoder) {
  if (!encoder || typeof encoder.encode !== 'function') return fail('unsupported_browser');
  if (typeof text !== 'string') return fail('invalid_input');
  if (typeof text.isWellFormed === 'function' && !text.isWellFormed()) return fail('invalid_input');
  const bytes = Array.from(encoder.encode(text));
  for (const b of bytes) {
    if (!Number.isInteger(b) || b < 0 || b > 255) return fail('library_error');
  }
  return ok({ bytes });
}

// Wi-Fi-র বিশেষ অক্ষর escape: \ ; , : "
export function escapeWifi(value) {
  return value.replace(/[\\;,:"]/g, (ch) => '\\' + ch);
}

// mode অনুযায়ী payload তৈরি ও validation
export function buildPayload(mode, fields = {}) {
  if (!fields || typeof fields !== 'object') return fail('invalid_input');

  switch (mode) {
    case 'text': {
      if (typeof fields.text !== 'string') return fail('invalid_input');
      const text = fields.text;
      if (text.trim() === '') return fail('empty');
      if (charCount(text) > QR_MAX_INPUT_CHARS) return fail('too_long');
      return ok({ payload: text });
    }

    case 'url': {
      if (typeof fields.url !== 'string') return fail('invalid_input');
      const value = fields.url.trim();
      if (value === '') return fail('empty');
      let parsed;
      try {
        parsed = new URL(value);
      } catch (error) {
        return fail('invalid_url');
      }
      if (!URL_PROTOCOLS.has(parsed.protocol)) return fail('invalid_url');
      if (charCount(value) > QR_MAX_INPUT_CHARS) return fail('too_long');
      return ok({ payload: value });
    }

    case 'phone': {
      if (typeof fields.phone !== 'string') return fail('invalid_input');
      const value = fields.phone.trim();
      if (value === '') return fail('empty');
      if (!PHONE_PATTERN.test(value)) return fail('invalid_phone');
      return ok({ payload: 'tel:' + value });
    }

    case 'email': {
      if (typeof fields.email !== 'string') return fail('invalid_input');
      const value = fields.email.trim();
      if (value === '') return fail('empty');
      if (charCount(value) > QR_MAX_INPUT_CHARS) return fail('too_long');
      if (!EMAIL_PATTERN.test(value)) return fail('invalid_email');
      return ok({ payload: 'mailto:' + value });
    }

    case 'wifi': {
      const ssid = typeof fields.ssid === 'string' ? fields.ssid : '';
      if (ssid.trim() === '') return fail('invalid_wifi_ssid');
      if (charCount(ssid) > QR_MAX_INPUT_CHARS) return fail('too_long');
      const security = fields.security;
      if (!WIFI_SECURITY.has(security)) return fail('invalid_wifi_security');
      if (security === 'nopass') {
        return ok({ payload: `WIFI:T:nopass;S:${escapeWifi(ssid)};;` });
      }
      const password = typeof fields.password === 'string' ? fields.password : '';
      if (password === '') return fail('invalid_wifi_password');
      if (charCount(password) > QR_MAX_INPUT_CHARS) return fail('too_long');
      if (security === 'WPA' && charCount(password) < 8) return fail('invalid_wifi_password');
      return ok({
        payload: `WIFI:T:${security};S:${escapeWifi(ssid)};P:${escapeWifi(password)};;`,
      });
    }

    default:
      return fail('unknown_mode');
  }
}

// payload → matrix। ECC: logo OFF = M, logo ON = H।
// deps.factory: vendored qrcode factory; deps.encoder: TextEncoder-সদৃশ object।
// প্রতিটি version 1 থেকে 40 পর্যন্ত নির্দিষ্টভাবে চেষ্টা হয়; ছোট version আগে।
export function encodeMatrix(payload, options, deps) {
  const logo = Boolean(options && options.logo);
  const factory = deps && deps.factory;
  const encoder = deps && deps.encoder;

  if (typeof payload !== 'string' || payload === '') return fail('empty');
  if (typeof factory !== 'function') return fail('library_error');

  const probe = utf8Bytes(payload, encoder);
  if (!probe.ok) return probe;
  const byteLength = probe.bytes.length;

  // library-র qr8BitByte এখন থেকে আমাদের UTF-8 encoder ব্যবহার করবে।
  factory.stringToBytes = (s) => {
    const result = utf8Bytes(s, encoder);
    if (!result.ok) throw new Error('utf8 encode failed');
    return result.bytes;
  };

  const ecc = logo ? 'H' : 'M';
  let qr = null;
  let version = 0;

  for (let t = 1; t <= 40; t += 1) {
    try {
      const candidate = factory(t, ecc);
      candidate.addData(payload, 'Byte');
      candidate.make();
      qr = candidate;
      version = t;
      break;
    } catch (error) {
      if (isOverflow(error)) continue; // এই version-এ ধরেনি, পরেরটি চেষ্টা
      return fail('library_error'); // অন্য যে কোনো ত্রুটি: capacity নয়
    }
  }

  if (!qr) return fail('capacity_exceeded');

  let n;
  try {
    n = qr.getModuleCount();
  } catch (error) {
    return fail('library_error');
  }
  if (n !== version * 4 + 17) return fail('library_error');

  const modules = [];
  try {
    for (let r = 0; r < n; r += 1) {
      const row = new Array(n);
      for (let c = 0; c < n; c += 1) {
        row[c] = qr.isDark(r, c) === true;
      }
      modules.push(row);
    }
  } catch (error) {
    return fail('library_error');
  }

  return ok({ ecc, version, moduleCount: n, byteLength, modules });
}