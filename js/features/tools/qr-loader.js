// NEXORA — QR library loader (browser only)
// vendored qrcode.js একটি hidden same-origin iframe-এ লোড হয়।
// মূল window-তে "qrcode" global তৈরি হয় না। সফল load-এর Promise cache হয়,
// ব্যর্থ হলে cache মুছে যায় এবং পরের বার নতুন করে চেষ্টা করা যায়।

const LIBRARY_SRC = 'js/vendor/qrcode-generator/qrcode.js';
const LOAD_TIMEOUT_MS = 8000;
const LOAD_FAILED_MESSAGE = 'QR লাইব্রেরি লোড করা যায়নি';

let loadPromise = null;

function failure(reason) {
  return { ok: false, code: 'library_error', message: LOAD_FAILED_MESSAGE, reason };
}

function attemptLoad() {
  return new Promise((resolve) => {
    if (!document || !document.body) {
      resolve(failure('document_unavailable'));
      return;
    }

    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('tabindex', '-1');
    frame.style.display = 'none';

    let settled = false;
    let timer = null;

    const removeFrame = () => {
      if (frame.parentNode) frame.parentNode.removeChild(frame);
    };

    const settle = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!result.ok) removeFrame();
      resolve(result);
    };

    timer = setTimeout(() => {
      settle(failure('timeout'));
    }, LOAD_TIMEOUT_MS);

    frame.onload = () => {
      try {
        const win = frame.contentWindow;
        const factory = win ? win.qrcode : undefined;
        if (typeof factory === 'function') {
          settle({ ok: true, factory });
        } else {
          settle(failure('factory_missing'));
        }
      } catch (error) {
        settle(failure('frame_access_error'));
      }
    };

    frame.onerror = () => {
      settle(failure('frame_error'));
    };

    frame.srcdoc =
      '<!doctype html><html><body>' +
      `<script src="${LIBRARY_SRC}"><\/script>` +
      '</body></html>';

    document.body.appendChild(frame);
  });
}

// ফলাফল: { ok: true, factory } অথবা { ok: false, code, message, reason }
export function loadQrFactory() {
  if (loadPromise) return loadPromise;

  const current = attemptLoad().then((result) => {
    if (!result.ok && loadPromise === current) {
      loadPromise = null; // ব্যর্থ হলে পরের বার নতুন চেষ্টা
    }
    return result;
  });

  loadPromise = current;
  return loadPromise;
}