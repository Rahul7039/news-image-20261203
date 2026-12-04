// news-image-20261203 — "The World Today": a newspaper front page summing up
// Thursday 3 December 2026. Node 22+ stdlib only. Draws the whole poster
// programmatically (embedded 5x7 bitmap font, pure-TS PNG encoder), no network,
// fully deterministic: the same bytes on every run.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;

// ---------- palette ----------
type RGB = [number, number, number];
const CREAM: RGB = [247, 242, 228];
const PAPER: RGB = [250, 246, 236];
const INK: RGB = [22, 22, 22];
const RED: RGB = [163, 22, 33];
const NAVY: RGB = [31, 58, 95];
const BLUE: RGB = [43, 90, 140];
const SKY: RGB = [126, 178, 214];
const SEA: RGB = [72, 130, 178];
const SAND: RGB = [214, 196, 150];
const GOLD: RGB = [176, 132, 32];
const GREEN: RGB = [46, 110, 62];
const ORANGE: RGB = [214, 110, 30];
const GREY: RGB = [110, 108, 100];
const LIGHTGREY: RGB = [226, 221, 206];
const SKIN: RGB = [232, 195, 154];
const HAIR: RGB = [238, 238, 238];
const WHITE: RGB = [255, 255, 255];

// region colours (used for the small tag above each brief)
const REGION_COLOR: Record<string, RGB> = {
  'MIDDLE EAST': [140, 47, 57],
  EUROPE: [31, 78, 121],
  ASIA: [176, 92, 8],
  AMERICAS: [46, 110, 62],
  US: [96, 48, 138],
  TECH: [18, 110, 110],
  CLIMATE: [158, 74, 10],
};

// ---------- 5x7 bitmap font ----------
// Each glyph: 7 rows of 5 bits, '#' = on.
const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  b: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
  c: ['.....', '.....', '.###.', '#....', '#....', '#...#', '.###.'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
  f: ['..##.', '.#...', '.#...', '####.', '.#...', '.#...', '.#...'],
  g: ['.....', '.####', '#...#', '#...#', '.####', '....#', '.###.'],
  h: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'],
  i: ['..#..', '.....', '.##..', '..#..', '..#..', '..#..', '.###.'],
  j: ['...#.', '.....', '..##.', '...#.', '...#.', '...#.', '.##..'],
  k: ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.'],
  l: ['.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  n: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#'],
  o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  p: ['.....', '.....', '####.', '#...#', '#...#', '####.', '#....'],
  q: ['.....', '.....', '.####', '#...#', '#...#', '.####', '....#'],
  r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
  s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.'],
  t: ['.#...', '.#...', '####.', '.#...', '.#...', '.#...', '..##.'],
  u: ['.....', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#'],
  v: ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  w: ['.....', '.....', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  y: ['.....', '.....', '#...#', '#...#', '.####', '....#', '.###.'],
  z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '..#..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '..#..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  $: ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#.##.', '#..##'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  '°': ['.##..', '#..#.', '#..#.', '.##..', '.....', '.....', '.....'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  '@': ['.###.', '#...#', '#.###', '#.#.#', '#.##.', '#....', '.###.'],
  '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
  '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '[': ['.###.', '.#...', '.#...', '.#...', '.#...', '.#...', '.###.'],
  ']': ['.###.', '...#.', '...#.', '...#.', '...#.', '...#.', '.###.'],
  '~': ['.....', '.....', '.#..#', '##.##', '.....', '.....', '.....'],
  '—': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '•': ['.....', '.....', '.##..', '.##..', '.....', '.....', '.....'],
  '’': ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
};

// ---------- canvas ----------
class Canvas {
  buf: Uint8Array;
  constructor() {
    this.buf = new Uint8Array(W * H * 3);
    for (let i = 0; i < W * H; i++) {
      this.buf[i * 3] = PAPER[0];
      this.buf[i * 3 + 1] = PAPER[1];
      this.buf[i * 3 + 2] = PAPER[2];
    }
  }
  px(x: number, y: number, c: RGB): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
    const o = (iy * W + ix) * 3;
    this.buf[o] = c[0];
    this.buf[o + 1] = c[1];
    this.buf[o + 2] = c[2];
  }
  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.ceil(x + w));
    const y1 = Math.min(H, Math.ceil(y + h));
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        const o = (yy * W + xx) * 3;
        this.buf[o] = c[0];
        this.buf[o + 1] = c[1];
        this.buf[o + 2] = c[2];
      }
    }
  }
  hline(x0: number, x1: number, y: number, c: RGB, th = 1): void {
    this.rect(Math.min(x0, x1), y, Math.abs(x1 - x0) + 1, th, c);
  }
  vline(x: number, y0: number, y1: number, c: RGB, th = 1): void {
    this.rect(x, Math.min(y0, y1), th, Math.abs(y1 - y0) + 1, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, th = 1): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      const x = Math.round(x0 + dx * t);
      const y = Math.round(y0 + dy * t);
      if (th <= 1) this.px(x, y, c);
      else this.rect(x - Math.floor(th / 2), y - Math.floor(th / 2), th, th, c);
    }
  }
  circle(cx: number, cy: number, r: number, c: RGB): void {
    for (let yy = Math.floor(cy - r); yy <= Math.ceil(cy + r); yy++) {
      for (let xx = Math.floor(cx - r); xx <= Math.ceil(cx + r); xx++) {
        const ddx = xx - cx;
        const ddy = yy - cy;
        if (ddx * ddx + ddy * ddy <= r * r) this.px(xx, yy, c);
      }
    }
  }
  ring(cx: number, cy: number, r: number, c: RGB, th = 2): void {
    for (let a = 0; a < 360; a += 1) {
      const rad = (a * Math.PI) / 180;
      for (let t = 0; t < th; t++) {
        this.px(Math.round(cx + (r - t) * Math.cos(rad)), Math.round(cy + (r - t) * Math.sin(rad)), c);
      }
    }
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
    for (let yy = Math.floor(cy - ry); yy <= Math.ceil(cy + ry); yy++) {
      for (let xx = Math.floor(cx - rx); xx <= Math.ceil(cx + rx); xx++) {
        const ddx = (xx - cx) / rx;
        const ddy = (yy - cy) / ry;
        if (ddx * ddx + ddy * ddy <= 1) this.px(xx, yy, c);
      }
    }
  }
  // fill a polygon (convex or concave) by scanline
  poly(points: [number, number][], c: RGB): void {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of points) {
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const xs: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const [x0, y0] = points[i]!;
        const [x1, y1] = points[(i + 1) % points.length]!;
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
          xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        this.hline(Math.ceil(xs[k]!), Math.floor(xs[k + 1]!), y, c);
      }
    }
  }
  // starburst (explosion) centred at cx,cy
  burst(cx: number, cy: number, r: number, c: RGB): void {
    const spikes = 12;
    const pts: [number, number][] = [];
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i * Math.PI) / spikes;
      const rr = i % 2 === 0 ? r : r * 0.45;
      pts.push([cx + rr * Math.cos(ang), cy + rr * Math.sin(ang)]);
    }
    this.poly(pts, c);
  }
  text(str: string, x: number, y: number, scale: number, c: RGB): void {
    let cx = x;
    for (const ch of str) {
      const g = FONT[ch] ?? FONT['?']!;
      for (let row = 0; row < 7; row++) {
        const bits = g[row]!;
        for (let col = 0; col < 5; col++) {
          if (bits[col] === '#') {
            this.rect(cx + col * scale, y + row * scale, scale, scale, c);
          }
        }
      }
      cx += 5 * scale + 1;
    }
  }
  textW(str: string, scale: number): number {
    return str.length * (5 * scale + 1) - 1;
  }
  textCenter(str: string, cx: number, y: number, scale: number, c: RGB): void {
    this.text(str, Math.round(cx - this.textW(str, scale) / 2), y, scale, c);
  }
}

// wrap text into lines of at most maxW px at given scale
function wrap(str: string, maxW: number, scale: number, maxLines = 99): string[] {
  const words = str.split(' ');
  const lines: string[] = [];
  let cur = '';
  const w = (s: string) => s.length * (5 * scale + 1) - 1;
  for (const word of words) {
    const trial = cur ? cur + ' ' + word : word;
    if (w(trial) <= maxW) {
      cur = trial;
    } else {
      if (cur) lines.push(cur);
      cur = word;
      if (w(cur) > maxW) {
        // single long word: hard-split it
        let part = '';
        for (const ch of cur) {
          if (w(part + ch) > maxW && part) {
            lines.push(part);
            part = ch;
          } else part += ch;
        }
        cur = part;
      }
    }
    if (lines.length >= maxLines) break;
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines.slice(0, maxLines);
}

// ---------- PNG encoder (deterministic) ----------
function crc32(buf: Uint8Array): number {
  let table: number[] | null = (crc32 as unknown as { t?: number[] }).t ?? null;
  if (!table) {
    table = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    (crc32 as unknown as { t: number[] }).t = table;
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
function encodePNG(cv: Canvas): Uint8Array {
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W);
  dv.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(cv.buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const parts = [sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

// ---------- small drawn icons (44x44 box) ----------
function drawIcon(cv: Canvas, kind: string, x: number, y: number, accent: RGB): void {
  const cx = x + 22;
  const cy = y + 22;
  switch (kind) {
    case 'blast': // explosion
      cv.burst(cx, cy, 18, ORANGE);
      cv.burst(cx, cy, 11, GOLD);
      cv.circle(cx, cy, 5, RED);
      break;
    case 'flag': // two crossed flags
      cv.line(x + 8, y + 38, x + 8, y + 6, INK, 2);
      cv.poly([[x + 8, y + 6], [x + 30, y + 10], [x + 8, y + 16]], BLUE);
      cv.line(x + 36, y + 38, x + 36, y + 12, INK, 2);
      cv.poly([[x + 36, y + 12], [x + 16, y + 16], [x + 36, y + 22]], RED);
      break;
    case 'medal':
      cv.circle(cx, cy + 2, 13, GOLD);
      cv.ring(cx, cy + 2, 13, [120, 88, 10], 2);
      cv.circle(cx, cy + 2, 6, CREAM);
      cv.line(x + 12, y + 2, cx - 6, cy - 8, RED, 3);
      cv.line(x + 32, y + 2, cx + 6, cy - 8, BLUE, 3);
      break;
    case 'chip':
      cv.rect(x + 8, y + 12, 28, 20, INK);
      cv.rect(x + 13, y + 17, 18, 10, GREEN);
      for (let i = 0; i < 3; i++) {
        cv.hline(x + 12 + i * 9, x + 16 + i * 9, y + 8, INK, 2);
        cv.hline(x + 12 + i * 9, x + 16 + i * 9, y + 36, INK, 2);
      }
      break;
    case 'globe':
      cv.circle(cx, cy, 16, SEA);
      cv.ellipse(cx - 6, cy - 4, 7, 5, GREEN);
      cv.ellipse(cx + 7, cy + 7, 6, 4, GREEN);
      cv.ring(cx, cy, 16, NAVY, 2);
      cv.line(x + 4, y + 40, x + 40, y + 40, ORANGE, 3);
      break;
    case 'mountain':
      cv.poly([[x + 2, y + 38], [x + 18, y + 10], [x + 30, y + 38]], NAVY);
      cv.poly([[x + 14, y + 16], [x + 18, y + 10], [x + 22, y + 16], [x + 18, y + 19]], WHITE);
      cv.poly([[x + 20, y + 38], [x + 32, y + 18], [x + 42, y + 38]], BLUE);
      cv.rect(x + 2, y + 38, 40, 3, INK);
      break;
    case 'hospital':
      cv.rect(x + 10, y + 6, 24, 32, WHITE);
      cv.rect(x + 10, y + 6, 24, 3, RED);
      cv.rect(cx - 2, y + 12, 4, 14, RED);
      cv.rect(cx - 7, y + 17, 14, 4, RED);
      cv.rect(x + 10, y + 32, 24, 6, INK);
      break;
    case 'satellite':
      cv.rect(x + 16, y + 16, 12, 12, GOLD);
      cv.rect(x + 4, y + 12, 10, 20, BLUE);
      cv.rect(x + 30, y + 12, 10, 20, BLUE);
      cv.line(x + 28, y + 22, x + 16, y + 22, INK, 2);
      cv.line(x + 28, y + 22, x + 40, y + 22, INK, 2);
      cv.line(x + 22, y + 28, x + 34, y + 40, RED, 2);
      break;
    case 'gavel':
      cv.line(x + 8, y + 36, x + 36, y + 8, INK, 3);
      cv.rect(x + 12, y + 8, 16, 7, GOLD);
      cv.rect(x + 24, y + 30, 14, 3, GOLD);
      cv.circle(cx, cy + 14, 3, RED);
      break;
    case 'dome': // parliament
      cv.rect(x + 6, y + 30, 32, 8, NAVY);
      cv.ellipse(cx, y + 22, 12, 9, NAVY);
      cv.rect(x + 10, y + 22, 4, 8, NAVY);
      cv.rect(x + 30, y + 22, 4, 8, NAVY);
      cv.line(cx, y + 8, cx, y + 14, GOLD, 2);
      cv.circle(cx, y + 8, 2, GOLD);
      break;
    case 'tank':
      cv.rect(x + 6, y + 24, 28, 10, GREEN);
      cv.rect(x + 12, y + 16, 12, 8, GREEN);
      cv.line(x + 24, y + 18, x + 40, y + 18, INK, 3);
      cv.circle(x + 13, y + 36, 4, INK);
      cv.circle(x + 23, y + 36, 4, INK);
      cv.circle(x + 33, y + 36, 4, INK);
      break;
    case 'missile':
      cv.line(x + 8, y + 38, x + 30, y + 10, INK, 2);
      cv.poly([[x + 30, y + 10], [x + 38, y + 6], [x + 34, y + 16]], RED);
      cv.burst(x + 10, y + 38, 8, ORANGE);
      cv.rect(x + 26, y + 26, 12, 12, GREY);
      break;
    case 'flags': // two flags side by side
      cv.line(x + 10, y + 38, x + 10, y + 8, INK, 2);
      cv.poly([[x + 10, y + 8], [x + 24, y + 12], [x + 10, y + 18]], RED);
      cv.line(x + 32, y + 38, x + 32, y + 8, INK, 2);
      cv.poly([[x + 32, y + 8], [x + 42, y + 10], [x + 32, y + 16]], BLUE);
      cv.circle(x + 17, y + 13, 2, WHITE);
      break;
    case 'bank':
      cv.rect(x + 6, y + 32, 32, 6, NAVY);
      cv.poly([[x + 4, y + 20], [cx, y + 8], [x + 40, y + 20]], RED);
      for (let i = 0; i < 3; i++) cv.vline(x + 12 + i * 10, y + 22, y + 31, NAVY, 3);
      break;
    case 'plane':
      cv.poly([[x + 4, y + 24], [x + 38, y + 16], [x + 40, y + 20], [x + 10, y + 28]], BLUE);
      cv.poly([[x + 18, y + 18], [x + 24, y + 10], [x + 26, y + 18]], BLUE);
      cv.poly([[x + 8, y + 28], [x + 12, y + 34], [x + 16, y + 28]], BLUE);
      cv.circle(x + 36, y + 18, 2, WHITE);
      break;
    case 'scales':
      cv.line(cx, y + 8, cx, y + 34, INK, 2);
      cv.line(x + 8, y + 12, x + 36, y + 12, INK, 2);
      cv.line(x + 8, y + 12, x + 6, y + 22, INK, 2);
      cv.line(x + 8, y + 12, x + 10, y + 22, INK, 2);
      cv.line(x + 36, y + 12, x + 34, y + 22, INK, 2);
      cv.line(x + 36, y + 12, x + 38, y + 22, INK, 2);
      cv.ellipse(x + 8, y + 24, 6, 2, GOLD);
      cv.ellipse(x + 36, y + 24, 6, 2, GOLD);
      cv.rect(x + 14, y + 34, 16, 3, INK);
      break;
    case 'bars': // prison bars
      for (let i = 0; i < 4; i++) cv.vline(x + 10 + i * 8, y + 6, y + 38, INK, 3);
      cv.hline(x + 6, x + 38, y + 6, INK, 3);
      cv.hline(x + 6, x + 38, y + 38, INK, 3);
      break;
    case 'church':
      cv.rect(x + 12, y + 16, 20, 22, SAND);
      cv.ellipse(cx, y + 16, 11, 9, GOLD);
      cv.line(cx, y + 2, cx, y + 8, INK, 2);
      cv.line(cx - 3, y + 5, cx + 3, y + 5, INK, 2);
      cv.rect(cx - 3, y + 26, 6, 12, INK);
      break;
    case 'chartdown':
      cv.line(x + 6, y + 12, x + 16, y + 18, RED, 3);
      cv.line(x + 16, y + 18, x + 26, y + 14, RED, 3);
      cv.line(x + 26, y + 14, x + 38, y + 30, RED, 3);
      cv.poly([[x + 38, y + 30], [x + 32, y + 30], [x + 38, y + 24]], RED);
      cv.line(x + 6, y + 38, x + 38, y + 38, INK, 2);
      break;
    case 'crash':
      cv.poly([[x + 6, y + 22], [x + 34, y + 16], [x + 36, y + 20], [x + 10, y + 26]], BLUE);
      cv.burst(x + 34, y + 20, 10, ORANGE);
      cv.rect(x + 8, y + 30, 28, 8, RED);
      cv.poly([[x + 8, y + 30], [x + 22, y + 22], [x + 36, y + 30]], RED);
      break;
    case 'cuffs':
      cv.ring(x + 14, y + 24, 8, INK, 3);
      cv.ring(x + 30, y + 24, 8, INK, 3);
      cv.line(x + 20, y + 20, x + 24, y + 16, INK, 3);
      cv.line(x + 22, y + 28, x + 26, y + 24, INK, 3);
      break;
    case 'podium':
      cv.rect(x + 12, y + 22, 20, 16, NAVY);
      cv.rect(x + 8, y + 18, 28, 4, NAVY);
      cv.circle(cx, y + 12, 5, SKIN);
      cv.line(cx, y + 18, cx, y + 22, INK, 2);
      cv.rect(x + 16, y + 26, 12, 6, CREAM);
      break;
    case 'shield':
      cv.poly([[cx, y + 6], [x + 36, y + 10], [x + 36, y + 24], [cx, y + 38], [x + 8, y + 24], [x + 8, y + 10]], BLUE);
      cv.line(x + 16, y + 24, x + 20, y + 28, WHITE, 3);
      cv.line(x + 20, y + 28, x + 30, y + 16, WHITE, 3);
      break;
    case 'moon':
      cv.circle(cx, cy, 15, [220, 220, 215]);
      cv.circle(cx - 4, cy - 4, 3, GREY);
      cv.circle(cx + 5, cy + 5, 2, GREY);
      cv.circle(cx + 6, cy - 6, 2, GREY);
      cv.ring(cx, cy, 15, NAVY, 2);
      break;
    default:
      cv.circle(cx, cy, 10, accent);
  }
}

// ---------- the day's stories ----------
interface Brief {
  tag: string;
  head: string;
  sum: string;
  icon: string;
}

const BRIEFS: Brief[] = [
  { tag: 'EUROPE', head: 'KYIV STRIKES KILL 14', sum: 'Kyiv and Kharkiv struck; a mall hit in Obolon.', icon: 'blast' },
  { tag: 'MIDDLE EAST', head: 'EISENKOT TO UNSEAT PM', sum: 'To form a government and end Netanyahu\u2019s rule.', icon: 'flag' },
  { tag: 'EUROPE', head: 'NOBEL CHIEF OUSTED', sum: 'Nobel Peace chief ousted in a first in 125 years.', icon: 'medal' },
  { tag: 'TECH', head: 'SENATORS GRILL NVIDIA', sum: 'Huang grilled on chips said to train Iranian AI.', icon: 'chip' },
  { tag: 'CLIMATE', head: 'EL NINO TO LAST TO MARCH', sum: 'Record El Nino near-certain to last until March.', icon: 'globe' },
  { tag: 'ASIA', head: 'NEPAL DECLARES 4,000 DEAD', sum: '4,000 flood missing declared dead, 623 foreign.', icon: 'mountain' },
  { tag: 'AMERICAS', head: 'HAITI HOSPITAL REOPENS', sum: 'Reopens after two tries collapsed in gunfire.', icon: 'hospital' },
  { tag: 'ASIA', head: 'CHINA TESTS SPACE WEAPON', sum: 'New space weapon tested in orbit in October.', icon: 'satellite' },
  { tag: 'ASIA', head: 'EX-FIRST LADY CONVICTED', sum: 'Kim Keon Hee guilty over gifts worth 100m won.', icon: 'gavel' },
  { tag: 'ASIA', head: 'INDIA EXPANDS PARLIAMENT', sum: 'Lower house passes Parliament expansion bill.', icon: 'dome' },
  { tag: 'MIDDLE EAST', head: 'PAKISTAN TROOPS IN SAUDI', sum: 'Troops arrive; UBL cut off from dollar access.', icon: 'tank' },
  { tag: 'MIDDLE EAST', head: 'HOUTHI MISSILE IN RIYADH', sum: 'Missile hits Riyadh tower; four people injured.', icon: 'missile' },
  { tag: 'EUROPE', head: 'DENMARK-FRANCE PACT', sum: 'To sign a nuclear-deterrence pact with France.', icon: 'flags' },
  { tag: 'AMERICAS', head: 'EX-FIRST LADY ARRESTED', sum: 'Held over bank collapse that toppled her husband.', icon: 'bank' },
  { tag: 'AMERICAS', head: 'GONZALEZ TO RETURN HOME', sum: 'Opposition leader to end two years in exile.', icon: 'plane' },
  { tag: 'US', head: 'HASAN EXECUTION DELAYED', sum: 'Army reschedules the execution of Nidal Hasan.', icon: 'scales' },
  { tag: 'US', head: 'PANNUN PLOT: 235 MONTHS', sum: '235 months for a plot to kill Pannun in the US.', icon: 'bars' },
  { tag: 'EUROPE', head: 'VATICAN "GASLIGHTING" ROW', sum: "Panel says Church 'gaslighted' abuse victims.", icon: 'church' },
  { tag: 'EUROPE', head: 'FRENCH POVERTY AT RECORD', sum: 'Poverty hits record ahead of presidential vote.', icon: 'chartdown' },
  { tag: 'AMERICAS', head: 'PLANE HITS TEXAS HOME', sum: 'A small plane crashed into a house in Texas.', icon: 'crash' },
  { tag: 'MIDDLE EAST', head: 'ASSAD AIDE ARRESTED', sum: 'Ex-Assad aide held over the 2013 chemical attack.', icon: 'cuffs' },
  { tag: 'US', head: 'TRUMP: NO HEGSETH SACKING', sum: 'Trump denies planning to sack his defence chief.', icon: 'podium' },
  { tag: 'TECH', head: 'EU ACCUSES META ON SCAMS', sum: 'EU: Meta failed to shield users from scam ads.', icon: 'shield' },
  { tag: 'TECH', head: 'LUNAR WHEEL THEFT', sum: 'Ex-NASA man admits stealing a lunar rover wheel.', icon: 'moon' },
];

// ---------- layout ----------
function drawMasthead(cv: Canvas): void {
  // outer double border
  cv.rect(8, 8, W - 16, H - 16, INK); // placeholder, overwritten below
  cv.rect(10, 10, W - 20, H - 20, PAPER);
  cv.rect(14, 14, W - 28, H - 28, INK);
  cv.rect(15, 15, W - 30, H - 30, PAPER);
  // name
  cv.textCenter('THE WORLD TODAY', W / 2, 30, 7, INK);
  cv.hline(24, W - 24, 88, INK, 3);
  cv.hline(24, W - 24, 93, INK, 1);
  // dateline row
  cv.text('WORLD EDITION', 24, 104, 2, INK);
  cv.textCenter('THURSDAY, 3 DECEMBER 2026', W / 2, 102, 3, RED);
  cv.text('PRICE $2.00', W - 24 - cv.textW('PRICE $2.00', 2), 104, 2, INK);
  cv.hline(24, W - 24, 124, INK, 2);
}

function drawBuffett(cv: Canvas): void {
  // Lead portrait panel: x 24..430, y 132..400
  const px = 24;
  const py = 132;
  const pw = 406;
  const ph = 268;
  cv.rect(px, py, pw, ph, NAVY);
  // faint skyline / chart behind
  cv.line(px + 20, py + 220, px + 120, py + 180, [52, 88, 130], 3);
  cv.line(px + 120, py + 180, px + 200, py + 195, [52, 88, 130], 3);
  cv.line(px + 200, py + 195, px + 300, py + 150, [52, 88, 130], 3);
  cv.line(px + 300, py + 150, px + 386, py + 120, [52, 88, 130], 3);
  // halo
  cv.circle(px + 203, py + 118, 96, [42, 74, 116]);
  // shoulders / suit
  cv.poly(
    [
      [px + 103, py + 268],
      [px + 133, py + 196],
      [px + 173, py + 186],
      [px + 233, py + 186],
      [px + 273, py + 196],
      [px + 303, py + 268],
    ],
    [18, 28, 44],
  );
  // shirt + tie
  cv.poly([[px + 188, py + 186], [px + 218, py + 186], [px + 203, py + 216]], WHITE);
  cv.poly(
    [
      [px + 198, py + 196],
      [px + 208, py + 196],
      [px + 206, py + 236],
      [px + 203, py + 246],
      [px + 200, py + 236],
    ],
    RED,
  );
  // head
  cv.ellipse(px + 203, py + 128, 54, 58, SKIN);
  // white hair: arc over the top
  cv.ellipse(px + 203, py + 84, 56, 30, HAIR);
  cv.ellipse(px + 203, py + 96, 54, 26, SKIN); // face back over the bottom of the hair
  cv.ellipse(px + 203, py + 78, 52, 22, HAIR);
  // ears
  cv.circle(px + 149, py + 132, 8, SKIN);
  cv.circle(px + 257, py + 132, 8, SKIN);
  // glasses
  cv.ring(px + 180, py + 128, 16, INK, 3);
  cv.ring(px + 226, py + 128, 16, INK, 3);
  cv.line(px + 196, py + 128, px + 210, py + 128, INK, 3);
  cv.line(px + 164, py + 126, px + 150, py + 130, INK, 3);
  cv.line(px + 242, py + 126, px + 256, py + 130, INK, 3);
  // eyes, nose, smile
  cv.circle(px + 180, py + 128, 3, INK);
  cv.circle(px + 226, py + 128, 3, INK);
  cv.line(px + 203, py + 132, px + 200, py + 148, INK, 2);
  cv.line(px + 200, py + 148, px + 206, py + 150, INK, 2);
  cv.line(px + 190, py + 158, px + 216, py + 158, INK, 2);
  // caption strip
  cv.rect(px, py + ph - 26, pw, 26, INK);
  cv.textCenter('WARREN BUFFETT, 1930-2026', px + pw / 2, py + ph - 19, 2, CREAM);
  // right column text
  const tx = 446;
  cv.text('OBITUARY  •  THE ORACLE OF OMAHA', tx, 140, 2, RED);
  cv.text('BUFFETT DIES', tx, 168, 6, INK);
  cv.text('AT 96', tx, 212, 6, INK);
  cv.hline(tx, tx + 120, 258, RED, 3);
  const deck = wrap('The investing titan who gave away more than $76 billion', 554, 3);
  deck.forEach((ln, i) => cv.text(ln, tx, 272 + i * 24, 3, INK));
  const body = wrap(
    'Berkshire Hathaway chief Warren Buffett, the world\u2019s most famous investor, has died aged 96.',
    554,
    2,
  );
  body.forEach((ln, i) => cv.text(ln, tx, 330 + i * 16, 2, INK));
  // number chip
  cv.rect(tx, 370, 192, 26, RED);
  cv.text('$76bn GIVEN AWAY', tx + 8, 376, 2, WHITE);
}

function drawHormuz(cv: Canvas): void {
  // Second lead: map panel x 24..224, text x 236..560, y 408..566
  const px = 24;
  const py = 408;
  const pw = 200;
  const ph = 158;
  cv.rect(px, py, pw, ph, SEA);
  // land: Iran (top) and Oman / Arabia (bottom)
  cv.poly(
    [
      [px, py],
      [px + pw, py],
      [px + pw, py + 30],
      [px + 130, py + 46],
      [px + 80, py + 38],
      [px + 30, py + 50],
      [px, py + 36],
    ],
    SAND,
  );
  cv.poly(
    [
      [px, py + ph],
      [px + pw, py + ph],
      [px + pw, py + 112],
      [px + 150, py + 100],
      [px + 100, py + 110],
      [px + 50, py + 96],
      [px, py + 116],
    ],
    SAND,
  );
  // strait channel
  cv.line(px + 24, py + 50, px + 176, py + 98, [200, 225, 240], 6);
  // tanker
  cv.rect(px + 104, py + 74, 40, 11, INK);
  cv.rect(px + 136, py + 67, 7, 7, INK);
  cv.burst(px + 112, py + 68, 12, ORANGE);
  cv.burst(px + 112, py + 68, 7, GOLD);
  // mines
  cv.circle(px + 78, py + 66, 4, INK);
  cv.circle(px + 160, py + 88, 4, INK);
  // labels
  cv.text('IRAN', px + 8, py + 6, 1, INK);
  cv.text('STRAIT OF HORMUZ', px + 48, py + 122, 1, WHITE);
  cv.text('OMAN', px + 168, py + 134, 1, INK);
  // text column
  const tx = 236;
  cv.text('IRAN WAR', tx, 416, 2, RED);
  const head = wrap('TANKER HIT BY MINE IN HORMUZ', 324, 3);
  head.forEach((ln, i) => cv.text(ln, tx, 442 + i * 24, 3, INK));
  const body = wrap(
    'An oil tanker exploded and caught fire after hitting a sea mine while leaving the Strait of Hormuz.',
    324,
    2,
  );
  body.forEach((ln, i) => cv.text(ln, tx, 498 + i * 16, 2, INK));
}

function drawClimate(cv: Canvas): void {
  // Climate box: x 576..1000, y 408..566
  const bx = 576;
  const by = 408;
  const bw = 424;
  const bh = 158;
  cv.rect(bx, by, bw, bh, PAPER);
  cv.rect(bx, by, bw, bh, INK); // border (drawn as outline via inner paper rect)
  cv.rect(bx + 2, by + 2, bw - 4, bh - 4, PAPER);
  cv.text('CLIMATE', bx + 14, by + 12, 2, RED);
  cv.text('WORLD PASSES 2\u00B0C', bx + 14, by + 36, 4, INK);
  const body = wrap('November 2026: first month on record above 2\u00B0C.', 310, 2);
  body.forEach((ln, i) => cv.text(ln, bx + 14, by + 72 + i * 16, 2, INK));
  // bar chart: warming by decade, last bar crosses the 2C line
  const chartX = bx + 14;
  const chartY = by + 148;
  const bars = [10, 16, 22, 30, 44];
  cv.hline(chartX, chartX + 150, chartY - 34, RED, 2); // 2C dashed line
  cv.text('2\u00B0C', chartX + 154, chartY - 40, 1, RED);
  bars.forEach((h, i) => {
    const bx0 = chartX + i * 30;
    cv.rect(bx0, chartY - h, 20, h, i === bars.length - 1 ? RED : BLUE);
  });
  cv.hline(chartX, chartX + 150, chartY, INK, 2);
  // thermometer
  const tx = bx + 360;
  cv.rect(tx + 8, by + 44, 14, 70, WHITE);
  cv.rect(tx + 8, by + 44, 14, 70, INK); // border effect via inner white
  cv.rect(tx + 10, by + 46, 10, 66, WHITE);
  cv.rect(tx + 10, by + 62, 10, 50, RED);
  cv.circle(tx + 15, by + 118, 16, RED);
  cv.circle(tx + 15, by + 118, 10, [220, 60, 60]);
  cv.ring(tx + 15, by + 118, 16, INK, 2);
  cv.text('2.0\u00B0C', tx - 6, by + 140, 2, RED);
}

function drawBriefs(cv: Canvas): void {
  const cols = [24, 352, 680];
  const colW = 320;
  const rowH = 51;
  const top = 578;
  BRIEFS.forEach((b, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = cols[col]!;
    const y = top + row * rowH;
    const accent = REGION_COLOR[b.tag] ?? INK;
    // icon tile
    cv.rect(x, y + 2, 44, 44, LIGHTGREY);
    drawIcon(cv, b.icon, x, y + 2, accent);
    // tag
    cv.text(b.tag, x + 52, y + 1, 1, accent);
    // headline (one line, scale 2)
    cv.text(b.head, x + 52, y + 10, 2, INK);
    // summary, up to 2 lines
    const lines = wrap(b.sum, colW - 52, 2, 2);
    lines.forEach((ln, li) => cv.text(ln, x + 52, y + 25 + li * 13, 2, [70, 68, 60]));
    // row rule
    if (row < 7) cv.hline(x, x + colW, y + rowH - 4, LIGHTGREY, 1);
  });
}

function drawFooter(cv: Canvas): void {
  const fy = 988;
  cv.rect(24, fy, 976, 2, INK);
  cv.textCenter(
    'MARKETS: BILLIONAIRES TOP 3,000, WORTH NEARLY $20tn  •  KOSPI +3.1%  •  TAIEX +1.8%',
    W / 2,
    fy + 6,
    2,
    INK,
  );
}

function render(): Canvas {
  const cv = new Canvas();
  drawMasthead(cv);
  drawBuffett(cv);
  drawHormuz(cv);
  drawClimate(cv);
  // section rule + label above the brief grid
  cv.hline(24, W - 24, 570, INK, 2);
  drawBriefs(cv);
  drawFooter(cv);
  return cv;
}

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  const png = encodePNG(render());
  writeFileSync(join(outDir, 'entry.png'), png);
}

main();
