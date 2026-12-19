// NEXORA — QR Generator UI (Sub-step 5.9.1)
// সব QR কাজ আগের modules-এ। এই ফাইল শুধু UI, ইনপুট ও অবস্থা দেখে।
// Preview ও PNG একই final composed canvas থেকে তৈরি।
// পাসওয়ার্ড বা লোগো কোথাও persist হয় না। innerHTML, eval, new Function নেই।
import { buildPayload, encodeMatrix, QR_MAX_INPUT_CHARS } from './qr-engine.js';
import { loadQrFactory } from './qr-loader.js';
import { processLogoFile, cleanupLogo, computeLogoBox } from './logo-engine.js';
import {
  renderQrCanvas,
  composeLogoCanvas,
  cleanupComposed,
  moduleCountFor,
  COMPOSE_DEFAULT_SIZE,
  RENDER_QUIET_MODULES,
  RENDER_MAX_CANVAS_PX,
} from './qr-compose.js';
import { ICON_MIN_SIDE } from './qr-icons.js';
import {
  canvasToPngBlob,
  downloadPng,
  sharePng,
  copyPngImage,
  copyQrContent,
} from './qr-export.js';

const MODES = [
  { id: 'text', label: 'টেক্সট' },
  { id: 'url', label: 'URL' },
  { id: 'phone', label: 'ফোন' },
  { id: 'email', label: 'ইমেইল' },
  { id: 'wifi', label: 'Wi-Fi' },
];
const SIZES = [
  { id: 'small', label: 'ছোট' },
  { id: 'medium', label: 'মাঝারি' },
  { id: 'large', label: 'বড়' },
];
// Wi-Fi নিরাপত্তা ধরন: মান অবশ্যই qr-engine.js-এর WIFI_SECURITY-এর সাথে মেলে।
const WIFI_SECURITY_OPTIONS = [
  { id: 'WPA', label: 'WPA / WPA2' },
  { id: 'WEP', label: 'WEP' },
  { id: 'nopass', label: 'খোলা নেটওয়ার্ক (পাসওয়ার্ড নেই)' },
];
const WIFI_DEFAULT_SECURITY = 'WPA';
const WIFI_NOPASS = 'nopass';
const MODE_LABEL = { text: 'টেক্সট', url: 'URL', phone: 'ফোন', email: 'ইমেইল', wifi: 'Wi-Fi' };
const MIN_CELL = 4;
const MAX_CELL_SEARCH = 200;

// লোগোর কেন্দ্রীয় বর্গ যেন icon-এর ন্যূনতম আকার পায়, এবং canvas 4096px-এর মধ্যে থাকে,
// এমন প্রথম cellSize বেছে নেয়। না পেলে null।
function pickCellSize(version, sizeKey) {
  const n = moduleCountFor(version);
  for (let c = MIN_CELL; c <= MAX_CELL_SEARCH; c++) {
    const totalPx = (n + 2 * RENDER_QUIET_MODULES) * c;
    if (totalPx > RENDER_MAX_CANVAS_PX) return null;
    const logo = computeLogoBox(n * c, sizeKey);
    if (logo && logo.ok === true && logo.imageSide >= ICON_MIN_SIDE) return c;
  }
  return null;
}

export function createQrGenerator() {
  const state = {
    mode: 'text',
    sizeKey: COMPOSE_DEFAULT_SIZE,
    busy: false,
    result: null,      // { payload, version, cellSize, mode, sizeKey, composed, blob }
    logo: null,        // processLogoFile-এর ফল (canvas সহ), শুধু memory-তে
    previewUrl: null,  // শুধু প্রিভিউ ছবির object URL
  };

  const root = document.createElement('div');
  root.className = 'qrg';

  // ---------- মোড ও আকার ----------
  const modeRow = document.createElement('div');
  modeRow.className = 'qrg__modes';
  const modeButtons = MODES.map((m) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'qrg__chip';
    b.textContent = m.label;
    b.dataset.mode = m.id;
    b.addEventListener('click', () => setMode(m.id));
    modeRow.append(b);
    return b;
  });

  // ---------- ইনপুট ফিল্ড ----------
  const fieldsBox = document.createElement('div');
  fieldsBox.className = 'qrg__fields';
  const inputs = {};
  const addField = (key, labelText, type, placeholder, maxLen) => {
    const wrap = document.createElement('label');
    wrap.className = 'qrg__field';
    const lab = document.createElement('span');
    lab.className = 'qrg__label';
    lab.textContent = labelText;
    const input = document.createElement(type === 'textarea' ? 'textarea' : 'input');
    if (type !== 'textarea') input.type = type;
    input.className = 'qrg__input';
    input.placeholder = placeholder;
    input.autocomplete = 'off';
    input.spellcheck = false;
    if (maxLen) input.maxLength = maxLen;
    input.addEventListener('input', () => onInput());
    wrap.append(lab, input);
    inputs[key] = { wrap, input };
    fieldsBox.append(wrap);
  };
  addField('text', 'লেখা', 'textarea', 'যেকোনো লেখা লিখুন', QR_MAX_INPUT_CHARS);
  addField('url', 'লিংক', 'url', 'https://example.com', QR_MAX_INPUT_CHARS);
  addField('phone', 'ফোন নম্বর', 'tel', '+8801XXXXXXXXX', 32);
  addField('email', 'ইমেইল', 'email', 'name@example.com', QR_MAX_INPUT_CHARS);
  addField('ssid', 'Wi-Fi নাম (SSID)', 'text', 'Home-WiFi', QR_MAX_INPUT_CHARS);
  addField('password', 'Wi-Fi পাসওয়ার্ড (সংরক্ষিত হয় না)', 'password', 'পাসওয়ার্ড', QR_MAX_INPUT_CHARS);

  // Wi-Fi নিরাপত্তা: শুধু নির্ধারিত <select>, free-text নয়।
  const securityWrap = document.createElement('label');
  securityWrap.className = 'qrg__field';
  const securityLabel = document.createElement('span');
  securityLabel.className = 'qrg__label';
  securityLabel.textContent = 'নিরাপত্তা ধরন';
  const securitySelect = document.createElement('select');
  securitySelect.className = 'qrg__input qrg__select';
  for (const opt of WIFI_SECURITY_OPTIONS) {
    const o = document.createElement('option');
    o.value = opt.id;
    o.textContent = opt.label;
    securitySelect.append(o);
  }
  securitySelect.value = WIFI_DEFAULT_SECURITY;
  securitySelect.addEventListener('change', () => onSecurityChange());
  securityWrap.append(securityLabel, securitySelect);
  inputs.security = { wrap: securityWrap, input: securitySelect };
  fieldsBox.append(securityWrap);

  // ---------- লোগো ----------
  const logoBox = document.createElement('div');
  logoBox.className = 'qrg__logo';
  const logoInput = document.createElement('input');
  logoInput.type = 'file';
  logoInput.accept = 'image/png,image/jpeg,image/webp';
  logoInput.className = 'qrg__file';
  const logoName = document.createElement('div');
  logoName.className = 'qrg__hint';
  logoName.textContent = 'লোগো নেই। কেন্দ্রে ডিফল্ট আইকন বসবে।';
  const logoClear = document.createElement('button');
  logoClear.type = 'button';
  logoClear.className = 'qrg__btn qrg__btn--ghost';
  logoClear.textContent = 'লোগো সরান';
  logoClear.addEventListener('click', () => clearLogo());
  logoBox.append(logoInput, logoName, logoClear);

  const sizeRow = document.createElement('div');
  sizeRow.className = 'qrg__modes';
  const sizeButtons = SIZES.map((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'qrg__chip';
    b.textContent = s.label;
    b.dataset.size = s.id;
    b.addEventListener('click', () => setSize(s.id));
    sizeRow.append(b);
    return b;
  });

  // ---------- বাটন ও অবস্থা ----------
  const makeBtn = (label, cls) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    return b;
  };
  const generateBtn = makeBtn('QR তৈরি করুন', 'qrg__btn qrg__btn--primary');
  const actions = document.createElement('div');
  actions.className = 'qrg__actions';
  const dlBtn = makeBtn('PNG ডাউনলোড', 'qrg__btn');
  const shareBtn = makeBtn('শেয়ার', 'qrg__btn');
  const copyImgBtn = makeBtn('ছবি কপি', 'qrg__btn');
  const copyTxtBtn = makeBtn('লেখা কপি', 'qrg__btn qrg__btn--ghost');
  actions.append(dlBtn, shareBtn, copyImgBtn, copyTxtBtn);

  const statusLine = document.createElement('div');
  statusLine.className = 'qrg__status';
  statusLine.setAttribute('aria-live', 'polite');

  const previewBox = document.createElement('div');
  previewBox.className = 'qrg__preview';

  root.append(modeRow, fieldsBox, logoBox, sizeRow, generateBtn, statusLine, previewBox, actions);

  // ---------- সহায়ক ----------
  function setStatus(text, kind = '') {
    statusLine.textContent = text;
    statusLine.className = 'qrg__status' + (kind ? ' qrg__status--' + kind : '');
  }

  // Wi-Fi-তে password field শুধু WPA/WEP-এ দেখাবে; nopass-এ লুকানো ও খালি।
  function isNopass() {
    return securitySelect.value === WIFI_NOPASS;
  }

  function renderFieldVisibility() {
    const show = (key, on) => { inputs[key].wrap.hidden = !on; };
    show('text', state.mode === 'text');
    show('url', state.mode === 'url');
    show('phone', state.mode === 'phone');
    show('email', state.mode === 'email');
    show('ssid', state.mode === 'wifi');
    show('security', state.mode === 'wifi');
    show('password', state.mode === 'wifi' && !isNopass());
  }

  function refreshButtons() {
    const hasResult = Boolean(state.result);
    for (const b of modeButtons) {
      b.classList.toggle('qrg__chip--active', b.dataset.mode === state.mode);
      b.disabled = state.busy;
    }
    for (const b of sizeButtons) {
      b.classList.toggle('qrg__chip--active', b.dataset.size === state.sizeKey);
      b.disabled = state.busy;
    }
    generateBtn.disabled = state.busy;
    logoInput.disabled = state.busy;
    logoClear.disabled = state.busy || !state.logo;
    for (const b of [dlBtn, shareBtn, copyImgBtn, copyTxtBtn]) {
      b.disabled = state.busy || !hasResult;
    }
    for (const key of Object.keys(inputs)) inputs[key].input.disabled = state.busy;
    renderFieldVisibility();
  }

  // প্রিভিউ ছবির object URL মুক্ত
  function clearPreview() {
    previewBox.replaceChildren();
    if (state.previewUrl) {
      URL.revokeObjectURL(state.previewUrl);
      state.previewUrl = null;
    }
  }

  // আগের ফলাফলের canvas, Blob ও প্রিভিউ মুক্ত
  function invalidateResult() {
    if (state.result) {
      cleanupComposed(state.result.composed);
      state.result = null;
    }
    clearPreview();
    setStatus('');
  }

  function setBusy(on) {
    state.busy = on;
    refreshButtons();
  }

  function setMode(id) {
    if (state.busy) return;
    state.mode = id;
    invalidateResult();
    refreshButtons();
  }

  function setSize(id) {
    if (state.busy) return;
    state.sizeKey = id;
    invalidateResult();
    refreshButtons();
  }

  function onInput() {
    if (state.result) invalidateResult();
    refreshButtons();
  }

  // নিরাপত্তা বদলালে ফলাফল বাতিল; nopass হলে password ফাঁকা করা।
  function onSecurityChange() {
    if (isNopass()) inputs.password.input.value = '';
    invalidateResult();
    refreshButtons();
  }

  // ---------- লোগো ----------
  async function onLogoPicked() {
    const file = logoInput.files && logoInput.files[0];
    if (!file || state.busy) return;
    setBusy(true);
    setStatus('লোগো প্রক্রিয়া হচ্ছে...');
    try {
      const r = await processLogoFile(file);
      if (!r || r.ok !== true) {
        setStatus((r && r.message) || 'লোগো গ্রহণ করা যায়নি', 'error');
        return;
      }
      if (state.logo) cleanupLogo(state.logo);
      state.logo = r;
      logoName.textContent = 'লোগো যুক্ত হয়েছে: ' + file.name;
      invalidateResult();
      setStatus('লোগো যুক্ত হয়েছে', 'ok');
    } catch (error) {
      setStatus('লোগো প্রক্রিয়া ব্যর্থ', 'error');
    } finally {
      logoInput.value = '';
      setBusy(false);
    }
  }

  function clearLogo() {
    if (state.busy) return;
    if (state.logo) cleanupLogo(state.logo);
    state.logo = null;
    logoName.textContent = 'লোগো নেই। কেন্দ্রে ডিফল্ট আইকন বসবে।';
    invalidateResult();
    refreshButtons();
  }

  logoInput.addEventListener('change', () => { onLogoPicked(); });

  // ---------- payload ও QR তৈরি ----------
  // nopass হলে password পাঠানো হয় না (খালি রাখা হয়)।
  function readFields() {
    const v = (k) => inputs[k].input.value;
    switch (state.mode) {
      case 'text': return { text: v('text') };
      case 'url': return { url: v('url') };
      case 'phone': return { phone: v('phone') };
      case 'email': return { email: v('email') };
      case 'wifi':
        return {
          ssid: v('ssid'),
          password: isNopass() ? '' : v('password'),
          security: securitySelect.value,
        };
      default: return {};
    }
  }

  async function generate() {
    if (state.busy) return;
    invalidateResult();

    // সব ইনপুট (Wi-Fi নিরাপত্তা সহ) buildPayload() যাচাই করে।
    const built = buildPayload(state.mode, readFields());
    if (!built || built.ok !== true) {
      setStatus((built && built.message) || 'ইনপুট সঠিক নয়', 'error');
      return;
    }

    setBusy(true);
    setStatus('QR তৈরি হচ্ছে...');
    let base = null;
    let composed = null;
    try {
      const factoryRes = await loadQrFactory();
      if (!factoryRes || factoryRes.ok !== true) {
        setStatus((factoryRes && factoryRes.message) || 'QR লাইব্রেরি লোড হয়নি', 'error');
        return;
      }

      // ডিফল্ট icon সবসময় থাকে, তাই ECC H (logo: true)।
      const enc = encodeMatrix(built.payload, { logo: true }, {
        factory: factoryRes.factory,
        encoder: new TextEncoder(),
      });
      if (!enc || enc.ok !== true) {
        setStatus((enc && enc.message) || 'QR তৈরি করা যায়নি', 'error');
        return;
      }

      const cellSize = pickCellSize(enc.version, state.sizeKey);
      if (cellSize === null) {
        setStatus('এই লেখার জন্য এই আকারে আইকন বসানো যায় না। ছোট আকার বা ছোট লেখা নিন।', 'error');
        return;
      }

      base = renderQrCanvas(enc.version, enc.modules, cellSize);
      if (!base || base.ok !== true) {
        setStatus((base && base.message) || 'QR আঁকা যায়নি', 'error');
        return;
      }

      const logoOpt = state.logo
        ? { kind: 'upload', canvas: state.logo.canvas }
        : { kind: 'mode' };
      composed = composeLogoCanvas(base, {
        version: enc.version,
        cellSize,
        mode: state.mode,
        sizeKey: state.sizeKey,
        logo: logoOpt,
      });
      cleanupComposed(base);
      base = null;
      if (!composed || composed.ok !== true) {
        setStatus((composed && composed.message) || 'আইকন বা লোগো যুক্ত করা যায়নি', 'error');
        composed = null;
        return;
      }

      // Preview ও PNG একই composed canvas থেকে।
      const blobRes = await canvasToPngBlob(composed.canvas);
      if (!blobRes || blobRes.ok !== true) {
        setStatus((blobRes && blobRes.message) || 'ছবি তৈরি করা যায়নি', 'error');
        cleanupComposed(composed);
        composed = null;
        return;
      }

      state.result = {
        payload: built.payload,
        version: enc.version,
        cellSize,
        mode: state.mode,
        sizeKey: state.sizeKey,
        composed,
        blob: blobRes.blob,
      };
      composed = null;
      renderPreview();
      setStatus(`QR তৈরি হয়েছে (${MODE_LABEL[state.mode]}, সংস্করণ ${state.result.version})`, 'ok');
    } catch (error) {
      if (base) cleanupComposed(base);
      if (composed) cleanupComposed(composed);
      setStatus('QR তৈরি করা যায়নি', 'error');
    } finally {
      setBusy(false);
    }
  }

  function renderPreview() {
    clearPreview();
    if (!state.result) return;
    const url = URL.createObjectURL(state.result.blob);
    state.previewUrl = url;
    const img = document.createElement('img');
    img.alt = 'QR কোড';
    img.className = 'qrg__img';
    img.src = url;
    previewBox.append(img);
  }

  generateBtn.addEventListener('click', () => { generate(); });

  // ---------- Action বাটন: সরাসরি click handler থেকে, কোনো আগের await নেই ----------
  dlBtn.addEventListener('click', () => {
    if (!state.result) return;
    const r = downloadPng(state.result.blob);
    setStatus(r.ok ? 'ডাউনলোড শুরু হয়েছে' : r.message, r.ok ? 'ok' : 'error');
  });

  shareBtn.addEventListener('click', () => {
    if (!state.result) return;
    sharePng(state.result.blob).then((r) => {
      if (r.ok) setStatus('শেয়ার সম্পন্ন', 'ok');
      else if (r.code === 'share_cancelled') setStatus('শেয়ার বাতিল হয়েছে');
      else setStatus(r.message, 'error');
    });
  });

  copyImgBtn.addEventListener('click', () => {
    if (!state.result) return;
    copyPngImage(state.result.blob).then((r) => {
      setStatus(r.ok ? 'ছবি কপি হয়েছে' : r.message, r.ok ? 'ok' : 'error');
    });
  });

  copyTxtBtn.addEventListener('click', () => {
    if (!state.result) return;
    copyQrContent(state.result.payload).then((r) => {
      setStatus(r.ok ? 'লেখা কপি হয়েছে' : r.message, r.ok ? 'ok' : 'error');
    });
  });

  // ---------- Disposal ----------
  // tool-sheet.js এখনো এই ইভেন্ট dispatch করে না; 5.9.3-এ যুক্ত হবে।
  root.addEventListener('qrg:dispose', () => {
    if (state.logo) cleanupLogo(state.logo);
    state.logo = null;
    invalidateResult();
  });

  refreshButtons();
  return root;
}
