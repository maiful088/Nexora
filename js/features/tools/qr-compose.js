// NEXORA — QR Compose Engine
// Sub-step 1: protectedMap(version)
// Sub-step 2: checkLogoOverlap(version, cellSize, sizeKey)
// Sub-step 3: renderQrCanvas(version, modules, cellSize)
// Sub-step 4: composeLogoCanvas(source, options)
// Coordinate convention: modules[row][column], zero-based।

import { computeLogoBox } from './logo-engine.js';
import { ICON_MODES, drawModeIcon, iconBoxFromLogo } from './qr-icons.js';

// ===================================================================
// Sub-step 1 — protected module মানচিত্র
// ===================================================================

export const QUIET_ZONE_MODULES = 4;

// ISO/IEC 18004 Table E.1 — freeze করা (বাইরের object ও প্রতিটি array)
export const ALIGNMENT_COORDS = Object.freeze({
  2: Object.freeze([6, 18]),
  3: Object.freeze([6, 22]),
  4: Object.freeze([6, 26]),
  5: Object.freeze([6, 30]),
  6: Object.freeze([6, 34]),
  7: Object.freeze([6, 22, 38]),
  8: Object.freeze([6, 24, 42]),
  9: Object.freeze([6, 26, 46]),
  10: Object.freeze([6, 28, 50]),
  11: Object.freeze([6, 30, 54]),
  12: Object.freeze([6, 32, 58]),
  13: Object.freeze([6, 34, 62]),
  14: Object.freeze([6, 26, 46, 66]),
  15: Object.freeze([6, 26, 48, 70]),
  16: Object.freeze([6, 26, 50, 74]),
  17: Object.freeze([6, 30, 54, 78]),
  18: Object.freeze([6, 30, 56, 82]),
  19: Object.freeze([6, 30, 58, 86]),
  20: Object.freeze([6, 34, 62, 90]),
  21: Object.freeze([6, 28, 50, 72, 94]),
  22: Object.freeze([6, 26, 50, 74, 98]),
  23: Object.freeze([6, 30, 54, 78, 102]),
  24: Object.freeze([6, 28, 54, 80, 106]),
  25: Object.freeze([6, 32, 58, 84, 110]),
  26: Object.freeze([6, 30, 58, 86, 114]),
  27: Object.freeze([6, 34, 62, 90, 118]),
  28: Object.freeze([6, 26, 50, 74, 98, 122]),
  29: Object.freeze([6, 30, 54, 78, 102, 126]),
  30: Object.freeze([6, 26, 52, 78, 104, 130]),
  31: Object.freeze([6, 30, 56, 82, 108, 134]),
  32: Object.freeze([6, 34, 60, 86, 112, 138]),
  33: Object.freeze([6, 30, 58, 86, 114, 142]),
  34: Object.freeze([6, 34, 62, 90, 118, 146]),
  35: Object.freeze([6, 30, 54, 78, 102, 126, 150]),
  36: Object.freeze([6, 24, 50, 76, 102, 128, 154]),
  37: Object.freeze([6, 28, 54, 80, 106, 132, 158]),
  38: Object.freeze([6, 32, 58, 84, 110, 136, 162]),
  39: Object.freeze([6, 26, 54, 82, 110, 138, 166]),
  40: Object.freeze([6, 30, 58, 86, 114, 142, 170]),
});

function isValidVersion(version) {
  return Number.isInteger(version) && version >= 1 && version <= 40;
}

export function moduleCountFor(version) {
  return version * 4 + 17;
}

function markRect(map, r0, c0, h, w, n) {
  for (let r = r0; r < r0 + h; r++) {
    for (let c = c0; c < c0 + w; c++) {
      if (r >= 0 && r < n && c >= 0 && c < n) map[r][c] = true;
    }
  }
}

export function protectedMap(version) {
  if (!isValidVersion(version)) return { ok: false, code: 'invalid_version' };

  const n = moduleCountFor(version);
  const map = Array.from({ length: n }, () => new Array(n).fill(false));

  // Finder + separator
  markRect(map, 0, 0, 8, 8, n);
  markRect(map, 0, n - 8, 8, 8, n);
  markRect(map, n - 8, 0, 8, 8, n);

  // Timing (সারি 6 ও কলাম 6, finder-এর বাইরের অংশ)
  for (let c = 8; c <= n - 9; c++) map[6][c] = true;
  for (let r = 8; r <= n - 9; r++) map[r][6] = true;

  // Format information
  for (let c = 0; c <= 5; c++) map[8][c] = true;
  map[8][7] = true;
  map[8][8] = true;
  map[7][8] = true;
  for (let r = 0; r <= 5; r++) map[r][8] = true;
  for (let c = n - 8; c <= n - 1; c++) map[8][c] = true;
  for (let r = n - 7; r <= n - 1; r++) map[r][8] = true;
  map[n - 8][8] = true; // dark module

  // Version information (≥ 7)
  if (version >= 7) {
    markRect(map, 0, n - 11, 6, 3, n);
    markRect(map, n - 11, 0, 3, 6, n);
  }

  // Alignment pattern
  const coords = ALIGNMENT_COORDS[version] || [];
  const last = coords.length ? coords[coords.length - 1] : null;
  for (const r of coords) {
    for (const c of coords) {
      if (r === 6 && c === 6) continue;
      if (r === 6 && c === last) continue;
      if (r === last && c === 6) continue;
      markRect(map, r - 2, c - 2, 5, 5, n);
    }
  }

  return { ok: true, version, moduleCount: n, map };
}

// ===================================================================
// Sub-step 2 — logo overlap detection
// ===================================================================

const SIZE_KEYS = Object.freeze(['small', 'medium', 'large']);

const SUBSTEP2_MESSAGES = Object.freeze({
  invalid_version: 'QR সংস্করণ বৈধ নয়',
  invalid_cell_size: 'মডিউলের আকার বৈধ নয়',
  invalid_size_key: 'লোগোর আকার সঠিক নয়',
  invalid_box: 'লোগোর অবস্থান বৈধ নয়',
  invalid_coverage: 'লোগোর আচ্ছাদন এলাকা বৈধ নয়',
  logo_box_error: 'লোগোর জ্যামিতি হিসাব করা যায়নি',
  logo_outside_area: 'লোগো QR-এর বাইরে চলে যায়',
  logo_overlaps_protected: 'লোগো QR-এর গুরুত্বপূর্ণ অংশ ঢেকে ফেলে',
});

function failSub2(code, extra = {}) {
  return {
    ok: false,
    code,
    message: SUBSTEP2_MESSAGES[code] || SUBSTEP2_MESSAGES.logo_box_error,
    ...extra,
  };
}

function isFiniteNumber(n) {
  return typeof n === 'number' && Number.isFinite(n);
}

// computeLogoBox()-এর ফলাফল যাচাই। ok:true ও সব সংখ্যা finite হতে হবে।
export function readLogoBox(logo) {
  if (!logo || typeof logo !== 'object') return null;
  if (logo.ok !== true) return null;

  const { side, padding, imageSide, x, y } = logo;
  if (!isFiniteNumber(side) || !isFiniteNumber(padding) ||
      !isFiniteNumber(imageSide) || !isFiniteNumber(x) || !isFiniteNumber(y)) {
    return null;
  }
  if (side <= 0 || padding < 0 || imageSide <= 0 || x < 0 || y < 0) return null;

  return { side, padding, imageSide, x, y };
}

// Pixel box → module coverage (conservative floor/ceil)।
export function coverageFromBox(version, cellSize, box) {
  if (!isValidVersion(version)) return failSub2('invalid_version');
  if (!Number.isInteger(cellSize) || cellSize < 1) return failSub2('invalid_cell_size');
  if (!box || typeof box !== 'object') return failSub2('invalid_box');

  const { x, y, side } = box;
  if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(side) || side <= 0) {
    return failSub2('invalid_box');
  }

  const n = moduleCountFor(version);
  const qrWidth = n * cellSize;
  if (x < 0 || y < 0 || x + side > qrWidth || y + side > qrWidth) {
    return failSub2('logo_outside_area');
  }

  return {
    ok: true,
    rowStart: Math.floor(y / cellSize),
    rowEnd: Math.ceil((y + side) / cellSize) - 1,
    colStart: Math.floor(x / cellSize),
    colEnd: Math.ceil((x + side) / cellSize) - 1,
  };
}

// Coverage-এর চারটি মান integer ও [0, N−1] সীমায় কিনা যাচাই।
function validateCoverage(version, coverage) {
  if (!coverage || typeof coverage !== 'object') return failSub2('invalid_coverage');
  const { rowStart, rowEnd, colStart, colEnd } = coverage;
  const values = [rowStart, rowEnd, colStart, colEnd];
  if (!values.every(Number.isInteger)) return failSub2('invalid_coverage');

  const n = moduleCountFor(version);
  const inRange = (v) => v >= 0 && v <= n - 1;
  if (!values.every(inRange)) return failSub2('invalid_coverage');
  if (rowStart > rowEnd || colStart > colEnd) return failSub2('invalid_coverage');

  return { ok: true };
}

// protectedMap-এর উপর covered আয়তক্ষেত্র scan (কোনো shortcut নেই)।
export function checkCoverageOverlap(version, coverage) {
  const pm = protectedMap(version);
  if (!pm.ok) return failSub2('invalid_version');

  const valid = validateCoverage(version, coverage);
  if (!valid.ok) return valid;

  for (let r = coverage.rowStart; r <= coverage.rowEnd; r++) {
    for (let c = coverage.colStart; c <= coverage.colEnd; c++) {
      if (pm.map[r][c] === true) {
        return failSub2('logo_overlaps_protected', { row: r, col: c });
      }
    }
  }
  return { ok: true };
}

// মূল overlap API।
export function checkLogoOverlap(version, cellSize, sizeKey) {
  if (!isValidVersion(version)) return failSub2('invalid_version');
  if (!Number.isInteger(cellSize) || cellSize < 1) return failSub2('invalid_cell_size');
  if (typeof sizeKey !== 'string' || !SIZE_KEYS.includes(sizeKey)) {
    return failSub2('invalid_size_key');
  }

  const qrWidth = moduleCountFor(version) * cellSize;
  const logo = readLogoBox(computeLogoBox(qrWidth, sizeKey));
  if (!logo) return failSub2('logo_box_error');

  const cov = coverageFromBox(version, cellSize, { x: logo.x, y: logo.y, side: logo.side });
  if (!cov.ok) return cov;

  const overlap = checkCoverageOverlap(version, cov);
  if (!overlap.ok) return overlap;

  return {
    ok: true,
    version,
    cellSize,
    sizeKey,
    side: logo.side,
    x: logo.x,
    y: logo.y,
    coverage: {
      rowStart: cov.rowStart,
      rowEnd: cov.rowEnd,
      colStart: cov.colStart,
      colEnd: cov.colEnd,
    },
  };
}

// ===================================================================
// Sub-step 3 — QR module canvas rendering (quiet zone সহ)
// ===================================================================

export const RENDER_QUIET_MODULES = 4;
export const RENDER_MAX_CANVAS_PX = 4096;

const RENDER_MESSAGES = Object.freeze({
  invalid_version: 'QR সংস্করণ বৈধ নয়',
  invalid_matrix: 'QR ম্যাট্রিক্স বৈধ নয়',
  invalid_cell_size: 'মডিউলের আকার বৈধ নয়',
  unsupported_browser: 'এই ব্রাউজারে QR আঁকা সম্ভব নয়',
  canvas_error: 'QR আঁকা যায়নি',
});

function renderFail(code) {
  return { ok: false, code, message: RENDER_MESSAGES[code] || RENDER_MESSAGES.canvas_error };
}

// সম্পূর্ণ boolean ম্যাট্রিক্স যাচাই।
export function validateModuleMatrix(version, modules) {
  if (!isValidVersion(version)) return renderFail('invalid_version');
  const n = moduleCountFor(version);
  if (!Array.isArray(modules) || modules.length !== n) return renderFail('invalid_matrix');
  for (let r = 0; r < n; r++) {
    const row = modules[r];
    if (!Array.isArray(row) || row.length !== n) return renderFail('invalid_matrix');
    for (let c = 0; c < n; c++) {
      if (typeof row[c] !== 'boolean') return renderFail('invalid_matrix');
    }
  }
  return { ok: true, moduleCount: n };
}

// Canvas মাত্রা হিসাব (পূর্ণসংখ্যা, quiet zone সহ, সর্বোচ্চ 4096)।
// এটি canvas মাত্রার একমাত্র উৎস।
export function renderDimensions(version, cellSize) {
  if (!isValidVersion(version)) return renderFail('invalid_version');
  if (!Number.isInteger(cellSize) || cellSize < 1) return renderFail('invalid_cell_size');
  const total = moduleCountFor(version) + 2 * RENDER_QUIET_MODULES;
  const px = total * cellSize;
  if (px > RENDER_MAX_CANVAS_PX) return renderFail('invalid_cell_size');
  return { ok: true, totalModules: total, width: px, height: px };
}

// একটি canvas ব্যবহারযোগ্য কিনা: width/height সঠিক এবং getContext আছে।
function isUsableCanvas(canvas, width, height) {
  if (!canvas || typeof canvas !== 'object') return false;
  if (canvas.width !== width || canvas.height !== height) return false;
  if (typeof canvas.getContext !== 'function') return false;
  return true;
}

// Canvas তৈরি। প্রথমে document.createElement, ব্যর্থ হলে OffscreenCanvas।
// কোনো exception বাইরে আসে না। কোনো উপায় না থাকলে null।
export function createRenderCanvas(width, height) {
  try {
    if (typeof document !== 'undefined' && document &&
        typeof document.createElement === 'function') {
      const canvas = document.createElement('canvas');
      if (canvas && typeof canvas === 'object') {
        canvas.width = width;
        canvas.height = height;
        if (isUsableCanvas(canvas, width, height)) return canvas;
      }
    }
  } catch (error) {
    // document পথ ব্যর্থ — OffscreenCanvas চেষ্টা করা হবে
  }

  try {
    if (typeof OffscreenCanvas === 'function') {
      const canvas = new OffscreenCanvas(width, height);
      if (isUsableCanvas(canvas, width, height)) return canvas;
    }
  } catch (error) {
    // OffscreenCanvas পথও ব্যর্থ
  }

  return null;
}

function releaseRenderCanvas(canvas) {
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch (error) {
    // শুধু মুক্তির চেষ্টা
  }
}

// মূল API: modules → canvas (quiet zone সহ, সাদা পটভূমি, কালো module)।
export function renderQrCanvas(version, modules, cellSize) {
  try {
    const dims = renderDimensions(version, cellSize);
    if (!dims.ok) return dims;

    const matrix = validateModuleMatrix(version, modules);
    if (!matrix.ok) return matrix;

    const canvas = createRenderCanvas(dims.width, dims.height);
    if (!canvas) return renderFail('unsupported_browser');

    let ctx = null;
    try {
      ctx = canvas.getContext('2d');
    } catch (error) {
      ctx = null;
    }
    if (!ctx || typeof ctx.fillRect !== 'function') {
      releaseRenderCanvas(canvas);
      return renderFail('canvas_error');
    }

    try {
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, dims.width, dims.height);

      ctx.fillStyle = '#000000';
      const n = matrix.moduleCount;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (modules[r][c] === true) {
            ctx.fillRect(
              (c + RENDER_QUIET_MODULES) * cellSize,
              (r + RENDER_QUIET_MODULES) * cellSize,
              cellSize,
              cellSize,
            );
          }
        }
      }
    } catch (error) {
      releaseRenderCanvas(canvas);
      return renderFail('canvas_error');
    }

    return {
      ok: true,
      canvas,
      width: dims.width,
      height: dims.height,
      totalModules: dims.totalModules,
    };
  } catch (error) {
    return renderFail('canvas_error');
  }
}

// ফলাফল canvas মুক্ত করা। ব্যবহার শেষে ডাকতে হবে।
export function cleanupComposed(result) {
  if (!result || typeof result !== 'object') return;
  if (result.canvas) releaseRenderCanvas(result.canvas);
  delete result.canvas;
}

// ===================================================================
// Sub-step 4 — logo composition (QR canvas + default icon / uploaded logo)
// ===================================================================
// Source canvas অপরিবর্তিত থাকে। নতুন canvas ফেরত আসে।
// ECC নির্বাচন এখানে নেই; তা qr-engine.js-এ (logo ON → H, OFF → M)।
// কোনো overlap হলে logo সরানো বা ছোট করা হয় না; সরাসরি error।
// Canvas মাত্রা renderDimensions() থেকে; 4096px-এর বেশি canvas তৈরি হয় না।

export const COMPOSE_DEFAULT_SIZE = 'medium';

const COMPOSE_MESSAGES = Object.freeze({
  invalid_source_canvas: 'QR ছবি বৈধ নয়',
  invalid_mode: 'QR ধরন বৈধ নয়',
  invalid_logo: 'লোগো বৈধ নয়',
  invalid_logo_box: 'লোগো বসানোর জায়গা যথেষ্ট বড় নয়',
  unsupported_browser: 'এই ব্রাউজারে লোগো যুক্ত করা সম্ভব নয়',
  canvas_error: 'লোগো যুক্ত করা যায়নি',
});

function composeFail(code, extra = {}) {
  const message =
    COMPOSE_MESSAGES[code] ||
    SUBSTEP2_MESSAGES[code] ||
    RENDER_MESSAGES[code] ||
    COMPOSE_MESSAGES.canvas_error;
  return { ok: false, code, message, ...extra };
}

function isPositiveInt(n) {
  return Number.isInteger(n) && n > 0;
}

// আঁকার উৎস হিসেবে ব্যবহারযোগ্য canvas-সদৃশ object
function isDrawableCanvas(c) {
  return Boolean(c) && typeof c === 'object' && isPositiveInt(c.width) && isPositiveInt(c.height);
}

// মূল API।
// source    : renderQrCanvas()-এর সফল ফলাফল
// options   : { version, cellSize, mode, sizeKey?, logo? }
//             logo = { kind: 'mode' } (ডিফল্ট) অথবা { kind: 'upload', canvas }
// ফলাফল    : { ok:true, canvas, width, height, totalModules, version, cellSize,
//              mode, sizeKey, logoKind, logoBox } অথবা { ok:false, code, message }
export function composeLogoCanvas(source, options) {
  let canvas = null;
  try {
    const opts = options && typeof options === 'object' ? options : {};
    const { version, cellSize, mode } = opts;
    const sizeKey = opts.sizeKey === undefined ? COMPOSE_DEFAULT_SIZE : opts.sizeKey;
    const logo = opts.logo === undefined ? { kind: 'mode' } : opts.logo;

    // ১. Canvas মাত্রা যাচাই — canvas তৈরি ও source যাচাইয়ের আগে।
    //    renderDimensions() একমাত্র উৎস; ৪০৯৬px-এর বেশি হলে invalid_cell_size।
    const dims = renderDimensions(version, cellSize);
    if (!dims.ok) return composeFail(dims.code);
    if (dims.width > RENDER_MAX_CANVAS_PX || dims.height > RENDER_MAX_CANVAS_PX) {
      return composeFail('invalid_cell_size');
    }
    const expectedPx = dims.width;
    const totalModules = dims.totalModules;
    const n = moduleCountFor(version);

    // ২. অন্যান্য ইনপুট যাচাই
    if (typeof mode !== 'string' || !ICON_MODES.includes(mode)) return composeFail('invalid_mode');
    if (typeof sizeKey !== 'string' || !SIZE_KEYS.includes(sizeKey)) {
      return composeFail('invalid_size_key');
    }

    const isModeLogo = Boolean(logo) && logo.kind === 'mode';
    const isUploadLogo = Boolean(logo) && logo.kind === 'upload';
    if (!isModeLogo && !isUploadLogo) return composeFail('invalid_logo');
    if (isUploadLogo && !isDrawableCanvas(logo.canvas)) return composeFail('invalid_logo');

    // ৩. Source QR canvas যাচাই (validated dimensions অনুযায়ী)
    if (!source || typeof source !== 'object' || source.ok !== true) {
      return composeFail('invalid_source_canvas');
    }
    if (!source.canvas || typeof source.canvas !== 'object' ||
        source.width !== expectedPx || source.height !== expectedPx ||
        source.canvas.width !== expectedPx || source.canvas.height !== expectedPx ||
        source.totalModules !== totalModules) {
      return composeFail('invalid_source_canvas');
    }

    // ৪. Overlap যাচাই (protectedMap-এর উপর; কোনো clamping নেই)
    const overlap = checkLogoOverlap(version, cellSize, sizeKey);
    if (!overlap.ok) return overlap;

    // ৫. Logo জ্যামিতি: computeLogoBox() একমাত্র উৎস, quiet zone যোগ করে canvas স্থানাঙ্ক
    const qrWidth = n * cellSize;
    const logoBox = readLogoBox(computeLogoBox(qrWidth, sizeKey));
    if (!logoBox) return composeFail('logo_box_error');

    const quiet = RENDER_QUIET_MODULES * cellSize;
    const bx = quiet + logoBox.x;
    const by = quiet + logoBox.y;
    const { side, padding, imageSide } = logoBox;
    const pixelBox = { x: bx, y: by, side, padding, imageSide };

    // ৬. Mode icon হলে icon বর্গ আগে যাচাই (canvas তৈরির আগে)
    let iconBox = null;
    if (isModeLogo) {
      const ib = iconBoxFromLogo(pixelBox);
      if (!ib.ok) return composeFail('invalid_logo_box');
      iconBox = ib.box;
    }

    // ৭. নতুন canvas (validated expectedPx)
    canvas = createRenderCanvas(expectedPx, expectedPx);
    if (!canvas) return composeFail('unsupported_browser');

    let ctx = null;
    try {
      ctx = canvas.getContext('2d');
    } catch (error) {
      ctx = null;
    }
    if (!ctx || typeof ctx.drawImage !== 'function' || typeof ctx.fillRect !== 'function') {
      releaseRenderCanvas(canvas);
      canvas = null;
      return composeFail('canvas_error');
    }

    // ৮. আঁকা: source কপি → সাদা logo বর্গ → icon বা uploaded logo
    try {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(source.canvas, 0, 0);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx, by, side, side);

      if (isModeLogo) {
        const drawn = drawModeIcon(ctx, mode, iconBox);
        if (!drawn.ok) {
          releaseRenderCanvas(canvas);
          canvas = null;
          return composeFail(drawn.code === 'invalid_input' ? 'invalid_logo_box' : 'canvas_error');
        }
      } else {
        ctx.drawImage(logo.canvas, bx + padding, by + padding, imageSide, imageSide);
      }
    } catch (error) {
      releaseRenderCanvas(canvas);
      canvas = null;
      return composeFail('canvas_error');
    }

    // ৯. মালিকানা caller-এর কাছে; cleanupComposed() দিয়ে মুক্ত করতে হবে
    const out = {
      ok: true,
      canvas,
      width: expectedPx,
      height: expectedPx,
      totalModules,
      version,
      cellSize,
      mode,
      sizeKey,
      logoKind: logo.kind,
      logoBox: pixelBox,
    };
    canvas = null;
    return out;
  } catch (error) {
    if (canvas) releaseRenderCanvas(canvas);
    return composeFail('canvas_error');
  }
}