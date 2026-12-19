// NEXORA — Unit Converter UI (overlay tool sheet)
// সব হিসাব converter-engine.js-এ; এই ফাইল শুধু UI, ইনপুট ও বার্তা দেখায়।
import { CATEGORIES } from './converter-data.js';
import { convert } from './converter-engine.js';

const MAX_INPUT_LENGTH = 30;

export function createConverter() {
  const state = {
    categoryId: CATEGORIES[0].id,
    fromId: CATEGORIES[0].units[0].id,
    toId: CATEGORIES[0].units[1].id,
    input: '',
    result: '',
    error: '',
  };

  const root = document.createElement('div');
  root.className = 'conv';

  // Category chips -----------------------------------------------------
  const chipRow = document.createElement('div');
  chipRow.className = 'conv__chips';
  chipRow.setAttribute('role', 'radiogroup');
  chipRow.setAttribute('aria-label', 'ক্যাটাগরি / Category');

  // Converter card -----------------------------------------------------
  const card = document.createElement('div');
  card.className = 'conv__card';

  const unitRow = document.createElement('div');
  unitRow.className = 'conv__units';

  const fromField = makeSelectField('থেকে / From', 'conv-from');
  const swapButton = document.createElement('button');
  swapButton.type = 'button';
  swapButton.className = 'conv__swap';
  swapButton.setAttribute('aria-label', 'ইউনিট বদলান / Swap units');
  swapButton.textContent = '⇅';
  const toField = makeSelectField('তে / To', 'conv-to');
  unitRow.append(fromField.wrap, swapButton, toField.wrap);

  const inputWrap = document.createElement('label');
  inputWrap.className = 'conv__field';
  inputWrap.setAttribute('for', 'conv-input');
  const inputLabel = document.createElement('span');
  inputLabel.className = 'conv__label';
  inputLabel.textContent = 'মান / Value';
  const input = document.createElement('input');
  input.id = 'conv-input';
  input.className = 'conv__input';
  input.type = 'text';
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.placeholder = 'যেমন 12.5';
  input.maxLength = MAX_INPUT_LENGTH;
  input.setAttribute('aria-describedby', 'conv-error');
  inputWrap.append(inputLabel, input);

  const resultBox = document.createElement('div');
  resultBox.className = 'conv__result-box';
  resultBox.setAttribute('aria-live', 'polite');
  const resultLabel = document.createElement('span');
  resultLabel.className = 'conv__label';
  const resultValue = document.createElement('div');
  resultValue.className = 'conv__result';
  resultBox.append(resultLabel, resultValue);

  const errorLine = document.createElement('div');
  errorLine.id = 'conv-error';
  errorLine.className = 'conv__error';
  errorLine.setAttribute('role', 'alert');

  const actions = document.createElement('div');
  actions.className = 'conv__actions';
  const clearButton = document.createElement('button');
  clearButton.type = 'button';
  clearButton.className = 'conv__btn conv__btn--ghost';
  clearButton.textContent = 'মুছুন / Clear';
  actions.append(clearButton);

  card.append(unitRow, inputWrap, resultBox, errorLine, actions);
  root.append(chipRow, card);

  // Helpers ------------------------------------------------------------

  function makeSelectField(labelText, id) {
    const wrap = document.createElement('label');
    wrap.className = 'conv__field conv__field--select';
    wrap.setAttribute('for', id);
    const span = document.createElement('span');
    span.className = 'conv__label';
    span.textContent = labelText;
    const select = document.createElement('select');
    select.id = id;
    select.className = 'conv__select';
    wrap.append(span, select);
    return { wrap, select };
  }

  function currentCategory() {
    return CATEGORIES.find((c) => c.id === state.categoryId);
  }

  function fillSelect(select, units, selectedId) {
    select.replaceChildren(
      ...units.map((u) => {
        const opt = document.createElement('option');
        opt.value = u.id;
        opt.textContent = `${u.name} (${u.symbol})`;
        if (u.id === selectedId) opt.selected = true;
        return opt;
      })
    );
  }

  // Core: recompute result from current state -------------------------

  function recalc() {
    const cat = currentCategory();
    const trimmed = state.input.trim();
    state.result = '';
    state.error = '';
    if (trimmed === '') {
      // খালি ইনপুট: কোনো error নয়
    } else {
      const r = convert(cat.id, state.fromId, state.toId, trimmed);
      if (r.ok) {
        state.result = r.value;
      } else if (r.code !== 'empty') {
        state.error = r.error;
      }
    }
    render();
  }

  function unitSymbol(id) {
    const u = currentCategory().units.find((x) => x.id === id);
    return u ? u.symbol : '';
  }

  // Rendering ----------------------------------------------------------

  function renderChips() {
    chipRow.replaceChildren(
      ...CATEGORIES.map((c) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `conv__chip${c.id === state.categoryId ? ' conv__chip--active' : ''}`;
        chip.setAttribute('role', 'radio');
        chip.setAttribute('aria-checked', String(c.id === state.categoryId));
        chip.textContent = c.name;
        chip.addEventListener('click', () => selectCategory(c.id));
        return chip;
      })
    );
  }

  function render() {
    renderChips();
    const cat = currentCategory();
    fillSelect(fromField.select, cat.units, state.fromId);
    fillSelect(toField.select, cat.units, state.toId);
    if (input.value !== state.input) input.value = state.input;

    input.classList.toggle('conv__input--error', Boolean(state.error));
    input.setAttribute('aria-invalid', String(Boolean(state.error)));
    errorLine.textContent = state.error;

    resultLabel.textContent = `ফলাফল / Result (${unitSymbol(state.toId)})`;
    resultValue.textContent = state.result === '' ? '—' : `${state.result} ${unitSymbol(state.toId)}`;
    resultValue.classList.toggle('conv__result--empty', state.result === '');
  }

  // Events -------------------------------------------------------------

  function selectCategory(categoryId) {
    if (categoryId === state.categoryId) return;
    const cat = CATEGORIES.find((c) => c.id === categoryId);
    state.categoryId = cat.id;
    state.fromId = cat.units[0].id;
    state.toId = cat.units[1] ? cat.units[1].id : cat.units[0].id;
    // ক্যাটাগরি বদলালে পুরোনো মান নতুন ইউনিটে অর্থহীন, তাই মুছে যায়
    state.input = '';
    recalc();
  }

  input.addEventListener('input', () => {
    state.input = input.value.slice(0, MAX_INPUT_LENGTH);
    recalc();
  });

  fromField.select.addEventListener('change', () => {
    state.fromId = fromField.select.value;
    recalc();
  });

  toField.select.addEventListener('change', () => {
    state.toId = toField.select.value;
    recalc();
  });

  swapButton.addEventListener('click', () => {
    const previousResult = state.result;
    [state.fromId, state.toId] = [state.toId, state.fromId];
    // আগের ফলাফল নতুন ইনপুট হবে, যাতে Swap করলে উল্টো রূপান্তর দেখা যায়
    if (previousResult !== '') state.input = previousResult;
    recalc();
  });

  clearButton.addEventListener('click', () => {
    state.input = '';
    recalc();
    input.focus();
  });

  render();
  return root;
}