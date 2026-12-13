
// NEXORA — App entry point
import { initNavigation } from './navigation.js';
import { hydrateIcons, createStateBox } from './ui/components.js';
import { initExplore } from './ui/explore.js';
import { initHome } from './ui/home.js';
import { initFlow } from './ui/flow.js';
import { initMySpace } from './ui/myspace.js';
import { initToolSheet } from './features/tools/tool-sheet.js';

// একটি পেজ ভেঙে গেলেও বাকি অ্যাপ ও নেভিগেশন চলবে
function safeInit(pageId, init) {
  try {
    init();
  } catch (error) {
    console.error(`NEXORA: "${pageId}" page failed to start`, error);

    const page = document.querySelector(`[data-page="${pageId}"]`);

    if (page) {
      page.append(
        createStateBox({
          kind: 'error',
          title: 'Something went wrong',
          message: 'This page could not load. Please try again.',
          actionLabel: 'Reload',
          onAction: () => window.location.reload(),
        })
      );
    }
  }
}

initNavigation();
hydrateIcons();

// Calculator overlay চালু করা
safeInit('tool-sheet', initToolSheet);

// পেজগুলো Initialize
safeInit('explore', initExplore);
safeInit('home', initHome);
safeInit('flow', initFlow);
safeInit('my-space', initMySpace);
