// NEXORA — QR mode icons (canvas-এ সরাসরি আঁকা)
// কোনো SVG, innerHTML, বাইরের ছবি বা font file নেই; শুধু ctx-এর path ও fill।
// প্রতিটি icon একটি বর্গাকার এলাকায় (x, y, side) আঁকা হয়।
// আঁকা অংশের স্ট্রোকসহ সব কিছু ওই বর্গের ভেতরে থাকে।

export const ICON_MODES = Object.freeze(['text', 'url', 'phone', 'email', 'wifi']);
export const ICON_COLOR = '#111111';
export const ICON_BACKGROUND = '#ffffff';
export const ICON_MIN_SIDE = 16;

const FONT_FAMILY = 'sans-serif';
const WIFI_START = Math.PI * 1.2;
const WIFI_END = Math.PI * 1.8;
const WIFI_HALF_SPAN_COS = Math.abs(Math.cos(WIFI_START)); // প্রায় 0.809

// প্রতি mode-এর জন্য আলাদা method তালিকা (অপ্রয়োজনীয় method দাবি করা হয় না)
const COMMON_METHODS = Object.freeze(['save', 'restore', 'fillRect']);
const MODE_METHODS = Object.freeze({
  text: Object.freeze(['fillText']),
  url: Object.freeze(['beginPath', 'moveTo', 'lineTo', 'arc', 'stroke']),
  phone: Object.freeze(['beginPath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'closePath', 'arc', 'fill']),
  email: Object.freeze(['beginPath', 'moveTo', 'lineTo', 'strokeRect', 'stroke']),
  wifi: Object.freeze(['beginPath', 'arc', 'stroke', 'fill']),
});

function fail(code) {
  return { ok: false, code };
}

function isFiniteNumber(n) {
  return typeof n === 'number' && Number.isFinite(n);
}

function isValidMode(mode) {
  return typeof mode === 'string' && ICON_MODES.includes(mode);
}

function isValidBox(box) {
  return (
    Boolean(box) &&
    typeof box === 'object' &&
    isFiniteNumber(box.x) &&
    isFiniteNumber(box.y) &&
    isFiniteNumber(box.side) &&
    box.x >= 0 &&
    box.y >= 0 &&
    box.side >= ICON_MIN_SIDE
  );
}

// একটি mode-এর জন্য লাগা সব method-এর তালিকা; অজানা mode হলে null
export function requiredMethodsFor(mode) {
  if (!isValidMode(mode)) return null;
  return [...COMMON_METHODS, ...MODE_METHODS[mode]];
}

function hasRequiredMethods(ctx, mode) {
  if (!ctx || typeof ctx !== 'object') return false;
  const required = requiredMethodsFor(mode);
  return required.every((name) => typeof ctx[name] === 'function');
}

// সাদা background বর্গে আঁকা, যাতে icon সবসময় স্পষ্ট দেখা যায়
function paintBackground(ctx, box) {
  ctx.save();
  ctx.fillStyle = ICON_BACKGROUND;
  ctx.fillRect(box.x, box.y, box.side, box.side);
  ctx.restore();
}

// "T" অক্ষর (fallback font, কেন্দ্রে)
function drawText(ctx, box) {
  const s = box.side;
  ctx.save();
  ctx.fillStyle = ICON_COLOR;
  ctx.font = `bold ${Math.round(s * 0.7)}px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('T', box.x + s / 2, box.y + s / 2 + s * 0.02);
  ctx.restore();
}

// বৃত্ত + মাঝে ক্রস (গ্লোব / লিংক সংকেত)
// বৃত্তের ব্যাসার্ধ 0.36s, স্ট্রোক ± lineWidth/2 → মোট 0.40s < 0.5s, বর্গের ভেতরে
function drawUrl(ctx, box) {
  const s = box.side;
  const cx = box.x + s / 2;
  const cy = box.y + s / 2;
  const r = s * 0.36;
  const lw = Math.max(2, s * 0.08);
  ctx.save();
  ctx.strokeStyle = ICON_COLOR;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.stroke();
  ctx.restore();
}

// ফোন হ্যান্ডসেট: গোলাকার আয়তক্ষেত্র, ভেতরের পর্দা ও নিচের বৃত্ত
// সব অংশ বর্গের ভেতরে (w = 0.46s, h = 0.80s, কেন্দ্রীভূত)
function drawPhone(ctx, box) {
  const s = box.side;
  const w = s * 0.46;
  const h = s * 0.8;
  const x = box.x + (s - w) / 2;
  const y = box.y + (s - h) / 2;
  const radius = w * 0.2;
  ctx.save();
  ctx.fillStyle = ICON_COLOR;
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = ICON_BACKGROUND;
  ctx.fillRect(x + w * 0.15, y + h * 0.14, w * 0.7, h * 0.6);
  ctx.fillStyle = ICON_COLOR;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h * 0.86, Math.max(1, w * 0.08), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// খাম: আয়তক্ষেত্র ও উপরের V-রেখা
// strokeRect-এর স্ট্রোক lineWidth/2 বাইরে যায়; বাম/উপর margin 0.15s ও 0.25s যথেষ্ট
function drawEmail(ctx, box) {
  const s = box.side;
  const w = s * 0.7;
  const h = s * 0.5;
  const x = box.x + (s - w) / 2;
  const y = box.y + (s - h) / 2;
  const lw = Math.max(2, s * 0.06);
  ctx.save();
  ctx.strokeStyle = ICON_COLOR;
  ctx.lineWidth = lw;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w / 2, y + h * 0.55);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  ctx.restore();
}

// Wi-Fi-র জ্যামিতি: শুধু এখানে হিসাব হয়, ড্রয়িং তা ব্যবহার করে।
// - baseY: বর্গের নিচের দিকে (0.84s)
// - সবচেয়ে বড় চাপ এমনভাবে সীমিত যে উপরের প্রান্ত ও পাশের প্রান্ত (স্ট্রোকসহ) বর্গের ভেতরে থাকে
// - চাপের প্রান্তের x-বিস্তার = r × |cos(1.2π)| ≈ 0.809r
export function wifiGeometry(box) {
  const s = box.side;
  const lw = Math.max(2, s * 0.08);
  const cx = box.x + s / 2;
  const baseY = box.y + s * 0.84;
  const dotR = Math.max(1.5, s * 0.06);
  const topLimit = baseY - box.y - lw / 2;
  const sideLimit = (s / 2 - lw / 2) / WIFI_HALF_SPAN_COS;
  const rMax = Math.min(topLimit, sideLimit);
  return {
    cx,
    baseY,
    lw,
    dotR,
    radii: [rMax * 0.34, rMax * 0.67, rMax],
  };
}

// তিনটি উপরের চাপ ও একটি নিচের বিন্দু
function drawWifi(ctx, box) {
  const g = wifiGeometry(box);
  ctx.save();
  ctx.strokeStyle = ICON_COLOR;
  ctx.fillStyle = ICON_COLOR;
  ctx.lineWidth = g.lw;
  ctx.lineCap = 'round';
  for (const r of g.radii) {
    ctx.beginPath();
    ctx.arc(g.cx, g.baseY, r, WIFI_START, WIFI_END);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(g.cx, g.baseY, g.dotR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const DRAWERS = Object.freeze({
  text: drawText,
  url: drawUrl,
  phone: drawPhone,
  email: drawEmail,
  wifi: drawWifi,
});

// মূল API: একটি mode-এর icon নির্দিষ্ট বর্গে সাদা background-সহ আঁকা।
// ক্রম: mode → box → ctx (প্রতি mode-এর method) → আঁকা (কোনো error canvas_error)।
// ফলাফল: { ok: true, mode } বা { ok: false, code }
export function drawModeIcon(ctx, mode, box) {
  if (!isValidMode(mode)) return fail('unknown_mode');
  if (!isValidBox(box)) return fail('invalid_input');
  if (!hasRequiredMethods(ctx, mode)) return fail('canvas_error');
  try {
    paintBackground(ctx, box);
    DRAWERS[mode](ctx, box);
    return { ok: true, mode };
  } catch (error) {
    return fail('canvas_error');
  }
}

// Logo-র ভেতরের icon-এর বর্গ।
// x, y, imageSide, padding → finite সংখ্যা হতে হবে; padding ও x, y অঋণাত্মক।
// logoBox.side দেওয়া থাকলে imageSide + 2 × padding তার বেশি হতে পারবে না।
// কোনো NaN বা অসম্পূর্ণ মান কখনো ok হিসেবে ফেরত যায় না।
export function iconBoxFromLogo(logoBox) {
  if (!logoBox || typeof logoBox !== 'object') return fail('invalid_input');
  const { x, y, imageSide, padding, side } = logoBox;

  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return fail('invalid_input');
  if (!isFiniteNumber(imageSide) || !isFiniteNumber(padding)) return fail('invalid_input');
  if (x < 0 || y < 0 || padding < 0) return fail('invalid_input');
  if (imageSide < ICON_MIN_SIDE) return fail('invalid_input');

  if (side !== undefined) {
    if (!isFiniteNumber(side) || side <= 0) return fail('invalid_input');
    if (imageSide + 2 * padding > side + 1e-9) return fail('invalid_input');
  }

  const box = {
    x: x + padding,
    y: y + padding,
    side: imageSide,
  };
  if (!isFiniteNumber(box.x) || !isFiniteNumber(box.y) || !isFiniteNumber(box.side)) {
    return fail('invalid_input');
  }
  return { ok: true, box };
}