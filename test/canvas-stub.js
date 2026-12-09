// Recording 2D-context stub + minimal PNG encoder (pure node) for headless renders.
import zlib from 'node:zlib';
import { TILE, COLS, ROWS, SCALE } from '../docs/office.js';

export const W = COLS * TILE * SCALE;
export const H = ROWS * TILE * SCALE;

function hex(c) {
  if (c.startsWith('#')) { let h = c.slice(1); if (h.length === 3) h = h.split('').map(ch => ch + ch).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255]; }
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) { const [r, g, b, a] = m[1].split(',').map(Number); return [r, g, b, a === undefined ? 255 : Math.round(a * 255)]; }
  return [255, 0, 255, 255];
}
const FONT = {
  '!': ['.#.','.#.','.#.','...','.#.'], '✓': ['...','..#','.#.','#.#','.#.'], 'x': ['...','#.#','.#.','#.#','...'],
  // glifos extras pros balõezinhos de conversa (testes de render das festinhas/greets)
  ' ': [],
  'a': ['.#.','#.#','###','#.#','#.#'],
  'e': ['###','#..','##.','#..','###'],
  'f': ['.##','#..','##.','#..','#..'],
  'i': ['.#.','...','.#.','.#.','.#.'],
  'í': ['..#','.#.','.#.','.#.','.#.'],
  'l': ['#..','#..','#..','#..','##.'],
  'o': ['.#.','#.#','#.#','#.#','.#.'],
  'p': ['##.','#.#','##.','#..','#..'],
  '?': ['##.','..#','.#.','...','.#.'],
};

export function makeCtx() {
  const buf = new Uint8Array(W * H * 4);
  const ctx = {
    fillStyle: '#000', strokeStyle: '#000', font: '', buf,
    fillRect(x, y, w, h) {
      const [r, g, b, a] = hex(this.fillStyle);
      for (let j = Math.round(y * SCALE); j < Math.round((y + h) * SCALE); j++)
        for (let i = Math.round(x * SCALE); i < Math.round((x + w) * SCALE); i++) {
          if (i < 0 || j < 0 || i >= W || j >= H) continue;
          const o = (j * W + i) * 4;
          if (a === 255) { buf[o] = r; buf[o+1] = g; buf[o+2] = b; buf[o+3] = 255; }
          else { buf[o] = (r*a + buf[o]*(255-a))/255; buf[o+1] = (g*a + buf[o+1]*(255-a))/255; buf[o+2] = (b*a + buf[o+2]*(255-a))/255; buf[o+3] = 255; }
        }
    },
    strokeRect(x, y, w, h) { const s = this.fillStyle; this.fillStyle = this.strokeStyle; this.fillRect(x, y, w, 0.4); this.fillRect(x, y + h, w, 0.4); this.fillRect(x, y, 0.4, h); this.fillRect(x + w, y, 0.4, h); this.fillStyle = s; },
    fillText(text, x, y) {
      let cx = x;
      for (const ch of String(text)) {
        const g = FONT[ch];
        if (g) { for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r].length; c++) if (g[r][c] === '#') this.fillRect(cx + c, y - 5 + r, 1, 1); }
        else this.fillRect(cx, y - 4, 2, 4);
        cx += 4;
      }
    },
  };
  return ctx;
}

export function encodePng(buf) {
  function crc32(b) {
    let t = crc32.t;
    if (!t) { t = crc32.t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } }
    let c = -1; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  }
  function chunk(type, data) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  }
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) { raw[y * (1 + W * 4)] = 0; Buffer.from(buf.buffer, y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
