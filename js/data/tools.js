
// NEXORA — Tool Registry (Single Source of Truth)
// Home, Explore ও Search সবাই এখান থেকেই তথ্য পড়ে।
// নতুন টুল যোগ করতে শুধু TOOLS অ্যারেতে একটি অবজেক্ট বসান।
// available: false = টুলের কাজ এখনো তৈরি হয়নি ("শীঘ্রই আসছে" দেখাবে)।

export const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'calculation', label: 'Calculation' },
  { id: 'text', label: 'Text' },
  { id: 'qr', label: 'QR' },
  { id: 'security', label: 'Security' },
  { id: 'utility', label: 'Utility' },
];

export const TOOLS = [
  {
    id: 'calculator',
    name: 'Calculator',
    description: 'Add, subtract, multiply and divide quickly.',
    category: 'calculation',
    icon: 'calculator',
    featured: true,
    available: true,
    keywords: ['math', 'arithmetic', 'ক্যালকুলেটর', 'হিসাব', 'গণনা'],
  },
  {
    id: 'unit-converter',
    name: 'Unit Converter',
    description: 'Convert length, weight and temperature.',
    category: 'utility',
    icon: 'ruler',
    featured: false,
    available: false,
    keywords: ['length', 'weight', 'temperature', 'convert', 'ইউনিট', 'রূপান্তর', 'দৈর্ঘ্য', 'ওজন', 'তাপমাত্রা'],
  },
  {
    id: 'text-toolkit',
    name: 'Text Toolkit',
    description: 'Count words, change case and clean up text.',
    category: 'text',
    icon: 'text',
    featured: true,
    available: false,
    keywords: ['word counter', 'character', 'uppercase', 'lowercase', 'টেক্সট', 'শব্দ', 'অক্ষর'],
  },
  {
    id: 'qr-generator',
    name: 'QR Generator',
    description: 'Turn a link or short text into a QR code.',
    category: 'qr',
    icon: 'qr',
    featured: true,
    available: false,
    keywords: ['qr code', 'link', 'url', 'কিউআর', 'লিংক'],
  },
  {
    id: 'password-generator',
    name: 'Password Generator',
    description: 'Create strong random passwords.',
    category: 'security',
    icon: 'lock',
    featured: false,
    available: false,
    keywords: ['password', 'secure', 'random', 'পাসওয়ার্ড', 'নিরাপদ'],
  },
];

export function getToolById(id) {
  return TOOLS.find((tool) => tool.id === id) || null;
}

export function getCategoryLabel(categoryId) {
  const category = CATEGORIES.find((item) => item.id === categoryId);
  return category ? category.label : categoryId;
}

export function getFeaturedTools() {
  return TOOLS.filter((tool) => tool.featured);
}
