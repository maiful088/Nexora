// NEXORA — Home page UI
import { TOOLS, getFeaturedTools, getCategoryLabel } from '../data/tools.js';
import { createFeaturedCard, createStateBox, createIcon } from './components.js';
import { showInExplore } from './explore.js';

// Quick Access = এই category গুলোর শর্টকাট (Explore-এ ফিল্টার করা অবস্থায় খোলে)
const QUICK_ACCESS_CATEGORIES = ['calculation', 'text', 'qr', 'security'];

function goToExplore(options) {
  showInExplore(options);
  window.location.hash = '#explore';
}

function renderFeatured(container) {
  container.replaceChildren(...getFeaturedTools().map((tool) => createFeaturedCard(tool)));
}

function renderQuickAccess(container) {
  const buttons = QUICK_ACCESS_CATEGORIES.map((categoryId) => {
    const firstTool = TOOLS.find((tool) => tool.category === categoryId);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quick-item';

    const label = document.createElement('span');
    label.textContent = getCategoryLabel(categoryId);

    button.append(createIcon(firstTool ? firstTool.icon : 'flow'), label);
    button.addEventListener('click', () => goToExplore({ category: categoryId }));
    return button;
  });
  container.replaceChildren(...buttons);
}

// recentTools: Phase 05-এ storage থেকে আসবে। এখন সবসময় খালি।
function renderRecent(container, recentTools = []) {
  if (recentTools.length === 0) {
    container.replaceChildren(
      createStateBox({
        title: 'No recent tools yet',
        message: 'Tools you use will appear here.',
        icon: 'inbox',
      })
    );
    return;
  }
  container.replaceChildren(...recentTools.map((tool) => createFeaturedCard(tool)));
}

export function initHome() {
  const page = document.querySelector('[data-page="home"]');
  if (!page) throw new Error('Home page not found');

  const form = page.querySelector('#home-search-form');
  const input = page.querySelector('#home-search');
  const featured = page.querySelector('#home-featured');
  const quick = page.querySelector('#home-quick');
  const recent = page.querySelector('#home-recent');
  if (!form || !input || !featured || !quick || !recent) throw new Error('Home elements missing');

  renderFeatured(featured);
  renderQuickAccess(quick);
  renderRecent(recent);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    input.blur();
    goToExplore({ query: input.value });
  });
}