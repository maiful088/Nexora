// NEXORA — Logo Processing Engine
// ছবি যাচাই (MIME signal + magic number + MIME/format মিল + browser decode),
// বর্গাকার canvas-এ নতুন করে আঁকা, Logo আকার ও কেন্দ্রীভূত অবস্থানের হিসাব।
// কোনো নেটওয়ার্ক অনুরোধ, স্থায়ী সংরক্ষণ, SVG parsing বা dynamic code নেই।
// ছবি শুধু মেমরিতে থাকে। কোনো object URL তৈরি হয় না।

export const LOGO_MAX_BYTES = 5 * 1024 * 1024;
export const LOGO_OUTPUT_SIDE = 512;
export const LOGO_MIN_OUTPUT_SIDE = 16;
export const LOGO_MAX_OUTPUT_SIDE = 2048;
export const LOGO_SIZE_RATIOS = Object.freeze({ small: 0.10, medium: 0.14, large: 0.18 });
export const LOGO_DEFAULT_SIZE = 'medium';
export const LOGO_PADDING_RATIO = 0.10;

const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const MIME_TO_FORMAT = Object.freeze({
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/webp': 'webp',
});
const FORMAT_MIME = Object.freeze({ png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' });

const MESSAGES = {
  invalid_input: 'সঠিক ছবি নির্বাচন করুন',
  invalid_size: 'লোগোর আকার সঠিক নয়',
  invalid_file_type: 'শুধু PNG, JPG বা WebP ছবি দিন',
  file_too_large: 'ছবি ৫ MB-এর বেশি হতে পারবে না',
  empty_file: 'ফাইলটি খালি',
  invalid_image: 'ছবিটি সঠিক নয়',
  image_decode_failed: 'ছবিটি খোলা যায়নি',
  canvas_error: 'ছবি প্রক্রিয়া করা যায়নি',
  unsupported_browser: 'এই ব্রাউজারে ছবি প্রক্রিয়া সম্ভব নয়',
};

function fail(code) {
  return { ok: false, code, message: MESSAGES[code] || MESSAGES.canvas_error };
}

function ok(data) {
  return { ok: true, ...data };
}

function isPositiveInteger(n) {
  return Number.isInteger(n) && n > 0;
}

// আসল format চেনা: শুধু প্রথম কয়েকটি byte (magic number) দেখে।
// SVG, GIF ও অন্য সব কিছু 'unknown' বা 'gif' হিসেবে ফেরে।
export function detectFormat(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return 'unknown';
  const b = bytes;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
      b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'png';
  // JPEG: FF D8 FF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  // WebP: RIFF ???? WEBP
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
  // GIF: GIF8 (বাতিল তালিকায়)
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'gif';
  return 'unknown';
}

// MIME একটি সংকেত মাত্র। খালি বা ফাঁকা হলে true (magic number সিদ্ধান্ত নেবে)।
export function isMimeAllowed(type) {
  if (typeof type !== 'string' || type.trim() === '') return true;
  return ALLOWED_MIME.has(type.trim().toLowerCase());
}

// MIME থেকে প্রত্যাশিত format।
// - MIME ফাঁকা বা নেই → null (কোনো সংকেত নেই, magic number সিদ্ধান্ত নেবে)
// - অনুমোদিত MIME → png / jpeg / webp
// - অননুমোদিত MIME → 'unsupported'
export function expectedFormatForMime(type) {
  if (typeof type !== 'string' || type.trim() === '') return null;
  const key = type.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(MIME_TO_FORMAT, key) ? MIME_TO_FORMAT[key] : 'unsupported';
}

// MIME ও magic number দিয়ে detected format-এর মিল যাচাই।
// মিল না হলে 'invalid_file_type'। MIME ফাঁকা হলে যেকোনো বৈধ format গ্রহণ।
export function checkMimeFormatConsistency(type, format) {
  const expected = expectedFormatForMime(type);
  if (expected === null) return ok({ format });
  if (expected !== format) return fail('invalid_file_type');
  return ok({ format });
}

export function checkFileSize(size) {
  if (typeof size !== 'number' || !Number.isFinite(size) || size < 0) return fail('invalid_input');
  if (size === 0) return fail('empty_file');
  if (size > LOGO_MAX_BYTES) return fail('file_too_large');
  return ok({ size });
}

// QR-এর প্রস্থের অনুপাতে Logo-র বর্গ, padding ও কেন্দ্রীভূত অবস্থান।
// padding = Logo বর্গের প্রতি দিকে 10%; ছবি = বাকি অংশ।
export function computeLogoBox(qrWidth, sizeKey = LOGO_DEFAULT_SIZE) {
  if (!isPositiveInteger(qrWidth)) return fail('invalid_input');
  if (!Object.prototype.hasOwnProperty.call(LOGO_SIZE_RATIOS, sizeKey)) return fail('invalid_size');
  const ratio = LOGO_SIZE_RATIOS[sizeKey];
  const side = Math.round(qrWidth * ratio);
  const padding = Math.round(side * LOGO_PADDING_RATIO);
  const imageSide = side - 2 * padding;
  if (side < 1 || imageSide < 1) return fail('invalid_size');
  const offset = Math.floor((qrWidth - side) / 2);
  return ok({ sizeKey, ratio, side, padding, imageSide, x: offset, y: offset });
}

// ছবিকে বর্গের ভেতরে fit করা: আনুপাতিক scale, কেন্দ্রে, ফাঁক সাদা থাকে (crop নয়)।
export function fitSquare(srcWidth, srcHeight, outSide) {
  if (!isPositiveInteger(srcWidth) || !isPositiveInteger(srcHeight) || !isPositiveInteger(outSide)) {
    return fail('invalid_input');
  }
  const k = Math.min(outSide / srcWidth, outSide / srcHeight);
  const dw = srcWidth * k;
  const dh = srcHeight * k;
  return ok({ dx: (outSide - dw) / 2, dy: (outSide - dh) / 2, dw, dh });
}

function makeCanvas(side) {
  if (typeof document !== 'undefined' && document && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = side;
    canvas.height = side;
    return canvas;
  }
  if (typeof OffscreenCanvas === 'function') {
    return new OffscreenCanvas(side, side);
  }
  return null;
}

function releaseCanvas(canvas) {
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch (error) {
    // শুধু মুক্তির চেষ্টা; ব্যর্থ হলে কিছু করার নেই
  }
}

// Android Chrome-এ imageOrientation option থাকলে EXIF অনুযায়ী ঘোরানো হয়।
// option সমর্থিত না হলে ডিফল্ট দিয়ে আবার চেষ্টা।
async function decodeBitmap(blob) {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch (error) {
    if (error && error.name === 'TypeError') {
      return await createImageBitmap(blob);
    }
    throw error;
  }
}

// মূল কাজ: ফাইল যাচাই → MIME/format মিল → decode → বর্গ canvas-এ সাদা background সহ আঁকা।
// ফলাফল: { ok: true, format, sourceWidth, sourceHeight, outputSide, canvas }
export async function processLogoFile(file, options = {}) {
  let bitmap = null;
  let canvas = null;
  try {
    const requested = options && options.outputSide !== undefined ? options.outputSide : LOGO_OUTPUT_SIDE;
    if (!isPositiveInteger(requested) || requested < LOGO_MIN_OUTPUT_SIDE || requested > LOGO_MAX_OUTPUT_SIDE) {
      return fail('invalid_input');
    }

    if (!file || typeof file.arrayBuffer !== 'function') return fail('invalid_input');

    const sizeCheck = checkFileSize(file.size);
    if (!sizeCheck.ok) return sizeCheck;

    if (!isMimeAllowed(file.type)) return fail('invalid_file_type');

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length === 0) return fail('empty_file');
    if (bytes.length > LOGO_MAX_BYTES) return fail('file_too_large');

    const format = detectFormat(bytes);
    if (format === 'unknown' || format === 'gif') return fail('invalid_file_type');

    // MIME ও magic number অসঙ্গত হলে decode-এ যাওয়ার আগেই বাতিল
    const consistency = checkMimeFormatConsistency(file.type, format);
    if (!consistency.ok) return consistency;

    if (typeof createImageBitmap !== 'function' || typeof Blob !== 'function') {
      return fail('unsupported_browser');
    }

    const blob = new Blob([bytes], { type: FORMAT_MIME[format] });

    try {
      bitmap = await decodeBitmap(blob);
    } catch (error) {
      return fail('image_decode_failed');
    }
    if (!bitmap || !isPositiveInteger(bitmap.width) || !isPositiveInteger(bitmap.height)) {
      return fail('invalid_image');
    }

    canvas = makeCanvas(requested);
    if (!canvas) return fail('unsupported_browser');

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      releaseCanvas(canvas);
      return fail('canvas_error');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, requested, requested);

    const place = fitSquare(bitmap.width, bitmap.height, requested);
    if (!place.ok) {
      releaseCanvas(canvas);
      return fail('canvas_error');
    }
    ctx.drawImage(bitmap, place.dx, place.dy, place.dw, place.dh);

    return ok({
      format,
      sourceWidth: bitmap.width,
      sourceHeight: bitmap.height,
      outputSide: requested,
      canvas,
    });
  } catch (error) {
    if (canvas) releaseCanvas(canvas);
    return fail('canvas_error');
  } finally {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
  }
}

// ফলাফল থেকে canvas মুক্ত করা। ব্যবহার শেষে ডাকতে হবে।
export function cleanupLogo(result) {
  if (!result || typeof result !== 'object') return;
  if (result.canvas) releaseCanvas(result.canvas);
  delete result.canvas;
}