// characters.js — aparência e desenho dos bonecos (procedural, sem assets).
// Tudo deriva do id do agente: o mesmo agente sempre tem a mesma cara.

import { hash, shade } from './utils.js';

const SKINS = ['#ffe0bd', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
const SHIRTS = ['#3b6ea5', '#2e8b57', '#b23a48', '#7d4aa8', '#c96f2b', '#1f8a8a', '#4a7a3a', '#a83a6e'];
const PANTS = ['#33415c', '#3c3c3c', '#5b4a3a', '#2c4a3c'];
const HAIRC = ['#1c1c1c', '#5b3a29', '#8a6d3b', '#b5b5b5', '#7a3b10', '#31456b'];
const CAPS = ['#b23a48', '#2e8b57', '#3b6ea5', '#e0a100'];
const PIX = 2; // each sprite pixel renders as 2x2









// Everything derives from the agent id: same agent always looks the same.
// The page can override the look per agent id (customize UI -> setLooks).
let LOOKS = {};
export function setLooks(map) { LOOKS = map || {}; }
export const LOOK_OPTIONS = {
  SKINS, HAIRC, SHIRTS, PANTS, CAPS,
  STYLES: ['short', 'long', 'bun', 'curly', 'spiky'],
  ACCS: ['none', 'cap', 'headphones', 'glasses'],
};
export function characterPalette(id) {
  const n = hash(id);
  const skin = SKINS[n % SKINS.length];
  const hair = HAIRC[(n >>> 3) % HAIRC.length];
  const shirt = SHIRTS[(n >>> 6) % SHIRTS.length];
  const pal = {
    s: skin, a: skin, e: '#222', m: shade(skin, 0.72), o: '#222',
    h: hair, H: shade(hair, 1.35),
    c: shirt, d: shade(shirt, 0.72), w: '#f5f5f5',
    p: PANTS[(n >>> 9) % PANTS.length],
    style: (n >>> 12) % 5,       // 0 short, 1 long, 2 bun, 3 curly, 4 spiky
    acc: (n >>> 15) % 4 === 0 ? 'none' : ['none', 'cap', 'headphones', 'glasses'][(n >>> 15) % 4],
    cap: CAPS[(n >>> 17) % CAPS.length],
  };
  const ov = LOOKS[id];
  if (ov) {
    if (ov.skin) { pal.s = pal.a = ov.skin; pal.m = shade(ov.skin, 0.72); }
    if (ov.hair) { pal.h = ov.hair; pal.H = shade(ov.hair, 1.35); }
    if (ov.shirt) { pal.c = ov.shirt; pal.d = shade(ov.shirt, 0.72); }
    if (ov.pants) pal.p = ov.pants;
    if (ov.style != null) pal.style = ov.style;
    if (ov.acc) pal.acc = ov.acc;
    if (ov.cap) pal.cap = ov.cap;
  }
  return pal;
}

// sitting, seen from behind (12 wide). Hair rows vary by style; body is shared.
const SIT_HAIR = {
  short: ['..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhHHHHhhh.', '.hhhhhhhhhh.'],
  long:  ['..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhHHHHhhh.', '.hhhhhhhhhh.'],
  bun:   ['..hhhhhhhh..', '.hhhhhhhhhh.', '.hhhHHHHhhh.', '.hhhhhhhhhh.'],
  curly: ['.hhhhhhhhhh.', 'hhhhhhhhhhhh', 'hhhhHHHHhhhh', '.hhhhhhhhhh.'],
  spiky: ['..h.hh.hh...', '.hhhhhhhhhh.', '.hhhHHHHhhh.', '.hhhhhhhhhh.'],
};
const SIT_BODY = [
  '..ssssssss..',
  '.wccccccccw.',   // collar
  'cccccccccccc',
  'acccccccccca',
  'acccddddccca',   // back shading
  '.cccddddccc..'.slice(0, 12),
];
function sitGrid(style) {
  const key = ['short', 'long', 'bun', 'curly', 'spiky'][style] || 'short';
  const hair = SIT_HAIR[key];
  let body = SIT_BODY;
  if (key === 'long') body = body.map((r, i) => (i <= 2) ? 'h' + r.slice(1, 11) + 'h' : r);
  return [...hair, ...body];
}

// standing, front view (12x14) - used only while walking in
const STAND = [
  '..hhhhhhhh..',
  '.hhhhhhhhhh.',
  '.hssHHssssh.'.replace('HH', 'ss'),
  '.hseesseesh.',
  '..ssssssss..',
  '..ssmmmmss..',
  '.wccccccccw.',
  '.acccccccca.',
  '.acccddccca.',
  '..pppppppp..',
  '..ppp..ppp..',
  '..ppp..ppp..',
  '.oooo..oooo.',
  '............',
];

function paint(ctx, grid, px, py, pal, opts = {}) {
  const { frame = 0, status = 'idle', walkFrame = 0, lookX = 0 } = opts;
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const key = row[x];
      if (key === '.') continue;
      let dy = 0, dx = 0;
      if (lookX && key === 'e') dx = lookX * PIX; // olhando pro lado (olhos deslocados)
      if (status === 'typing' && key === 'a') dy = (frame + (x < 6 ? 0 : 1)) % 2 === 0 ? -PIX : 0; // arms reach the keyboard, alternating
      if ((status === 'cheer' || status === 'stretch') && key === 'a') dy = -2 * PIX; // comemorar/espreguiçar: braços pro alto
      if (status === 'reading' && key === 'a') dy = PIX;
      if (status === 'walk' && (y === 10 || y === 11)) { if ((walkFrame + (x < 6 ? 0 : 1)) % 2) continue; } // legs alternate
      ctx.fillStyle = pal[key] || '#f0f';
      ctx.fillRect(px + x * PIX + dx, py + y * PIX + dy, PIX, PIX);
    }
  }
}

export function drawSeated(ctx, px, py, pal, opts = {}) {
  paint(ctx, sitGrid(pal.style), px, py, pal, opts);
  if (pal.style === 2) { // bun on top
    ctx.fillStyle = pal.h;
    ctx.fillRect(px + 4 * PIX - 2, py - 3, 8, 4);
  }
  if (pal.acc === 'cap') { // cap dome + back strap (seen from behind)
    ctx.fillStyle = pal.cap;
    ctx.fillRect(px + 2, py - 1, 20, 6);
    ctx.fillStyle = shade(pal.cap, 0.7);
    ctx.fillRect(px + 2, py + 4, 20, 2);
  } else if (pal.acc === 'headphones') {
    ctx.fillStyle = '#2b2f36'; // band
    ctx.fillRect(px + 3, py - 2, 18, 3);
    ctx.fillRect(px - 1, py + 2, 4, 8); // cups
    ctx.fillRect(px + 21, py + 2, 4, 8);
    ctx.fillStyle = pal.c;
    ctx.fillRect(px - 1, py + 4, 4, 2);
    ctx.fillRect(px + 21, py + 4, 4, 2);
  }
  if (opts.status === 'cheer') { // comemora: faíscas subindo em volta da cabeça
    const f = frame0(opts) % 4;
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(px - 3 + f, py - 6, 2, 2);
    ctx.fillRect(px + 22 - f, py - 7, 2, 2);
    ctx.fillStyle = '#7ee2a8';
    ctx.fillRect(px + 10, py - 9 + (f % 2) * 2, 2, 2);
  } else if (opts.status === 'error') { // gota de suor escorrendo
    const f = frame0(opts) % 3;
    ctx.fillStyle = '#7ec8ff';
    ctx.fillRect(px + 20, py + 1 + f, 2, 2);
    if (f === 2) ctx.fillRect(px + 20, py + 4, 2, 1);
  }
}
function frame0(opts) { return opts.frame || 0; }

export function drawStanding(ctx, px, py, pal, opts = {}) {
  paint(ctx, STAND, px, py, pal, opts);
  if (pal.acc === 'glasses') { // front view only
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(px + 4, py + 6, 5, 3);
    ctx.fillRect(px + 15, py + 6, 5, 3);
    ctx.fillRect(px + 9, py + 7, 6, 1);
  } else if (pal.acc === 'cap') {
    ctx.fillStyle = pal.cap;
    ctx.fillRect(px + 2, py - 1, 20, 5);
    ctx.fillRect(px + 2, py + 3, 24, 2); // brim forward
  } else if (pal.acc === 'headphones') {
    ctx.fillStyle = '#2b2f36';
    ctx.fillRect(px + 3, py - 2, 18, 3);
    ctx.fillRect(px - 1, py + 2, 4, 8);
    ctx.fillRect(px + 21, py + 2, 4, 8);
  }
}
