// NEXORA — Tool Registry (Single Source of Truth)
// Phase 02A-তে এখানে সব টুলের তথ্য বসবে।
// Home, Explore ও Search সবাই এখান থেকেই পড়বে।

export const TOOLS = [];

export function getToolById(id) {
  return TOOLS.find((tool) => tool.id === id) || null;
}