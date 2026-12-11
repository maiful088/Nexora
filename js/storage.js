// NEXORA — Storage Gatekeeper
// নিয়ম: অ্যাপের আর কোনো ফাইল সরাসরি localStorage ব্যবহার করবে না।
// পাসওয়ার্ড বা সংবেদনশীল তথ্য কখনো এখানে সংরক্ষণ করা যাবে না।

const PREFIX = 'nexora:';

export function getItem(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function setItem(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeItem(key) {
  try {
    localStorage.removeItem(PREFIX + key);
    return true;
  } catch {
    return false;
  }
}

// শুধু "nexora:" দিয়ে শুরু হওয়া ডেটা মুছবে
export function clearAll() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => localStorage.removeItem(key));
    return true;
  } catch {
    return false;
  }
}