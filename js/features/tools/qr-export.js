// NEXORA — QR PNG export (Sub-step 5.2: PNG Blob)
// একটি canvas থেকে PNG Blob তৈরি করে। Canvas পড়ে শুধু toBlob কল করে;
// canvas পরিবর্তন করে না, নতুন canvas তৈরি করে না, কোথাও সংরক্ষণ করে না।
// কোনো network, storage, eval, Function বা innerHTML নেই।

export const EXPORT_MIME = 'image/png';
export const EXPORT_MAX_PX = 4096;
export const EXPORT_DEFAULT_TIMEOUT_MS = 5000;
export const EXPORT_MIN_TIMEOUT_MS = 2000;
export const EXPORT_MAX_TIMEOUT_MS = 10000;

const EXPORT_MESSAGES = Object.freeze({
  invalid_canvas: 'ছবির মাপ বৈধ নয়',
  unsupported_browser: 'এই ব্রাউজারে PNG তৈরি সম্ভব নয়',
  export_failed: 'ছবি তৈরি করা যায়নি',
  export_timeout: 'সময় শেষ, আবার চেষ্টা করুন',
});

function exportFail(code) {
  return { ok: false, code, message: EXPORT_MESSAGES[code] || EXPORT_MESSAGES.export_failed };
}

function isPositiveInt(n) {
  return Number.isInteger(n) && n > 0;
}

// timeout যাচাই: বৈধ সীমার বাইরে বা অবৈধ হলে ডিফল্ট।
export function resolveTimeout(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return EXPORT_DEFAULT_TIMEOUT_MS;
  if (value < EXPORT_MIN_TIMEOUT_MS || value > EXPORT_MAX_TIMEOUT_MS) return EXPORT_DEFAULT_TIMEOUT_MS;
  return value;
}

// canvas-এর প্রাথমিক যাচাই। canvas পড়া বা পরিবর্তন হয় না।
export function validateExportCanvas(canvas) {
  if (!canvas || typeof canvas !== 'object') return exportFail('invalid_canvas');
  const { width, height } = canvas;
  if (!isPositiveInt(width) || !isPositiveInt(height)) return exportFail('invalid_canvas');
  if (width > EXPORT_MAX_PX || height > EXPORT_MAX_PX) return exportFail('invalid_canvas');
  if (typeof canvas.toBlob !== 'function') return exportFail('unsupported_browser');
  return { ok: true, width, height };
}

// মূল API: canvas → PNG Blob।
// একবারই resolve হয়; timeout-এর পরের callback উপেক্ষিত।
// কোনো uncaught exception বাইরে আসে না।
export function canvasToPngBlob(canvas, options) {
  return new Promise((resolve) => {
    let settled = false;
    let timer = null;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      resolve(result);
    };

    try {
      const check = validateExportCanvas(canvas);
      if (!check.ok) {
        finish(check);
        return;
      }

      const opts = options && typeof options === 'object' ? options : {};
      const timeoutMs = resolveTimeout(opts.timeoutMs);

      timer = setTimeout(() => {
        finish(exportFail('export_timeout'));
      }, timeoutMs);

      canvas.toBlob((blob) => {
        if (settled) return;
        if (!blob || typeof blob !== 'object') {
          finish(exportFail('export_failed'));
          return;
        }
        if (blob.type !== EXPORT_MIME) {
          finish(exportFail('export_failed'));
          return;
        }
        if (!(typeof blob.size === 'number') || blob.size <= 0) {
          finish(exportFail('export_failed'));
          return;
        }
        finish({ ok: true, blob, width: check.width, height: check.height });
      }, EXPORT_MIME);
    } catch (error) {
      finish(exportFail('export_failed'));
    }
  });
}
// ===================================================================
// Sub-step 5.3 · PNG filename
// ===================================================================
// ফরম্যাট: nexora-qr-YYYY-MM-DD.png (স্থানীয় তারিখ)।
// শুধু ASCII অক্ষর। কোনো ব্যবহারকারী-প্রদত্ত অংশ নেই।

export const EXPORT_FILENAME_PREFIX = 'nexora-qr-';
export const EXPORT_FILENAME_EXT = '.png';
export const EXPORT_FALLBACK_FILENAME = 'nexora-qr.png';

function padTwo(n) {
  return n < 10 ? '0' + n : String(n);
}

// date: Date object। ডিফল্ট: বর্তমান সময়।
// অবৈধ date হলে EXPORT_FALLBACK_FILENAME।
export function exportFilename(date) {
  const d = arguments.length === 0 ? new Date() : date;
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) {
    return EXPORT_FALLBACK_FILENAME;
  }
  const year = d.getFullYear();
  const month = padTwo(d.getMonth() + 1);
  const day = padTwo(d.getDate());
  return EXPORT_FILENAME_PREFIX + year + '-' + month + '-' + day + EXPORT_FILENAME_EXT;
}
// ===================================================================
// Sub-step 5.4 · PNG download
// ===================================================================
// Blob থেকে একটি অস্থায়ী object URL, একটি <a download> click, তারপর
// ১০ সেকেন্ড পরে URL মুক্ত। কোনো network, storage বা innerHTML নেই।

export const DOWNLOAD_REVOKE_DELAY_MS = 10000;
export const DOWNLOAD_MAX_FILENAME_LENGTH = 120;

const DOWNLOAD_MESSAGES = Object.freeze({
  invalid_blob: 'ছবি ডাউনলোডের জন্য বৈধ নয়',
  invalid_filename: 'ফাইলের নাম বৈধ নয়',
  unsupported_browser: 'এই ব্রাউজারে ডাউনলোড সম্ভব নয়',
  download_failed: 'ছবি ডাউনলোড করা যায়নি',
});

function downloadFail(code) {
  return { ok: false, code, message: DOWNLOAD_MESSAGES[code] || DOWNLOAD_MESSAGES.download_failed };
}

// filename যাচাই: শুধু [a-z0-9.-], .png দিয়ে শেষ, সর্বোচ্চ ১২০ অক্ষর,
// এবং ".png"-এর আগে অন্তত একটি অক্ষর (খালি basename নয়)।
export function validateDownloadFilename(name) {
  if (typeof name !== 'string') return false;
  if (name.length === 0 || name.length > DOWNLOAD_MAX_FILENAME_LENGTH) return false;
  if (!/^[a-z0-9.\-]+$/.test(name)) return false;
  if (!name.endsWith(EXPORT_FILENAME_EXT)) return false;
  const basename = name.slice(0, name.length - EXPORT_FILENAME_EXT.length);
  if (basename.length === 0) return false;
  return true;
}

// Blob যাচাই: Blob, MIME image/png, size > 0।
export function validateDownloadBlob(blob) {
  if (typeof Blob !== 'function') return false;
  if (!(blob instanceof Blob)) return false;
  if (blob.type !== EXPORT_MIME) return false;
  if (!(typeof blob.size === 'number') || blob.size <= 0) return false;
  return true;
}

// একটি object URL একবারই মুক্ত হয়। delayMs পরে revokeObjectURL ডাকে।
// timer ব্যর্থ হলে তাৎক্ষণিক revoke, যাতে URL জমে না থাকে।
function scheduleRevoke(urlApi, url, delayMs) {
  let revoked = false;
  const revokeOnce = () => {
    if (revoked) return;
    revoked = true;
    try {
      urlApi.revokeObjectURL(url);
    } catch (error) {
      // শুধু মুক্তির চেষ্টা
    }
  };
  try {
    setTimeout(revokeOnce, delayMs);
  } catch (error) {
    revokeOnce();
  }
}

// মূল API: PNG Blob → ব্রাউজার ডাউনলোড।
// filename না দিলে exportFilename() ব্যবহৃত হয়।
// ফলাফল: { ok: true, filename, size } অথবা { ok: false, code, message }
export function downloadPng(blob, filename) {
  let url = null;
  let anchor = null;
  try {
    if (!validateDownloadBlob(blob)) return downloadFail('invalid_blob');

    let name;
    if (filename === undefined || filename === null || filename === '') {
      name = exportFilename();
    } else {
      name = filename;
    }
    if (!validateDownloadFilename(name)) return downloadFail('invalid_filename');

    const urlApi = typeof URL === 'function' || (typeof URL === 'object' && URL)
      ? URL
      : null;
    if (!urlApi || typeof urlApi.createObjectURL !== 'function' ||
        typeof urlApi.revokeObjectURL !== 'function') {
      return downloadFail('unsupported_browser');
    }
    if (typeof document === 'undefined' || !document ||
        typeof document.createElement !== 'function' || !document.body) {
      return downloadFail('unsupported_browser');
    }

    url = urlApi.createObjectURL(blob);

    anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();

    return { ok: true, filename: name, size: blob.size };
  } catch (error) {
    return downloadFail('download_failed');
  } finally {
    if (anchor && anchor.parentNode) {
      try {
        anchor.parentNode.removeChild(anchor);
      } catch (error) {
        // DOM থেকে সরানো ব্যর্থ হলেও চলবে
      }
    }
    if (url !== null) {
      scheduleRevoke(URL, url, DOWNLOAD_REVOKE_DELAY_MS);
    }
  }
}
// ===================================================================
// Sub-step 5.5 · PNG share (Web Share API)
// ===================================================================
// Blob থেকে একটি File তৈরি করে navigator.share() দিয়ে স্থানীয় Share Sheet খোলে।
// কোনো server বা network নেই। share() শুধু user click handler থেকে কল করতে হবে।

export const SHARE_TITLE = 'NEXORA QR';

const SHARE_MESSAGES = Object.freeze({
  invalid_blob: 'ছবি শেয়ারের জন্য বৈধ নয়',
  invalid_filename: 'ফাইলের নাম বৈধ নয়',
  share_unsupported: 'এই ব্রাউজারে শেয়ার সুবিধা নেই',
  share_files_unsupported: 'এই ব্রাউজারে ছবি শেয়ার করা সম্ভব নয়',
  share_failed: 'শেয়ার করা যায়নি, আবার চেষ্টা করুন',
  share_cancelled: 'শেয়ার বাতিল করা হয়েছে',
});

function shareFail(code) {
  const base = { ok: false, code, message: SHARE_MESSAGES[code] || SHARE_MESSAGES.share_failed };
  if (code === 'share_cancelled') base.cancelled = true;
  return base;
}

// Share সুবিধা আছে কিনা: navigator.share ও navigator.canShare দুটোই function।
export function hasShareApi() {
  if (typeof navigator === 'undefined' || !navigator) return false;
  return typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
}

// File তৈরি: Blob ও filename যাচাইয়ের পরে। File না থাকলে null।
export function createPngFile(blob, filename) {
  if (!validateDownloadBlob(blob)) return null;
  const name = filename === undefined || filename === '' ? exportFilename() : filename;
  if (!validateDownloadFilename(name)) return null;
  if (typeof File !== 'function') return null;
  try {
    return new File([blob], name, { type: EXPORT_MIME });
  } catch (error) {
    return null;
  }
}

// ফাইল শেয়ার সমর্থিত কিনা: canShare({ files }) true হতে হবে।
export function canSharePngFile(file) {
  try {
    return navigator.canShare({ files: [file] }) === true;
  } catch (error) {
    return false;
  }
}

// মূল API: PNG Blob শেয়ার।
// শুধু user click handler থেকে await করুন। async, তাই Promise ফেরত।
// ফলাফল:
//   { ok: true, filename }
//   { ok: false, code, message } (invalid_blob, invalid_filename, share_unsupported,
//                                  share_files_unsupported, share_failed)
//   { ok: false, code: 'share_cancelled', message, cancelled: true }
export async function sharePng(blob, filename) {
  try {
    if (!validateDownloadBlob(blob)) return shareFail('invalid_blob');

    const name = filename === undefined || filename === '' ? exportFilename() : filename;
    if (!validateDownloadFilename(name)) return shareFail('invalid_filename');

    if (!hasShareApi()) return shareFail('share_unsupported');

    const file = createPngFile(blob, name);
    if (!file) return shareFail('share_files_unsupported');

    if (!canSharePngFile(file)) return shareFail('share_files_unsupported');

    await navigator.share({ files: [file], title: SHARE_TITLE });
    return { ok: true, filename: name };
  } catch (error) {
    if (error && error.name === 'AbortError') return shareFail('share_cancelled');
    return shareFail('share_failed');
  }
}
// ===================================================================
// Sub-step 5.6 · Copy QR image (Clipboard API)
// ===================================================================
// PNG Blob-কে ClipboardItem হিসেবে clipboard-এ লেখে।
// navigator.clipboard.write() শুধু user click handler থেকে সরাসরি কল করতে হবে।
// কোনো server, storage বা network নেই।

const COPY_IMAGE_MESSAGES = Object.freeze({
  invalid_blob: 'ছবি কপির জন্য বৈধ নয়',
  copy_image_unsupported: 'এই ব্রাউজারে ছবি কপি করা সম্ভব নয়',
  copy_image_permission: 'ছবি কপি করার অনুমতি পাওয়া যায়নি',
  copy_image_failed: 'ছবি কপি করা যায়নি, আবার চেষ্টা করুন',
});

function copyImageFail(code) {
  return { ok: false, code, message: COPY_IMAGE_MESSAGES[code] || COPY_IMAGE_MESSAGES.copy_image_failed };
}

// Clipboard image লেখার সুবিধা আছে কিনা।
export function hasClipboardImageApi() {
  if (typeof navigator === 'undefined' || !navigator) return false;
  if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function') return false;
  if (typeof ClipboardItem !== 'function') return false;
  return true;
}

// PNG সমর্থিত কিনা: ClipboardItem.supports('image/png') থাকলে সেটি, না থাকলে true ধরা হয়।
export function clipboardSupportsPng() {
  try {
    if (typeof ClipboardItem.supports === 'function') {
      return ClipboardItem.supports('image/png') === true;
    }
    return true;
  } catch (error) {
    return false;
  }
}

// মূল API: PNG Blob → clipboard-এ ছবি।
// click handler থেকে কোনো await-এর আগে সরাসরি কল করুন।
// ফলাফল: { ok: true } অথবা { ok: false, code, message }
export async function copyPngImage(blob) {
  try {
    if (!validateDownloadBlob(blob)) return copyImageFail('invalid_blob');

    if (!hasClipboardImageApi()) return copyImageFail('copy_image_unsupported');
    if (!clipboardSupportsPng()) return copyImageFail('copy_image_unsupported');

    const item = new ClipboardItem({ [EXPORT_MIME]: blob });
    await navigator.clipboard.write([item]);
    return { ok: true };
  } catch (error) {
    if (error && error.name === 'NotAllowedError') return copyImageFail('copy_image_permission');
    if (error && error.name === 'SecurityError') return copyImageFail('copy_image_permission');
    return copyImageFail('copy_image_failed');
  }
}

// Sub-step 5.7 — Copy QR Content

const COPY_TEXT_MESSAGES = Object.freeze({
  invalid_content: 'কপি করার মতো কোনো লেখা নেই',
  copy_text_unsupported: 'এই ব্রাউজারে লেখা কপি করা সম্ভব নয়',
  copy_text_permission: 'লেখা কপি করার অনুমতি পাওয়া যায়নি',
  copy_text_failed: 'লেখা কপি করা যায়নি, আবার চেষ্টা করুন',
});

function copyTextFail(code) {
  return {
    ok: false,
    code,
    message: COPY_TEXT_MESSAGES[code] || COPY_TEXT_MESSAGES.copy_text_failed,
  };
}

export async function copyQrContent(content) {
  try {
    if (typeof content !== 'string' || content.length === 0) {
      return copyTextFail('invalid_content');
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator ||
      !navigator.clipboard ||
      typeof navigator.clipboard.writeText !== 'function'
    ) {
      return copyTextFail('copy_text_unsupported');
    }

    await navigator.clipboard.writeText(content);
    return { ok: true };
  } catch (error) {
    if (
      error &&
      (error.name === 'NotAllowedError' || error.name === 'SecurityError')
    ) {
      return copyTextFail('copy_text_permission');
    }

    return copyTextFail('copy_text_failed');
  }
}
