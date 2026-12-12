// NEXORA — FLOW page UI (Phase 02B: static shell only)
// FLOW-এর workflow কার্যকারিতা Phase 04-এ যুক্ত হবে। এই ফাইলে কোনো workflow logic নেই।
import { createStateBox } from './components.js';

export function initFlow() {
  const page = document.querySelector('[data-page="flow"]');
  if (!page) throw new Error('FLOW page not found');

  const root = page.querySelector('#flow-root');
  if (!root) throw new Error('FLOW root element missing');

  root.replaceChildren(
    createStateBox({
      kind: 'empty',
      icon: 'flow',
      title: 'FLOW শীঘ্রই আসছে / FLOW is coming soon',
      message: 'Workflow কার্যকারিতা Phase 04-এ যুক্ত হবে। / Workflow functionality arrives in Phase 04.',
    })
  );
}