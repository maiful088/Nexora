// NEXORA — Navigation
// URL hash (#home, #explore, #flow, #my-space) দিয়ে পেজ বদলায়।
// এতে Android-এর Back বাটনও কাজ করে।

const PAGE_TITLES = {
  'home': 'Home',
  'explore': 'Explore',
  'flow': 'FLOW',
  'my-space': 'My Space',
};

const DEFAULT_PAGE = 'home';

export function getPageFromHash() {
  const id = window.location.hash.replace('#', '');
  return Object.prototype.hasOwnProperty.call(PAGE_TITLES, id) ? id : DEFAULT_PAGE;
}

export function showPage(pageId) {
  document.querySelectorAll('[data-page]').forEach((section) => {
    section.hidden = section.dataset.page !== pageId;
  });

  document.querySelectorAll('[data-nav]').forEach((link) => {
    if (link.dataset.nav === pageId) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });

  document.title = `${PAGE_TITLES[pageId]} · NEXORA`;
  window.scrollTo(0, 0);
}

function render() {
  const pageId = getPageFromHash();

  // ভুল বা ফাঁকা hash হলে সঠিক hash বসিয়ে দেওয়া
  if (window.location.hash !== `#${pageId}`) {
    history.replaceState(null, '', `#${pageId}`);
  }

  showPage(pageId);
}

export function initNavigation() {
  window.addEventListener('hashchange', render);
  render();
}