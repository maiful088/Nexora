// NEXORA — Tool sheet: টুল খোলা/বন্ধ করার একক জায়গা (overlay)
// Android Back চাপলে আগে sheet বন্ধ হয়, অ্যাপ বা পেজ বদলায় না।
import { createCalculator } from './calculator.js';
import { createConverter } from './converter.js';
import { createTextToolkit } from './text-toolkit.js';
import { createQrGenerator } from './qr-generator.js';
import { createPasswordGenerator } from './password-generator.js';

const TOOL_FACTORIES = {
  calculator: { title: 'Calculator', create: createCalculator },
  'unit-converter': { title: 'Unit Converter', create: createConverter },
  'text-toolkit': { title: 'Text Toolkit', create: createTextToolkit },
  'qr-generator': { title: 'QR Generator', create: createQrGenerator },
  'password-generator': { title: 'Password Generator', create: createPasswordGenerator },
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

// body-তে থাকা tool root-কে dispose জানিয়ে body খালি করে।
// সংবেদনশীল ডেটা (পাসওয়ার্ড) মুছতে বন্ধ হওয়ার আগে ও নতুন tool বসানোর আগে ব্যবহৃত।
// body null হলে কিছু না করে ফেরত।
function disposeBody() {
  if (!body) return;
  const root = body.firstElementChild;
  if (root) root.dispatchEvent(new Event('pwg:dispose'));
  body.replaceChildren();
}

// history থেকে ফেরা (Back) বা বাটন — দুটোই এই একটি জায়গা দিয়ে যায়
function hideSheet({ fromHistory }) {
  if (!isOpen()) return;
  sheet.hidden = true;
  disposeBody();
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
  disposeBody();
  body.append(entry.create());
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