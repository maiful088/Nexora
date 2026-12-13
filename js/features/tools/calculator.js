// NEXORA — Calculator UI (overlay tool sheet)
// হিসাবের সব কাজ calculator-engine.js-এ; এই ফাইল শুধু UI ও ইনপুট দেখে।
import { evaluate } from './calculator-engine.js';

const MAX_INPUT = 80;

// বাটন: [label, action, variant]
const KEYS = [
  ['C', 'clear', 'func'],
  ['⌫', 'delete', 'func'],
  ['%', '%', 'func'],
  ['÷', '÷', 'op'],
  ['7', '7'], ['8', '8'], ['9', '9'], ['×', '×', 'op'],
  ['4', '4'], ['5', '5'], ['6', '6'], ['−', '−', 'op'],
  ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+', 'op'],
  ['(', '(', 'func'], ['0', '0'], ['.', '.'], [')', ')', 'func'],
];
const EQUALS = ['=', 'equals', 'equals'];

const OPERATORS = new Set(['+', '−', '×', '÷']);

export function createCalculator() {
  const state = { expr: '', justEvaluated: false, error: '' };

  const root = document.createElement('div');
  root.className = 'calc';

  const display = document.createElement('div');
  display.className = 'calc__display';
  display.setAttribute('aria-live', 'polite');
  const exprLine = document.createElement('div');
  exprLine.className = 'calc__expr';
  const resultLine = document.createElement('div');
  resultLine.className = 'calc__result';
  display.append(exprLine, resultLine);

  const pad = document.createElement('div');
  pad.className = 'calc__pad';

  function render() {
    exprLine.textContent = state.expr || '0';
    if (state.error) {
      resultLine.textContent = state.error;
      resultLine.classList.add('calc__result--error');
      return;
    }
    resultLine.classList.remove('calc__result--error');
    if (!state.expr) {
      resultLine.textContent = '';
      return;
    }
    const preview = evaluate(state.expr);
    resultLine.textContent = preview.ok && !state.justEvaluated ? `= ${preview.value}` : '';
  }

  function append(token) {
    if (state.justEvaluated) {
      // "=" এর পরে সংখ্যা লিখলে নতুন হিসাব; অপারেটর লিখলে ফলাফলের উপর চলবে
      if (!OPERATORS.has(token) && token !== '%' && token !== ')') {
        state.expr = '';
      }
      state.justEvaluated = false;
    }
    if (state.expr.length >= MAX_INPUT) return;
    state.error = '';
    state.expr += token;
    render();
  }

  function clear() {
    state.expr = '';
    state.justEvaluated = false;
    state.error = '';
    render();
  }

  function remove() {
    if (state.error) {
      state.error = '';
    } else if (state.justEvaluated) {
      clear();
      return;
    }
    state.expr = state.expr.slice(0, -1);
    state.justEvaluated = false;
    render();
  }

  function equals() {
    if (!state.expr) return;
    const result = evaluate(state.expr);
    if (result.ok) {
      state.expr = result.value;
      state.justEvaluated = true;
      state.error = '';
    } else {
      state.error = result.error;
      state.justEvaluated = false;
    }
    render();
  }

  const actions = {
    clear,
    delete: remove,
    equals,
  };

  function makeKey([label, value, variant], ariaLabel) {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = `calc__key${variant ? ` calc__key--${variant}` : ''}`;
    key.textContent = label;
    if (ariaLabel) key.setAttribute('aria-label', ariaLabel);
    key.addEventListener('click', () => {
      if (actions[value]) actions[value]();
      else append(value);
    });
    return key;
  }

  const ARIA = {
    '÷': 'ভাগ', '×': 'গুণ', '−': 'বিয়োগ', '+': 'যোগ', '%': 'শতাংশ',
    '(': 'বাম বন্ধনী', ')': 'ডান বন্ধনী', '.': 'দশমিক', '⌫': 'মুছুন', 'C': 'সব মুছুন', '=': 'সমান',
  };

  pad.append(...KEYS.map((k) => makeKey(k, ARIA[k[0]])));
  pad.append(makeKey(EQUALS, ARIA['=']));

  root.append(display, pad);
  render();
  return root;
}