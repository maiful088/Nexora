// NEXORA — Calculator engine (pure logic, no DOM, no eval)
// সংখ্যা BigInt-ভিত্তিক দশমিক হিসেবে রাখা হয়: value = n / 10^scale
// তাই 0.1 + 0.2 = 0.3 নির্ভুলভাবে আসে (floating-point ত্রুটি নেই)।

const DIVISION_SCALE = 12; // ভাগফল ১২ দশমিক ঘর পর্যন্ত
const MAX_EXPRESSION_LENGTH = 80;
const MAX_DIGITS = 40; // খুব বড় সংখ্যা আটকানোর সীমা

class CalcError extends Error {}

function pow10(k) {
  return 10n ** BigInt(k);
}

// Decimal helpers ---------------------------------------------------------

function make(n, scale) {
  return { n, scale };
}

function normalize(d) {
  let { n, scale } = d;
  while (scale > 0 && n % 10n === 0n) {
    n /= 10n;
    scale -= 1;
  }
  return make(n, scale);
}

function align(a, b) {
  const scale = Math.max(a.scale, b.scale);
  return [
    a.n * pow10(scale - a.scale),
    b.n * pow10(scale - b.scale),
    scale,
  ];
}

function add(a, b) {
  const [x, y, s] = align(a, b);
  return normalize(make(x + y, s));
}

function sub(a, b) {
  const [x, y, s] = align(a, b);
  return normalize(make(x - y, s));
}

function mul(a, b) {
  return normalize(make(a.n * b.n, a.scale + b.scale));
}

function div(a, b) {
  if (b.n === 0n) throw new CalcError('শূন্য দিয়ে ভাগ করা যায় না');
  // a/b = (a.n/10^a.s) / (b.n/10^b.s); ফলাফল DIVISION_SCALE ঘরে কাটা হবে
  const num = a.n * pow10(b.scale + DIVISION_SCALE);
  const den = b.n * pow10(a.scale);
  return normalize(make(num / den, DIVISION_SCALE));
}

function percent(a) {
  return normalize(make(a.n, a.scale + 2));
}

function negate(a) {
  return make(-a.n, a.scale);
}

function toString(d) {
  const neg = d.n < 0n;
  let digits = (neg ? -d.n : d.n).toString();
  if (d.scale > 0) {
    digits = digits.padStart(d.scale + 1, '0');
    const cut = digits.length - d.scale;
    digits = `${digits.slice(0, cut)}.${digits.slice(cut)}`;
  }
  // অপ্রয়োজনীয় শূন্য ও শেষের "." বাদ
  if (digits.includes('.')) digits = digits.replace(/0+$/, '').replace(/\.$/, '');
  if (digits.length > MAX_DIGITS) throw new CalcError('ফলাফল অনেক বড়');
  return neg && digits !== '0' ? `-${digits}` : digits;
}

// Tokenizer ---------------------------------------------------------------

const OPERATOR_MAP = { '+': '+', '-': '-', '−': '-', '*': '*', '×': '*', '/': '/', '÷': '/', '%': '%', '(': '(', ')': ')' };

function tokenize(input) {
  const tokens = [];
  let i = 0;
  const src = input;
  if (src.trim().length === 0) throw new CalcError('কোনো হিসাব লেখা নেই');
  if (src.length > MAX_EXPRESSION_LENGTH) throw new CalcError('হিসাবটি অনেক লম্বা');

  while (i < src.length) {
    const ch = src[i];
    // স্পেস শুধু আলাদা করে; "2 3" দুটি সংখ্যা, একটি সংখ্যা নয় (পরে parser ধরবে)
    if (/\s/.test(ch)) {
      i++;
    } else if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      const text = src.slice(i, j);
      if ((text.match(/\./g) || []).length > 1 || text === '.') {
        throw new CalcError('ভুল দশমিক সংখ্যা');
      }
      tokens.push({ type: 'num', text });
      i = j;
    } else if (OPERATOR_MAP[ch] !== undefined) {
      tokens.push({ type: 'op', value: OPERATOR_MAP[ch] });
      i++;
    } else {
      throw new CalcError(`অনুমোদিত নয়: ${ch}`);
    }
  }
  return tokens;
}

function parseNumber(text) {
  const [intPart, fracPart = ''] = text.split('.');
  const n = BigInt((intPart || '0') + fracPart);
  return normalize(make(n, fracPart.length));
}

// Recursive-descent parser ------------------------------------------------
// expr    := term (('+' | '-') term)*
// term    := unary (('*' | '/') unary)*
// unary   := ('+' | '-') unary | postfix
// postfix := primary '%'*
// primary := number | '(' expr ')'

function parse(tokens) {
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (v) => peek() && peek().type === 'op' && peek().value === v;

  function parseExpr() {
    let left = parseTerm();
    while (isOp('+') || isOp('-')) {
      const op = tokens[pos++].value;
      const right = parseTerm();
      left = op === '+' ? add(left, right) : sub(left, right);
    }
    return left;
  }

  function parseTerm() {
    let left = parseUnary();
    while (isOp('*') || isOp('/')) {
      const op = tokens[pos++].value;
      const right = parseUnary();
      left = op === '*' ? mul(left, right) : div(left, right);
    }
    return left;
  }

  function parseUnary() {
    if (isOp('-')) {
      pos++;
      return negate(parseUnary());
    }
    if (isOp('+')) {
      pos++;
      return parseUnary();
    }
    return parsePostfix();
  }

  function parsePostfix() {
    let value = parsePrimary();
    while (isOp('%')) {
      pos++;
      value = percent(value);
    }
    return value;
  }

  function parsePrimary() {
    const token = peek();
    if (!token) throw new CalcError('হিসাব অসম্পূর্ণ');
    if (token.type === 'num') {
      pos++;
      return parseNumber(token.text);
    }
    if (isOp('(')) {
      pos++;
      const inner = parseExpr();
      if (!isOp(')')) throw new CalcError('বন্ধনী মেলেনি');
      pos++;
      return inner;
    }
    throw new CalcError('ভুল চিহ্ন বা অসম্পূর্ণ হিসাব');
  }

  const result = parseExpr();
  if (pos !== tokens.length) throw new CalcError('হিসাবে অতিরিক্ত অংশ আছে');
  return result;
}

// Public API --------------------------------------------------------------

// evaluate("2+3*4") → { ok: true, value: "14" }
// evaluate("1/0")   → { ok: false, error: "..." }
export function evaluate(expression) {
  try {
    const value = parse(tokenize(String(expression)));
    return { ok: true, value: toString(value) };
  } catch (error) {
    if (error instanceof CalcError) return { ok: false, error: error.message };
    return { ok: false, error: 'হিসাব করা যায়নি' };
  }
}