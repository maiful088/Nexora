// NEXORA — Password Generator UI (PG.3, সংশোধিত)
// সব হিসাব password-engine.js-এ। এই ফাইল শুধু UI দেখে।
// Password শুধু memory-তে থাকে; localStorage/sessionStorage/console/URL-এ যায় না।
// innerHTML, eval, new Function নেই; শুধু textContent ও createElement।
import {
  generatePassword,
  estimateStrength,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_DEFAULT_LENGTH,
} from './password-engine.js';

const CATEGORIES = [
  { id: 'uppercase', label: 'বড় হাতের (A–Z)' },
  { id: 'lowercase', label: 'ছোট হাতের (a–z)' },
  { id: 'numbers', label: 'সংখ্যা (0–9)' },
  { id: 'symbols', label: 'চিহ্ন (!@#…)' },
];
const STRENGTH_CLASS = ['', 'weak', 'fair', 'good', 'strong'];

export function createPasswordGenerator() {
  // শুধু memory; বন্ধ হলে root সরিয়ে দেওয়া হয়।
  const state = {
    length: PASSWORD_DEFAULT_LENGTH,
    categories: { uppercase: true, lowercase: true, numbers: true, symbols: true },
    excludeSimilar: false,
    password: '',
  };

  const root = document.createElement('div');
  root.className = 'pwg';

  // ---------- দৈর্ঘ্য ----------
  const lenWrap = document.createElement('div');
  lenWrap.className = 'pwg__block';
  const lenHead = document.createElement('div');
  lenHead.className = 'pwg__row';
  const lenLabel = document.createElement('span');
  lenLabel.className = 'pwg__label';
  lenLabel.textContent = 'দৈর্ঘ্য';
  const lenValue = document.createElement('span');
  lenValue.className = 'pwg__value';
  lenHead.append(lenLabel, lenValue);
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.className = 'pwg__range';
  slider.min = String(PASSWORD_MIN_LENGTH);
  slider.max = String(PASSWORD_MAX_LENGTH);
  slider.step = '1';
  slider.value = String(state.length);
  slider.setAttribute('aria-label', 'পাসওয়ার্ডের দৈর্ঘ্য');
  slider.addEventListener('input', () => {
    state.length = Number(slider.value);
    onOptionsChanged();
  });
  lenWrap.append(lenHead, slider);

  // ---------- ধরন (checkbox) ----------
  const catWrap = document.createElement('div');
  catWrap.className = 'pwg__block';
  const catBoxes = {};
  for (const c of CATEGORIES) {
    const lab = document.createElement('label');
    lab.className = 'pwg__check';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = state.categories[c.id];
    cb.addEventListener('change', () => {
      state.categories[c.id] = cb.checked;
      onOptionsChanged();
    });
    const txt = document.createElement('span');
    txt.textContent = c.label;
    lab.append(cb, txt);
    catBoxes[c.id] = cb;
    catWrap.append(lab);
  }

  // ---------- similar অক্ষর বাদ ----------
  const simWrap = document.createElement('div');
  simWrap.className = 'pwg__block';
  const simLab = document.createElement('label');
  simLab.className = 'pwg__check';
  const simBox = document.createElement('input');
  simBox.type = 'checkbox';
  simBox.checked = state.excludeSimilar;
  simBox.addEventListener('change', () => {
    state.excludeSimilar = simBox.checked;
    onOptionsChanged();
  });
  const simTxt = document.createElement('span');
  simTxt.textContent = 'একই রকম দেখতে অক্ষর বাদ (O, 0, I, l, 1, |)';
  simLab.append(simBox, simTxt);
  simWrap.append(simLab);

  // ---------- Generate ----------
  const generateBtn = document.createElement('button');
  generateBtn.type = 'button';
  generateBtn.className = 'pwg__btn pwg__btn--primary';
  generateBtn.textContent = 'নতুন পাসওয়ার্ড তৈরি করুন';
  generateBtn.addEventListener('click', () => onGenerate());

  // ---------- আউটপুট ----------
  const outWrap = document.createElement('div');
  outWrap.className = 'pwg__block';
  const output = document.createElement('input');
  output.type = 'text';
  output.readOnly = true;
  output.className = 'pwg__output';
  output.setAttribute('aria-label', 'তৈরি পাসওয়ার্ড');
  output.setAttribute('autocomplete', 'off');
  output.setAttribute('spellcheck', 'false');
  output.placeholder = 'এখানে পাসওয়ার্ড দেখাবে';

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'pwg__btn';
  copyBtn.textContent = 'কপি করুন';
  copyBtn.disabled = true;
  copyBtn.addEventListener('click', () => onCopy());

  // ---------- Strength ----------
  const strengthWrap = document.createElement('div');
  strengthWrap.className = 'pwg__block';
  const strengthBar = document.createElement('div');
  strengthBar.className = 'pwg__bar';
  const strengthFill = document.createElement('div');
  strengthFill.className = 'pwg__fill';
  strengthBar.append(strengthFill);
  const strengthText = document.createElement('div');
  strengthText.className = 'pwg__hint';
  strengthText.setAttribute('aria-live', 'polite');
  strengthWrap.append(strengthBar, strengthText);

  // ---------- Status ও note ----------
  const status = document.createElement('div');
  status.className = 'pwg__status';
  status.setAttribute('aria-live', 'polite');
  const note = document.createElement('div');
  note.className = 'pwg__hint';
  note.textContent = 'Strength একটি আনুমানিক মূল্যায়ন; এটি নিশ্চিত নিরাপত্তার গ্যারান্টি নয়। পাসওয়ার্ড কোথাও সংরক্ষিত হয় না।';

  root.append(lenWrap, catWrap, simWrap, generateBtn, outWrap, strengthWrap, status, note);
  outWrap.append(output, copyBtn);

  // ---------- সহায়ক ফাংশন ----------
  function setStatus(text, kind = '') {
    status.textContent = text;
    status.className = 'pwg__status' + (kind ? ' pwg__status--' + kind : '');
  }

  function currentOptions() {
    const categories = Object.keys(state.categories).filter((k) => state.categories[k]);
    return { length: state.length, categories, excludeSimilar: state.excludeSimilar };
  }

  // বিকল্প বদলালে আগের পাসওয়ার্ড বাতিল (দৈর্ঘ্য/ধরন আর মেলে না)
  function onOptionsChanged() {
    lenValue.textContent = String(state.length);
    updateStrength();
    if (state.password) {
      clearPassword();
      setStatus('বিকল্প বদলেছে। নতুন পাসওয়ার্ড তৈরি করুন।');
    }
  }

  function updateStrength() {
    const s = estimateStrength(currentOptions());
    strengthFill.className = 'pwg__fill' + (STRENGTH_CLASS[s.level] ? ' pwg__fill--' + STRENGTH_CLASS[s.level] : '');
    strengthFill.style.width = (s.level * 25) + '%';
    strengthText.textContent = s.level === 0
      ? 'শক্তি: অবৈধ বিকল্প'
      : `শক্তি (আনুমানিক): ${s.label}`;
  }

  // পাসওয়ার্ড memory থেকে ও UI থেকে মুছে ফেলা
  function clearPassword() {
    state.password = '';
    output.value = '';
    copyBtn.disabled = true;
  }

  function onGenerate() {
    const r = generatePassword(currentOptions());
    if (!r.ok) {
      clearPassword();
      setStatus(r.message, 'error');
      return;
    }
    state.password = r.password;
    output.value = r.password;
    copyBtn.disabled = false;
    setStatus('নতুন পাসওয়ার্ড তৈরি হয়েছে।', 'ok');
  }

  // Clipboard API: সরাসরি click handler থেকে; সফল হলে success, ব্যর্থ হলে error।
  function onCopy() {
    if (!state.password) return;
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    if (!nav || !nav.clipboard || typeof nav.clipboard.writeText !== 'function') {
      setStatus('এই ব্রাউজারে কপি সুবিধা নেই। পাসওয়ার্ড হাতে নির্বাচন করে কপি করুন।', 'error');
      return;
    }
    nav.clipboard.writeText(state.password).then(
      () => setStatus('পাসওয়ার্ড কপি হয়েছে।', 'ok'),
      () => setStatus('কপি করা যায়নি। অনুমতি বা ব্রাউজার সেটিং দেখুন।', 'error')
    );
  }

  // ---------- প্রাথমিক অবস্থা ----------
  lenValue.textContent = String(state.length);
  updateStrength();

  // Disposal: tool sheet বন্ধ হলে পাসওয়ার্ড মুছে যায়
  root.addEventListener('pwg:dispose', () => clearPassword());

  return root;
}
