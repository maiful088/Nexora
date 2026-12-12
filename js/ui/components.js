// NEXORA — Reusable UI components (সব DOM তৈরি এখানে)
import { getCategoryLabel } from '../data/tools.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_PATHS = {
  calculator: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
  ruler: '<rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/>',
  text: '<path d="M4 6V4h16v2M12 4v16M9 20h6"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.01M14 21h.01M17 21h4v-4"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  flow: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  inbox: '<path d="M4 13h4l1.5 3h5L16 13h4"/><path d="M5 5h14l2 8v6H3v-6z"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 17h.01"/>',
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createIcon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = ICON_PATHS[name] || ICON_PATHS.flow;
  return svg;
}

// HTML-এর <span data-icon="search"></span> গুলোতে আইকন বসায়
export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((node) => {
    node.replaceChildren(createIcon(node.dataset.icon));
  });
}

// Explore পেজের বড় কার্ড
export function createToolCard(tool, { onOpen } = {}) {
  const card = el('article', 'tool-card');
  card.dataset.toolId = tool.id;

  const icon = el('span', 'tool-card__icon');
  icon.append(createIcon(tool.icon));

  const text = el('div', 'tool-card__text');
  text.append(el('h3', 'tool-card__name', tool.name), el('p', 'tool-card__desc', tool.description));

  const top = el('div', 'tool-card__top');
  top.append(icon, text);

  const action = el('button', 'btn tool-card__action');
  action.type = 'button';

  if (tool.available && typeof onOpen === 'function') {
    action.textContent = 'Open';
    action.classList.add('btn--primary');
    action.setAttribute('aria-label', `Open ${tool.name}`);
    action.addEventListener('click', () => onOpen(tool));
  } else {
    action.textContent = 'শীঘ্রই আসছে';
    action.disabled = true;
  }

  const footer = el('div', 'tool-card__footer');
  footer.append(el('span', 'pill', getCategoryLabel(tool.category)), action);

  card.append(top, footer);
  return card;
}

// Home পেজের ছোট কার্ড (ক্লিক করার বাটন নেই)
export function createFeaturedCard(tool) {
  const card = el('article', 'featured-card');
  card.dataset.toolId = tool.id;

  const icon = el('span', 'tool-card__icon');
  icon.append(createIcon(tool.icon));

  const head = el('div', 'featured-card__head');
  head.append(icon, el('h3', 'tool-card__name', tool.name));

  const status = el('span', tool.available ? 'pill' : 'pill pill--muted', tool.available ? 'Ready' : 'শীঘ্রই আসছে');

  card.append(head, el('p', 'tool-card__desc', tool.description), status);
  return card;
}

// Empty ও Error অবস্থার বক্স
export function createStateBox({ kind = 'empty', icon = 'inbox', title, message, actionLabel, onAction }) {
  const box = el('div', `state-box state-box--${kind}`);
  if (kind === 'error') box.setAttribute('role', 'alert');

  const iconWrap = el('span', 'state-box__icon');
  iconWrap.append(createIcon(kind === 'error' ? 'alert' : icon));

  box.append(iconWrap, el('h3', 'state-box__title', title));
  if (message) box.append(el('p', 'state-box__message', message));

  if (actionLabel && typeof onAction === 'function') {
    const button = el('button', 'btn', actionLabel);
    button.type = 'button';
    button.addEventListener('click', onAction);
    box.append(button);
  }
  return box;
}