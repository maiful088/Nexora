
// NEXORA — Explore page UI
import { CATEGORIES } from '../data/tools.js';
import { searchTools } from '../search.js';
import { createToolCard, createStateBox } from './components.js';
import { openTool } from '../features/tools/tool-sheet.js';

const state = { query: '', category: 'all' };
let els = null;

function render() {
  const results = searchTools(state);

  els.chips.querySelectorAll('button[data-category]').forEach((chip) => {
    chip.setAttribute('aria-pressed', String(chip.dataset.category === state.category));
  });

  els.clear.hidden = state.query === '';

  if (results.length === 0) {
    els.count.textContent = 'No tools found';
    els.list.replaceChildren(
      createStateBox({
        title: 'কোনো ফলাফল নেই / No results found',
        message: 'Try a different word or category.',
        icon: 'search',
        actionLabel: 'Clear search',
        onAction: resetFilters,
      })
    );
    return;
  }

  els.count.textContent = results.length === 1 ? '1 tool' : `${results.length} tools`;

  els.list.replaceChildren(
    ...results.map((tool) =>
      createToolCard(tool, {
        onOpen: (selectedTool) => openTool(selectedTool.id),
      })
    )
  );
}

function resetFilters() {
  state.query = '';
  state.category = 'all';
  els.input.value = '';
  render();
}

// Home থেকে Explore-এ query/category পাঠানোর জন্য
export function showInExplore({ query = '', category = 'all' } = {}) {
  state.query = query;
  state.category = category;

  if (els) {
    els.input.value = query;
    render();
  }
}

export function initExplore() {
  const page = document.querySelector('[data-page="explore"]');
  if (!page) throw new Error('Explore page not found');

  els = {
    input: page.querySelector('#explore-search'),
    clear: page.querySelector('#explore-clear'),
    chips: page.querySelector('#explore-chips'),
    count: page.querySelector('#explore-count'),
    list: page.querySelector('#explore-list'),
  };

  if (Object.values(els).some((node) => !node)) {
    throw new Error('Explore elements missing');
  }

  els.chips.replaceChildren(
    ...CATEGORIES.map((category) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.dataset.category = category.id;
      chip.textContent = category.label;
      return chip;
    })
  );

  els.chips.addEventListener('click', (event) => {
    const chip = event.target.closest('button[data-category]');
    if (!chip) return;

    state.category = chip.dataset.category;
    render();
  });

  els.input.addEventListener('input', () => {
    state.query = els.input.value;
    render();
  });

  els.input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') els.input.blur();
  });

  els.clear.addEventListener('click', () => {
    state.query = '';
    els.input.value = '';
    render();
    els.input.focus();
  });

  els.input.value = state.query;
  render();
}
