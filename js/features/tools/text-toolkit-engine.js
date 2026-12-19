// NEXORA — Text Toolkit engine (pure logic, no DOM, no eval, no innerHTML)
// শব্দ, অক্ষর, লাইন ও বাক্য গণনা; কেস বদল; টেক্সট পরিষ্কার।
// অক্ষর গণনা Intl.Segmenter (grapheme) দিয়ে; সমর্থন না থাকলে code point দিয়ে।

export const MAX_CHARACTERS = 50000;

const MESSAGES = {
  too_long: `টেক্সট ${MAX_CHARACTERS.toLocaleString('en-US')} অক্ষরের বেশি হতে পারবে না`,
  unknown_case: 'অজানা কেস প্রকার',
  not_text: 'টেক্সট দিতে হবে',
};

// অক্ষর গণনা ------------------------------------------------------------

const HAS_SEGMENTER = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function';
const graphemer = HAS_SEGMENTER ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

// একটি টেক্সটকে অক্ষরের তালিকায় ভাগ করে (ইমোজি ও যুক্তবর্ণ একটি অক্ষর হিসেবে)
export function splitCharacters(text) {
  if (graphemer) {
    return Array.from(graphemer.segment(text), (s) => s.segment);
  }
  return Array.from(text); // fallback: code point
}

// শব্দ: whitespace দিয়ে ভাগ, খালি টুকরো বাদ
export function countWords(text) {
  const trimmed = text.trim();
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
}

// অক্ষর: স্পেস সহ ও স্পেস বাদে
export function countCharacters(text) {
  const chars = splitCharacters(text);
  const withSpaces = chars.length;
  const withoutSpaces = chars.filter((c) => !/^\s+$/.test(c)).length;
  return { withSpaces, withoutSpaces };
}

// লাইন: খালি টেক্সটে 0, না হলে নতুন-লাইনের সংখ্যা + 1
export function countLines(text) {
  if (text === '') return 0;
  return text.split(/\r\n|\r|\n/).length;
}

// বাক্য: বাংলা দাঁড়ি (।), প্রশ্ন (?), বিস্ময় (!) ও পূর্ণচ্ছেদ (.) দিয়ে
export function countSentences(text) {
  return text
    .split(/[।?!.]+/)
    .filter((part) => part.trim() !== '').length;
}

// একসাথে সব পরিসংখ্যান
export function analyze(text) {
  const { withSpaces, withoutSpaces } = countCharacters(text);
  return {
    words: countWords(text),
    characters: withSpaces,
    charactersNoSpaces: withoutSpaces,
    lines: countLines(text),
    sentences: countSentences(text),
  };
}

// সীমা যাচাই ------------------------------------------------------------

export function validateText(text) {
  if (typeof text !== 'string') {
    return { ok: false, code: 'not_text', error: MESSAGES.not_text };
  }
  if (splitCharacters(text).length > MAX_CHARACTERS) {
    return { ok: false, code: 'too_long', error: MESSAGES.too_long };
  }
  return { ok: true };
}

// কেস রূপান্তর ----------------------------------------------------------

export function toUpperCase(text) {
  return text.toUpperCase();
}

export function toLowerCase(text) {
  return text.toLowerCase();
}

// প্রতিটি শব্দের প্রথম অক্ষর বড় (ইংরেজি); বাংলা অপরিবর্তিত
export function toTitleCase(text) {
  return text.toLowerCase().replace(/(^|\s)(\p{Ll})/gu, (_, space, ch) => space + ch.toUpperCase());
}

// বাক্যের প্রথম ইংরেজি অক্ষর বড়: শুরুতে, অথবা ., ?, !, । চিহ্নের পরে —
// স্পেস থাকুক বা না থাকুক। চিহ্ন ও তার পরের কোটেশন/বন্ধনী অক্ষত থাকে।
// বাংলা অক্ষরে \p{Ll} মেলে না, তাই বাংলা অপরিবর্তিত থাকে।
const SENTENCE_START = /(^[\s"'“‘(\[]*|[.!?।]+[\s"'“‘(\[]*)(\p{Ll})/gu;

export function toSentenceCase(text) {
  return text
    .toLowerCase()
    .replace(SENTENCE_START, (_, prefix, ch) => prefix + ch.toUpperCase());
}

const CASE_CONVERTERS = {
  upper: toUpperCase,
  lower: toLowerCase,
  title: toTitleCase,
  sentence: toSentenceCase,
};

export function convertCase(text, mode) {
  const fn = CASE_CONVERTERS[mode];
  if (!fn) return { ok: false, code: 'unknown_case', error: MESSAGES.unknown_case };
  return { ok: true, value: fn(text) };
}

// পরিষ্কার ---------------------------------------------------------------

// Windows/Mac লাইন-বিভাজন একরকম করে, প্রতি লাইনের শেষের স্পেস কাটে,
// একাধিক স্পেস/ট্যাব এক করে, তিনটি বা তার বেশি ফাঁকা লাইন দুটিতে নামায়,
// এবং শুরু-শেষের ফাঁকা অংশ কাটে।
export function cleanUp(text) {
  return text
    .replace(/\r\n|\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').replace(/^ +| +$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}