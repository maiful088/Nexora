// NEXORA — Tool sheet: টুল খোলা/বন্ধ করার একক জায়গা (overlay)
// Android Back চাপলে আগে sheet বন্ধ হয়, অ্যাপ বা পেজ বদলায় না।
import { createCalculator } from './calculator.js';

const TOOL_FACTORIES = {
  calculator: { title: 'Calculator', create: createCalculator },
};

let sheet = null;
let body = null;
let titleNode = null;
let closeButton = null;
let lastTrigger = null;
let pushedHistory = false;

function isOpen() {
  return sheet && !sheet.hidden;
}

// history থেকে ফেরা (Back) বা বাটন — দুটোই এই একটি জায়গা দিয়ে যায়
function hideSheet({ fromHistory }) {
  if (!isOpen()) return;
  sheet.hidden = true;
  body.replaceChildren();
  document.body.classList.remove('tool-open');
  if (!fromHistory && pushedHistory) {
    pushedHistory = false;
    history.back();
  }
  pushedHistory = false;
  if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
  lastTrigger = null;
}

export function openTool(toolId, trigger = document.activeElement) {
  const entry = TOOL_FACTORIES[toolId];
  if (!entry || !sheet) return;

  lastTrigger = trigger;
  titleNode.textContent = entry.title;
  body.replaceChildren(entry.create());
  sheet.hidden = false;
  document.body.classList.add('tool-open');

  if (!pushedHistory) {
    history.pushState({ nexoraTool: toolId }, '', window.location.href);
    pushedHistory = true;
  }
  closeButton.focus();
}

export function initToolSheet() {
  sheet = document.getElementById('tool-sheet');
  body = document.getElementById('tool-sheet-body');
  titleNode = document.getElementById('tool-sheet-title');
  closeButton = document.getElementById('tool-sheet-close');
  if (!sheet || !body || !titleNode || !closeButton) throw new Error('Tool sheet elements missing');

  closeButton.addEventListener('click', () => hideSheet({ fromHistory: false }));

  // Android Back বা browser back: sheet খোলা থাকলে শুধু সেটি বন্ধ হবে
  window.addEventListener('popstate', () => {
    if (isOpen()) hideSheet({ fromHistory: true });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) hideSheet({ fromHistory: false });
  });
}