// NEXORA — Search logic (শুধু যুক্তি, DOM নেই)
import { TOOLS, getCategoryLabel } from './data/tools.js';

const MAX_QUERY_LENGTH = 100;

export function normalizeText(value) {
  return String(value ?? '').normalize('NFC').toLowerCase().trim();
}

function buildSearchText(item) {
  return normalizeText(
    [item.name, item.description, getCategoryLabel(item.category), ...(item.keywords || [])].join(' ')
  );
}

// query: স্পেস দিয়ে ভাগ করা প্রতিটি শব্দ কোথাও না কোথাও মিললেই ফলাফলে আসবে (partial match)
// category: 'all' বা কোনো category id
export function searchTools({ query = '', category = 'all' } = {}, items = TOOLS) {
  const terms = normalizeText(String(query).slice(0, MAX_QUERY_LENGTH))
    .split(/\s+/)
    .filter(Boolean);

  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (terms.length === 0) return true;
    const haystack = buildSearchText(item);
    return terms.every((term) => haystack.includes(term));
  });
}