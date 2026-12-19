// NEXORA — Text Toolkit UI (overlay tool sheet)
// সব গণনা ও রূপান্তর text-toolkit-engine.js-এ; এই ফাইল শুধু UI ও বার্তা দেখায়।
// সব লেখা textContent / value দিয়ে বসে; innerHTML ব্যবহার হয় না।
import { analyze, validateText, convertCase, cleanUp, MAX_CHARACTERS } from './text-toolkit-engine.js';

const CASE_BUTTONS = [
  { mode: 'upper', label: 'UPPER' },
  { mode: 'lower', label: 'lower' },
  { mode: 'title', label: 'Title' },
  { mode: 'sentence', label: 'Sentence' },
];

const STAT_ITEMS = [
  { key: 'words', label: 'শব্দ / Words' },
  { key: 'characters', label: 'অক্ষর / Characters' },
  { key: 'charactersNoSpaces', label: 'স্পেস বাদে / No spaces' },
  { key: 'lines', label: 'লাইন / Lines' },
  { key: 'sentences', label: 'বাক্য / Sentences' },
];

export function createTextToolkit() {
  const state = {
    text: '',
    error: '',
    feedback: '',
    feedbackKind: '', // 'ok' | 'error' | ''
    activeCase: '', // কোন কেস বোতাম শেষবার চাপা হয়েছে; টেক্সট নিজে বদলালে খালি হয়
  };
  let feedbackTimer = null;

  const root = document.createElement('div');
  root.className = 'tt';

  // Input --------------------------------------------------------------
  const inputWrap = document.createElement('label');
  inputWrap.className = 'tt__field';
  inputWrap.setAttribute('for', 'tt-input');
  const inputLabel = document.createElement('span');
  inputLabel.className = 'tt__label';
  inputLabel.textContent = 'টেক্সট / Text';
  const textarea = document.createElement('textarea');
  textarea.id = 'tt-input';
  textarea.className = 'tt__textarea';
  textarea.rows = 7;
  textarea.placeholder = 'এখানে টেক্সট লিখুন বা পেস্ট করুন…';
  textarea.spellcheck = false;
  textarea.setAttribute('aria-describedby', 'tt-error');
  inputWrap.append(inputLabel, textarea);

  const counter = document.createElement('div');
  counter.className = 'tt__counter';

  const errorLine = document.createElement('div');
  errorLine.id = 'tt-error';
  errorLine.className = 'tt__error';
  errorLine.setAttribute('role', 'alert');

  // Actions ------------------------------------------------------------
  const actionRow = document.createElement('div');
  actionRow.className = 'tt__actions';
  const copyButton = makeButton('কপি / Copy', 'tt__btn tt__btn--primary');
  const cleanButton = makeButton('পরিষ্কার / Clean up', 'tt__btn tt__btn--ghost');
  const clearButton = makeButton('মুছুন / Clear', 'tt__btn tt__btn--ghost');
  actionRow.append(copyButton, cleanButton, clearButton);

  // Case converter -----------------------------------------------------
  const caseLabel = document.createElement('div');
  caseLabel.className = 'tt__label';
  caseLabel.textContent = 'কেস পরিবর্তন / Case';
  const caseRow = document.createElement('div');
  caseRow.className = 'tt__cases';
  const caseButtons = CASE_BUTTONS.map(({ mode, label }) => {
    const btn = makeButton(label, 'tt__case');
    btn.dataset.mode = mode;
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => applyCase(mode));
    return btn;
  });
  caseRow.append(...caseButtons);

  // Live statistics ---------------------------------------------------
  const statGrid = document.createElement('div');
  statGrid.className = 'tt__stats';
  const statValues = {};
  for (const item of STAT_ITEMS) {
    const card = document.createElement('div');
    card.className = 'tt__stat';
    const value = document.createElement('div');
    value.className = 'tt__stat-value';
    value.textContent = '0';
    const label = document.createElement('div');
    label.className = 'tt__stat-label';
    label.textContent = item.label;
    card.append(value, label);
    statGrid.append(card);
    statValues[item.key] = value;
  }

  const feedbackLine = document.createElement('div');
  feedbackLine.className = 'tt__feedback';
  feedbackLine.setAttribute('aria-live', 'polite');

  root.append(inputWrap, counter, errorLine, actionRow, caseLabel, caseRow, statGrid, feedbackLine);

  // Helpers ------------------------------------------------------------

  function makeButton(label, className) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = label;
    return btn;
  }

  function setFeedback(message, kind) {
    state.feedback = message;
    state.feedbackKind = kind;
    clearTimeout(feedbackTimer);
    if (message) {
      feedbackTimer = setTimeout(() => {
        state.feedback = '';
        state.feedbackKind = '';
        render();
      }, 2500);
    }
    render();
  }

  // Core: text বদলালে সব হিসাব আবার ----------------------------------

  function setText(next) {
    state.text = next;
    const check = validateText(next);
    state.error = check.ok ? '' : check.error;
    render();
  }

  // ব্যবহারকারী নিজে টাইপ করলে আগের কেস নির্বাচন মুছে যায়
  function handleTyping() {
    state.activeCase = '';
    setText(textarea.value);
  }

  function applyCase(mode) {
    if (state.error) return;
    const r = convertCase(state.text, mode);
    if (r.ok) {
      setText(r.value);
      state.activeCase = mode;
      render();
    }
  }

  // Copy ---------------------------------------------------------------

  async function copyToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
    // পুরোনো ব্রাউজার: একটি অস্থায়ী textarea দিয়ে কপি
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.append(temp);
    temp.select();
    const ok = typeof document.execCommand === 'function' && document.execCommand('copy');
    temp.remove();
    return ok;
  }

  async function handleCopy() {
    if (state.error) return;
    if (state.text.trim() === '') {
      setFeedback('কপি করার মতো কোনো টেক্সট নেই', 'error');
      return;
    }
    try {
      const ok = await copyToClipboard(state.text);
      setFeedback(ok ? 'টেক্সট কপি হয়েছে ✔' : 'কপি করা যায়নি, আবার চেষ্টা করুন', ok ? 'ok' : 'error');
    } catch (error) {
      setFeedback('কপি করা যায়নি, অনুমতি বা ব্রাউজার সমস্যা হতে পারে', 'error');
    }
  }

  // Render -------------------------------------------------------------

  function render() {
    if (textarea.value !== state.text) textarea.value = state.text;
    textarea.classList.toggle('tt__textarea--error', Boolean(state.error));
    textarea.setAttribute('aria-invalid', String(Boolean(state.error)));
    errorLine.textContent = state.error;

    const stats = state.error ? null : analyze(state.text);
    const used = analyze(state.text).characters;
    counter.textContent = `${used.toLocaleString('en-US')} / ${MAX_CHARACTERS.toLocaleString('en-US')} অক্ষর`;
    counter.classList.toggle('tt__counter--over', Boolean(state.error));
    for (const item of STAT_ITEMS) {
      statValues[item.key].textContent = stats ? String(stats[item.key]) : '—';
    }

    const disabled = Boolean(state.error);
    for (const btn of caseButtons) {
      btn.disabled = disabled;
      const active = btn.dataset.mode === state.activeCase;
      btn.classList.toggle('tt__case--active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    cleanButton.disabled = disabled;
    copyButton.disabled = disabled;

    feedbackLine.textContent = state.feedback;
    feedbackLine.className = `tt__feedback${state.feedbackKind ? ` tt__feedback--${state.feedbackKind}` : ''}`;
  }

  // Events -------------------------------------------------------------

  textarea.addEventListener('input', handleTyping);
  copyButton.addEventListener('click', handleCopy);
  clearButton.addEventListener('click', () => {
    state.activeCase = '';
    setText('');
    setFeedback('', '');
    textarea.focus();
  });
  cleanButton.addEventListener('click', () => {
    if (state.error) return;
    state.activeCase = '';
    setText(cleanUp(state.text));
    setFeedback('পরিষ্কার করা হয়েছে', 'ok');
  });

  render();
  return root;
}