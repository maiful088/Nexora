// NEXORA — My Space page UI (Phase 02B: shell only)
import { createStateBox } from './components.js';

export function initMySpace() {
  const page = document.querySelector('[data-page="my-space"]');
  if (!page) throw new Error('My Space page not found');

  const root = page.querySelector('#myspace-root');
  if (!root) throw new Error('My Space root element missing');

  root.replaceChildren(
    createStateBox({
      kind: 'empty',
      icon: 'inbox',
      title: 'My Space প্রস্তুত / My Space is ready',
      message: 'ব্যক্তিগত features পরবর্তী আপডেটে আসবে। / Personal features will arrive in a later update.',
    })
  );
}