// Lightweight pure-TypeScript ISO/IEC 18004 QR Code matrix generator (Versions 1-10, Byte mode, ECC Level M)

interface VersionSpec {
  version: number;
  size: number;
  ecPerBlock: number;
  g1Blocks: number;
  g1Data: number;
  g2Blocks: number;
  g2Data: number;
  alignment: number[];
}

const VERSION_SPECS_M: VersionSpec[] = [
  { version: 1, size: 21, ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, alignment: [] },
  { version: 2, size: 25, ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, alignment: [6, 18] },
  { version: 3, size: 29, ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, alignment: [6, 22] },
  { version: 4, size: 33, ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, alignment: [6, 26] },
  { version: 5, size: 37, ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, alignment: [6, 30] },
  { version: 6, size: 41, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, alignment: [6, 34] },
  { version: 7, size: 45, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, alignment: [6, 22, 38] },
  { version: 8, size: 49, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, alignment: [6, 24, 42] },
  { version: 9, size: 53, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, alignment: [6, 26, 46] },
  { version: 10, size: 57, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, alignment: [6, 28, 50] }
];

// GF(256) with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const msg = new Uint8Array(data.length + ecCount);
  msg.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return msg.slice(data.length);
}

function computeFormatBits(mask: number): number {
  // ECC Level M = 0b00
  const data = (0b00 << 3) | (mask & 0x7);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version: number): number {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >> i) & 1) {
      rem ^= 0x1f25 << (i - 12);
    }
  }
  return (version << 12) | rem;
}

function selectSpec(byteLength: number): VersionSpec {
  for (const spec of VERSION_SPECS_M) {
    const totalDataBytes = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
    const countBits = spec.version <= 9 ? 8 : 16;
    const maxBytes = Math.floor((totalDataBytes * 8 - 4 - countBits) / 8);
    if (byteLength <= maxBytes) return spec;
  }
  throw new Error('URL too long for QR code');
}

function buildCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const totalDataBytes = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  // Byte mode indicator: 0100
  pushBits(0b0100, 4);
  pushBits(bytes.length, spec.version <= 9 ? 8 : 16);
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

  // Terminator (up to 4 zeros)
  const capacityBits = totalDataBytes * 8;
  const terminator = Math.min(4, capacityBits - bits.length);
  pushBits(0, terminator);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = new Uint8Array(totalDataBytes);
  let idx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    dataBytes[idx++] = b;
  }

  // Alternating pad bytes
  let padToggle = true;
  while (idx < totalDataBytes) {
    dataBytes[idx++] = padToggle ? 0xec : 0x11;
    padToggle = !padToggle;
  }

  // Split into RS blocks
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let b = 0; b < spec.g1Blocks; b++) {
    const block = dataBytes.slice(offset, offset + spec.g1Data);
    offset += spec.g1Data;
    dataBlocks.push(block);
    ecBlocks.push(rsEncode(block, spec.ecPerBlock));
  }
  for (let b = 0; b < spec.g2Blocks; b++) {
    const block = dataBytes.slice(offset, offset + spec.g2Data);
    offset += spec.g2Data;
    dataBlocks.push(block);
    ecBlocks.push(rsEncode(block, spec.ecPerBlock));
  }

  // Interleave data codewords then EC codewords
  const out: number[] = [];
  const maxDataLen = Math.max(spec.g1Data, spec.g2Data);
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) out.push(block[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const ec of ecBlocks) {
      out.push(ec[i]);
    }
  }

  return new Uint8Array(out);
}

function maskPredicate(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function buildBaseMatrix(spec: VersionSpec): { matrix: boolean[][]; reserved: boolean[][] } {
  const n = spec.size;
  const matrix: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
  const reserved: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));

  const set = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    matrix[r][c] = dark;
    reserved[r][c] = true;
  };

  // Finder patterns + 1-module white separators
  const placeFinder = (row: number, col: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const rr = row + dr;
        const cc = col + dc;
        if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark =
          inOuter &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        set(rr, cc, isDark);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const align = spec.alignment;
  for (const ar of align) {
    for (const ac of align) {
      if (reserved[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isDark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          set(ar + dr, ac + dc, isDark);
        }
      }
    }
  }

  // Dark module
  set(4 * spec.version + 9, 8, true);

  // Reserve format info cells
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][n - 1 - i] = true;
    if (i < 7) reserved[n - 1 - i][8] = true;
  }

  // Version info (V7+)
  if (spec.version >= 7) {
    const vBits = computeVersionBits(spec.version);
    for (let i = 0; i < 18; i++) {
      const dark = ((vBits >> i) & 1) === 1;
      const r = Math.floor(i / 3);
      const c = n - 11 + (i % 3);
      set(r, c, dark);
      set(c, r, dark);
    }
  }

  return { matrix, reserved };
}

function applyFormatBits(matrix: boolean[][], mask: number) {
  const n = matrix.length;
  const bits = computeFormatBits(mask);
  const bit = (i: number) => ((bits >> i) & 1) === 1;

  // Top-left around finder
  for (let i = 0; i <= 5; i++) matrix[8][i] = bit(14 - i);
  matrix[8][7] = bit(8);
  matrix[8][8] = bit(7);
  matrix[7][8] = bit(6);
  for (let i = 0; i <= 5; i++) matrix[5 - i][8] = bit(5 - i);

  // Bottom-left & top-right
  for (let i = 0; i < 7; i++) matrix[n - 1 - i][8] = bit(14 - i);
  for (let i = 0; i < 8; i++) matrix[8][n - 8 + i] = bit(7 - i);
}

function penaltyScore(matrix: boolean[][]): number {
  const n = matrix.length;
  let score = 0;

  // Rule 1: consecutive runs >= 5
  const evalLine = (get: (i: number) => boolean) => {
    let runColor = get(0);
    let runLen = 1;
    for (let i = 1; i < n; i++) {
      const c = get(i);
      if (c === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = c;
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  };
  for (let r = 0; r < n; r++) evalLine((c) => matrix[r][c]);
  for (let c = 0; c < n; c++) evalLine((r) => matrix[r][c]);

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = matrix[r][c];
      if (matrix[r][c + 1] === v && matrix[r + 1][c] === v && matrix[r + 1][c + 1] === v) {
        score += 3;
      }
    }
  }

  // Rule 4: dark ratio balance
  let darkCount = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) darkCount++;
    }
  }
  const pct = (darkCount * 100) / (n * n);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;

  return score;
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = selectSpec(bytes.length);
  const codewords = buildCodewords(bytes, spec);
  const { matrix: base, reserved } = buildBaseMatrix(spec);
  const n = spec.size;

  // Place data bits in upward/downward zig-zag columns
  const bits: boolean[] = [];
  for (let i = 0; i < codewords.length; i++) {
    for (let b = 7; b >= 0; b--) bits.push(((codewords[i] >> b) & 1) === 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < n; step++) {
      const r = upward ? n - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = right - dc;
        if (!reserved[r][c]) {
          base[r][c] = bitIdx < bits.length ? bits[bitIdx++] : false;
        }
      }
    }
    upward = !upward;
  }

  // Choose lowest-penalty mask
  let bestMask = 0;
  let bestScore = Infinity;
  let bestMatrix = base;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = base.map((row) => row.slice());
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!reserved[r][c] && maskPredicate(mask, r, c)) {
          candidate[r][c] = !candidate[r][c];
        }
      }
    }
    applyFormatBits(candidate, mask);
    const s = penaltyScore(candidate);
    if (s < bestScore) {
      bestScore = s;
      bestMask = mask;
      bestMatrix = candidate;
    }
  }

  void bestMask;
  return bestMatrix;
}

export function drawQrCodeOnCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  options?: { fg?: string; bg?: string; quietModules?: number; scale?: number }
) {
  const matrix = generateQrMatrix(text);
  const count = matrix.length;
  const quiet = options?.quietModules ?? 3;
  const scale = options?.scale ?? 1;
  const totalModules = count + quiet * 2;

  const px = Math.round(x * scale);
  const py = Math.round(y * scale);
  const pSize = Math.round(size * scale);

  // Use exact uniform integer pixel size per module so every dark/light square is crisp and identical
  const modulePx = Math.max(1, Math.floor(pSize / totalModules));
  const drawnSize = modulePx * totalModules;
  const offsetX = px + Math.floor((pSize - drawnSize) / 2) + quiet * modulePx;
  const offsetY = py + Math.floor((pSize - drawnSize) / 2) + quiet * modulePx;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = options?.bg ?? '#ffffff';
  ctx.fillRect(px, py, pSize, pSize);

  ctx.fillStyle = options?.fg ?? '#000000';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (matrix[r][c]) {
        ctx.fillRect(offsetX + c * modulePx, offsetY + r * modulePx, modulePx, modulePx);
      }
    }
  }
  ctx.restore();
}
