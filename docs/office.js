// office.js - pure drawing. Works on a browser CanvasRenderingContext2D or on
// the recording stub in test/render.js. Uses only fillRect/strokeRect/fillText.
// All art is procedural (drawn from code); no copied asset packs.
// View: top-down office. Characters SIT on chairs behind their desks, facing
// the monitor (we see them from behind); they stand only while walking in.

export const TILE = 16;
export const COLS = 24;
export const ROWS = 14;
export const SCALE = 3;

export const DOOR = { x: 12, y: 13 };

// Up to 4 room slots (2x2). Each slot has 2 desks.
const ROOM_SLOTS = [
  { x: 0,  y: 2.2, w: 12, h: 4.9, desks: [{ x: 3, y: 4 }, { x: 8, y: 4 }] },
  { x: 12, y: 2.2, w: 12, h: 4.9, desks: [{ x: 15, y: 4 }, { x: 20, y: 4 }] },
  { x: 0,  y: 7.3, w: 12, h: 5.2, desks: [{ x: 3, y: 9 }, { x: 8, y: 9 }] },
  { x: 12, y: 7.3, w: 12, h: 5.2, desks: [{ x: 15, y: 9 }, { x: 20, y: 9 }] },
];

export const DEFAULT_ROOMS = [
  { id: 'geral', name: 'Geral', color: '#5a6b8a' },
  { id: 'codigo', name: 'Código', color: '#40618a' },
  { id: 'design', name: 'Design', color: '#8a4061' },
  { id: 'jogos', name: 'Jogos', color: '#6a4a8a', kind: 'games' },
];

// rooms (from the server) merged into screen slots. Max 4 rendered.
export function layoutRooms(rooms) {
  const list = (rooms && rooms.length ? rooms : DEFAULT_ROOMS).slice(0, 4);
  return list.map((r, i) => ({ ...r, ...ROOM_SLOTS[i], desks: r.kind === 'games' ? [] : ROOM_SLOTS[i].desks }));
}

// standing spots + activities inside a games room
const FUN_ACTIVITIES = ['arcade', 'pool', 'foosball', 'tv', 'sofa', 'pingpong'];
function funSpots(room) {
  const spots = [];
  for (let i = 0; i < 8; i++) {
    spots.push({
      x: (room.x + 1.5 + (i % 4) * 3) * TILE,
      y: (room.y + 2.2 + Math.floor(i / 4) * 1.8) * TILE,
      activity: FUN_ACTIVITIES[i % FUN_ACTIVITIES.length],
    });
  }
  return spots;
}

// desk position for an agent: {room, desk} -> {x, y} in tiles
export function deskPos(laidOut, agent) {
  const room = laidOut.find(r => r.id === agent.room) || laidOut[0];
  const d = room.desks[(agent.desk || 0) % room.desks.length];
  return d;
}

const SKINS = ['#ffe0bd', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
const SHIRTS = ['#3b6ea5', '#2e8b57', '#b23a48', '#7d4aa8', '#c96f2b', '#1f8a8a', '#4a7a3a', '#a83a6e'];
const PANTS = ['#33415c', '#3c3c3c', '#5b4a3a', '#2c4a3c'];
const HAIRC = ['#1c1c1c', '#5b3a29', '#8a6d3b', '#b5b5b5', '#7a3b10', '#31456b'];
const CAPS = ['#b23a48', '#2e8b57', '#3b6ea5', '#e0a100'];
const PIX = 2; // each sprite pixel renders as 2x2

function hash(str) { let h = 0; for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }

function shade(hexColor, f) { // f<1 darkens, f>1 lightens
  const n = parseInt(hexColor.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return '#' + [ch(n >> 16), ch((n >> 8) & 255), ch(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
}

// Everything derives from the agent id: same agent always looks the same.
export function characterPalette(id) {
  const n = hash(id);
  const skin = SKINS[n % SKINS.length];
  const hair = HAIRC[(n >>> 3) % HAIRC.length];
  const shirt = SHIRTS[(n >>> 6) % SHIRTS.length];
  return {
    s: skin, a: skin, e: '#222', m: shade(skin, 0.72), o: '#222',
    h: hair, H: shade(hair, 1.35),
    c: shirt, d: shade(shirt, 0.72), w: '#f5f5f5',
    p: PANTS[(n >>> 9) % PANTS.length],
    style: (n >>> 12) % 5,       // 0 short, 1 long, 2 bun, 3 curly, 4 spiky
    acc: (n >>> 15) % 4 === 0 ? 'none' : ['none', 'cap', 'headphones', 'glasses'][(n >>> 15) % 4],
    cap: CAPS[(n >>> 17) % CAPS.length],
  };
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
  const { frame = 0, status = 'idle', walkFrame = 0 } = opts;
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const key = row[x];
      if (key === '.') continue;
      let dy = 0;
      if (status === 'typing' && key === 'a') dy = (frame + (x < 6 ? 0 : 1)) % 2 === 0 ? -PIX : 0; // arms reach the keyboard, alternating
      if (status === 'reading' && key === 'a') dy = PIX;
      if (status === 'walk' && (y === 10 || y === 11)) { if ((walkFrame + (x < 6 ? 0 : 1)) % 2) continue; } // legs alternate
      ctx.fillStyle = pal[key] || '#f0f';
      ctx.fillRect(px + x * PIX, py + y * PIX + dy, PIX, PIX);
    }
  }
}

function drawSeated(ctx, px, py, pal, opts = {}) {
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
}

function drawStanding(ctx, px, py, pal, opts = {}) {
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

function rrect(ctx, x, y, w, h, r, color) { // rounded rect via fillRects (stub-compatible)
  ctx.fillStyle = color;
  ctx.fillRect(x + r, y, w - 2 * r, h);
  ctx.fillRect(x, y + r, w, h - 2 * r);
  ctx.fillRect(x + r / 2, y + r / 2, r, r);
  ctx.fillRect(x + w - 1.5 * r, y + r / 2, r, r);
  ctx.fillRect(x + r / 2, y + h - 1.5 * r, r, r);
  ctx.fillRect(x + w - 1.5 * r, y + h - 1.5 * r, r, r);
}

// ---- environment ----------------------------------------------------------

function drawFloor(ctx) {
  // wood planks
  for (let y = 2; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const n = hash(`${x},${y}`);
      const shades = ['#b98d5f', '#bd9468', '#b3885a', '#c09a6e'];
      ctx.fillStyle = shades[n % shades.length];
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      ctx.fillStyle = 'rgba(90,60,30,.25)'; // plank seams
      if ((n >>> 4) % 3 === 0) ctx.fillRect(x * TILE + (n % 12), y * TILE, 1, TILE);
      ctx.fillRect(x * TILE, y * TILE, TILE, 1);
    }
  }
}

function drawWall(ctx) {
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(0, 0, COLS * TILE, TILE * 2);
  ctx.fillStyle = '#c9b892'; // baseboard
  ctx.fillRect(0, TILE * 2 - 3, COLS * TILE, 3);

  // three windows over the desk groups
  for (const wx of [2, 10, 18]) {
    const x = wx * TILE, y = 5, w = TILE * 4, h = 22;
    ctx.fillStyle = '#fdfdfd'; // frame
    ctx.fillRect(x - 2, y - 2, w + 4, h + 6);
    ctx.fillStyle = '#aee3ff'; // sky
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#d8f1ff';
    ctx.fillRect(x, y + h - 7, w, 7);
    ctx.fillStyle = '#fff7c2'; // sun
    ctx.fillRect(x + 6, y + 3, 5, 5);
    ctx.fillStyle = '#ffffff'; // frame bars
    ctx.fillRect(x + w / 2 - 1, y, 2, h);
    ctx.fillRect(x, y + h / 2 - 1, w, 2);
  }

  // whiteboard with sticky notes (between window 1 and 2)
  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(6.6 * TILE, 4, 2.6 * TILE, 26);
  ctx.fillStyle = '#fdfdfd';
  ctx.fillRect(6.7 * TILE, 5, 2.4 * TILE, 24);
  const sticky = ['#ffd54f', '#ff8a80', '#80d8ff'];
  sticky.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(6.9 * TILE + i * 12, 8 + (i % 2) * 7, 8, 7); });

  // wall clock (between window 2 and 3)
  ctx.fillStyle = '#fff'; ctx.fillRect(15.35 * TILE, 6, 22, 22);
  ctx.strokeStyle = '#333'; ctx.strokeRect(15.35 * TILE - 0.5, 5.5, 23, 23);
  ctx.fillStyle = '#333';
  ctx.fillRect(15.35 * TILE + 10, 9, 2, 7);
  ctx.fillRect(15.35 * TILE + 10, 14, 5, 2);
}

function drawDesk(ctx, dx, dy, active, status) {
  const x0 = dx * TILE - TILE, y0 = dy * TILE, w = TILE * 3;
  const cx = dx * TILE + 8; // desk center

  ctx.fillStyle = 'rgba(0,0,0,.18)'; // shadow
  ctx.fillRect(x0 + 2, y0 + 3, w, 16);

  ctx.fillStyle = '#9c6b3f'; // desk top
  ctx.fillRect(x0, y0, w, 15);
  ctx.fillStyle = '#b08255'; // front edge highlight
  ctx.fillRect(x0, y0 + 13, w, 2);
  ctx.fillStyle = '#7d5230'; // side shading
  ctx.fillRect(x0, y0, 2, 15);
  ctx.fillRect(x0 + w - 2, y0, 2, 15);

  // monitor (screen color reflects status)
  const screens = { typing: '#59d6ff', working: '#59d6ff', running: '#59d6ff', reading: '#7ee2a8', waiting: '#ffb347', error: '#ff6b6b', done: '#7ee2a8', idle: '#2e4a5a', walk: '#2e4a5a' };
  ctx.fillStyle = '#20262e';
  ctx.fillRect(cx - 9, y0 + 1, 18, 11);
  ctx.fillStyle = screens[status] || '#2e4a5a';
  ctx.fillRect(cx - 7, y0 + 3, 14, 7);
  ctx.fillStyle = '#20262e';
  ctx.fillRect(cx - 1, y0 + 12, 2, 2);

  // keyboard
  ctx.fillStyle = '#3a3f47';
  ctx.fillRect(cx - 8, y0 + 13, 16, 2);

  // coffee mug on some desks
  if (hash(`mug${dx},${dy}`) % 2 === 0) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(x0 + 4, y0 + 3, 4, 4);
    ctx.fillStyle = '#ccc';
    ctx.fillRect(x0 + 8, y0 + 4, 1, 2);
  }
}

function drawChair(ctx, dx, dy) {
  const cx = dx * TILE + 8, y0 = dy * TILE;
  ctx.fillStyle = 'rgba(0,0,0,.15)';
  ctx.fillRect(cx - 10, y0 + 40, 20, 4);
  ctx.fillStyle = '#37474f'; // chair back
  rrect(ctx, cx - 9, y0 + 30, 18, 12, 3, '#37474f');
  ctx.fillStyle = '#546e7a';
  ctx.fillRect(cx - 7, y0 + 32, 14, 3);
}

export function drawBubble(ctx, px, py, text, color = '#222') {
  ctx.fillStyle = '#fff';
  ctx.fillRect(px - 2, py - 10, 12, 9);
  ctx.fillRect(px + 2, py - 1, 2, 2);
  ctx.strokeStyle = '#333';
  ctx.strokeRect(px - 2.5, py - 10.5, 13, 10);
  ctx.fillStyle = color;
  ctx.font = '8px monospace';
  ctx.fillText(text, px + 1, py - 3);
}

function drawRoom(ctx, room) {
  const x = room.x * TILE, y = room.y * TILE, w = room.w * TILE, h = room.h * TILE;
  // tinted floor
  ctx.fillStyle = room.color + '22'; // ~13% overlay
  ctx.fillRect(x + 2, y, w - 4, h);
  // border with doorway gaps (visual dividers)
  ctx.fillStyle = room.color;
  if (room.y > 5) { // fileira de baixo: porta também no topo (liga no corredor entre fileiras)
    ctx.fillRect(x + 2, y, (w - 4) / 2 - 20, 2);
    ctx.fillRect(x + 2 + (w - 4) / 2 + 20, y, (w - 4) / 2 - 20, 2);
  } else {
    ctx.fillRect(x + 2, y, w - 4, 2);          // topo sólido (parede do fundo)
  }
  ctx.fillRect(x + 2, y + h - 2, (w - 4) / 2 - 20, 2); // bottom, left of doorway
  ctx.fillRect(x + 2 + (w - 4) / 2 + 20, y + h - 2, (w - 4) / 2 - 20, 2);
  ctx.fillRect(x, y, 2, h);                    // left
  ctx.fillRect(x + w - 2, y, 2, h);            // right
  // corner posts
  ctx.fillRect(x - 1, y - 1, 4, 4);
  ctx.fillRect(x + w - 3, y - 1, 4, 4);
  // label: color chip + name
  ctx.fillStyle = room.color;
  ctx.fillRect(x + 6, y + 5, 7, 7);
  ctx.strokeStyle = 'rgba(0,0,0,.4)';
  ctx.strokeRect(x + 5.5, y + 4.5, 8, 8);
  ctx.fillStyle = 'rgba(0,0,0,.65)';
  ctx.font = '7px monospace';
  ctx.fillText(String(room.name || room.id), x + 17, y + 11);
}

// ---- object catalog ---------------------------------------------------------
// type: { w, h (tiles), name, draw(ctx, x, y) with x,y in pixels (top-left) }
function objShadow(ctx, x, y, w, h) { ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(x + 2, y + h - 3, w, 4); }

export const OBJECT_CATALOG = {
  plant: { w: 2, h: 2, name: 'Planta', draw(ctx, x, y) {
    objShadow(ctx, x, y, 32, 32);
    ctx.fillStyle = '#b9552e'; ctx.fillRect(x + 9, y + 20, 14, 10);
    ctx.fillStyle = '#8f3e20'; ctx.fillRect(x + 9, y + 20, 14, 3);
    ctx.fillStyle = '#2e7d32';
    ctx.fillRect(x + 13, y + 6, 6, 14);
    ctx.fillRect(x + 7, y + 10, 6, 8);
    ctx.fillRect(x + 19, y + 10, 6, 8);
    ctx.fillStyle = '#43a047';
    ctx.fillRect(x + 14, y + 8, 3, 10);
    ctx.fillRect(x + 8, y + 12, 3, 4);
    ctx.fillRect(x + 21, y + 12, 3, 4);
  } },
  chair: { w: 2, h: 2, name: 'Cadeira', draw(ctx, x, y) {
    objShadow(ctx, x, y, 32, 32);
    ctx.fillStyle = '#37474f';
    ctx.fillRect(x + 7, y + 4, 18, 12);   // backrest
    ctx.fillStyle = '#546e7a';
    ctx.fillRect(x + 9, y + 6, 14, 3);
    ctx.fillStyle = '#37474f';
    ctx.fillRect(x + 8, y + 17, 16, 6);   // seat
    ctx.fillRect(x + 9, y + 23, 3, 7); ctx.fillRect(x + 20, y + 23, 3, 7); // legs
  } },
  gamingchair: { w: 2, h: 2, name: 'Cadeira gamer', draw(ctx, x, y) {
    objShadow(ctx, x, y, 32, 32);
    ctx.fillStyle = '#1c1f26';            // tall back
    ctx.fillRect(x + 6, y + 1, 20, 18);
    ctx.fillStyle = '#b23a48';            // colored stripes
    ctx.fillRect(x + 8, y + 3, 3, 14);
    ctx.fillRect(x + 21, y + 3, 3, 14);
    ctx.fillStyle = '#e8e8e8';            // headrest pillow
    ctx.fillRect(x + 11, y + 3, 10, 4);
    ctx.fillStyle = '#1c1f26';
    ctx.fillRect(x + 7, y + 20, 18, 5);   // seat
    ctx.fillRect(x + 3, y + 16, 4, 6); ctx.fillRect(x + 25, y + 16, 4, 6); // armrests
    ctx.fillStyle = '#3a3f47';
    ctx.fillRect(x + 14, y + 25, 4, 4); ctx.fillRect(x + 8, y + 28, 16, 2); // base
  } },
  printer: { w: 2, h: 2, name: 'Impressora', draw(ctx, x, y) {
    objShadow(ctx, x, y, 32, 32);
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(x + 4, y + 10, 24, 14);
    ctx.fillStyle = '#607d8b'; ctx.fillRect(x + 4, y + 10, 24, 4);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 9, y + 4, 14, 8);   // paper in
    ctx.fillStyle = '#cfd8dc'; ctx.fillRect(x + 9, y + 18, 14, 5); // tray
    ctx.fillStyle = '#7ee2a8'; ctx.fillRect(x + 24, y + 12, 2, 2); // led
  } },
  watercooler: { w: 2, h: 2, name: 'Bebedouro', draw(ctx, x, y) {
    objShadow(ctx, x, y, 32, 32);
    ctx.fillStyle = '#bfe9ff'; ctx.fillRect(x + 10, y + 2, 12, 12); // bottle
    ctx.fillStyle = '#59d6ff'; ctx.fillRect(x + 12, y + 4, 8, 8);
    ctx.fillStyle = '#eceff1'; ctx.fillRect(x + 8, y + 14, 16, 16); // base
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(x + 11, y + 17, 4, 3); ctx.fillRect(x + 17, y + 17, 4, 3); // taps
    ctx.fillStyle = '#263238'; ctx.fillRect(x + 12, y + 24, 8, 4);  // drip tray
  } },
  bookshelf: { w: 2, h: 2, name: 'Estante', draw(ctx, x, y) {
    objShadow(ctx, x, y, 32, 32);
    ctx.fillStyle = '#7d5230'; ctx.fillRect(x + 3, y + 2, 26, 28);
    ctx.fillStyle = '#9c6b3f'; ctx.fillRect(x + 5, y + 4, 22, 24);
    const bookC = ['#b23a48', '#3b6ea5', '#2e8b57', '#e0a100', '#7d4aa8'];
    for (let sh = 0; sh < 3; sh++) {
      ctx.fillStyle = '#7d5230'; ctx.fillRect(x + 5, y + 11 + sh * 7, 22, 2);
      for (let b = 0; b < 5; b++) {
        ctx.fillStyle = bookC[(b + sh) % bookC.length];
        ctx.fillRect(x + 6 + b * 4, y + 5 + sh * 7, 3, 6);
      }
    }
  } },
  whiteboard: { w: 3, h: 2, name: 'Quadro branco', draw(ctx, x, y) {
    objShadow(ctx, x, y, 48, 32);
    ctx.fillStyle = '#8a8a8a'; ctx.fillRect(x + 2, y + 2, 44, 22);
    ctx.fillStyle = '#fdfdfd'; ctx.fillRect(x + 4, y + 4, 40, 18);
    const sticky = ['#ffd54f', '#ff8a80', '#80d8ff'];
    sticky.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x + 8 + i * 12, y + 7 + (i % 2) * 6, 8, 6); });
    ctx.fillStyle = '#546e7a'; ctx.fillRect(x + 6, y + 24, 3, 6); ctx.fillRect(x + 39, y + 24, 3, 6);
  } },
  picture: { w: 2, h: 2, name: 'Quadro (cavalete)', draw(ctx, x, y) {
    objShadow(ctx, x, y, 32, 32);
    ctx.fillStyle = '#5b3a29'; ctx.fillRect(x + 14, y + 20, 3, 10); ctx.fillRect(x + 8, y + 28, 16, 2); // easel
    ctx.fillStyle = '#d4a017'; ctx.fillRect(x + 6, y + 3, 20, 17);  // frame
    ctx.fillStyle = '#aee3ff'; ctx.fillRect(x + 8, y + 5, 16, 13);  // sky
    ctx.fillStyle = '#2e7d32'; ctx.fillRect(x + 8, y + 13, 16, 5);  // hill
    ctx.fillStyle = '#fff7c2'; ctx.fillRect(x + 18, y + 7, 4, 4);   // sun
  } },
  rug: { w: 3, h: 2, name: 'Tapete', draw(ctx, x, y) {
    rrect(ctx, x, y + 6, 48, 22, 6, '#8a4061');
    rrect(ctx, x + 4, y + 9, 40, 16, 4, '#a85677');
    ctx.fillStyle = '#8a4061';
    for (let i = 0; i < 3; i++) ctx.fillRect(x + 10 + i * 10, y + 13, 5, 8);
  } },
  sofa: { w: 3, h: 2, name: 'Sofá', draw(ctx, x, y) {
    objShadow(ctx, x, y, 48, 32);
    ctx.fillStyle = '#31557a';
    ctx.fillRect(x + 2, y + 8, 44, 16);          // base
    ctx.fillRect(x + 2, y + 4, 6, 14);           // arms
    ctx.fillRect(x + 40, y + 4, 6, 14);
    ctx.fillStyle = '#3f6b99';
    ctx.fillRect(x + 8, y + 4, 32, 8);           // back cushions
    ctx.fillRect(x + 8, y + 13, 15, 9);          // seat cushions
    ctx.fillRect(x + 25, y + 13, 15, 9);
    ctx.fillStyle = '#2b4a6b';
    ctx.fillRect(x + 8, y + 10, 32, 2);
  } },
  puff: { w: 2, h: 2, name: 'Puff', draw(ctx, x, y) {
    objShadow(ctx, x, y, 32, 32);
    rrect(ctx, x + 5, y + 10, 22, 16, 6, '#e0a100');
    rrect(ctx, x + 7, y + 8, 18, 10, 5, '#f2b92b');
  } },
  fridge: { w: 2, h: 2, name: 'Geladeira', draw(ctx, x, y) {
    objShadow(ctx, x, y, 32, 32);
    ctx.fillStyle = '#cfd8dc'; ctx.fillRect(x + 7, y + 2, 18, 28);
    ctx.fillStyle = '#b0bec5'; ctx.fillRect(x + 7, y + 12, 18, 2);
    ctx.fillStyle = '#78909c'; ctx.fillRect(x + 21, y + 5, 2, 5); ctx.fillRect(x + 21, y + 16, 2, 7); // handles
    ctx.fillStyle = '#ff8a80'; ctx.fillRect(x + 10, y + 5, 3, 3); // imã
    ctx.fillStyle = '#80d8ff'; ctx.fillRect(x + 14, y + 7, 3, 3);
  } },
  coffeemachine: { w: 2, h: 2, name: 'Máquina de café', draw(ctx, x, y) {
    objShadow(ctx, x, y, 32, 32);
    ctx.fillStyle = '#263238'; ctx.fillRect(x + 7, y + 4, 18, 24);
    ctx.fillStyle = '#37474f'; ctx.fillRect(x + 7, y + 4, 18, 6);
    ctx.fillStyle = '#ff7043'; ctx.fillRect(x + 21, y + 6, 2, 2); // led
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(x + 11, y + 12, 10, 3); // spout area
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 12, y + 19, 8, 7);     // cup
    ctx.fillStyle = '#6d4c41'; ctx.fillRect(x + 13, y + 20, 6, 3);
  } },
  pooltable: { w: 4, h: 2, name: 'Sinuca', draw(ctx, x, y) {
    objShadow(ctx, x, y, 64, 32);
    ctx.fillStyle = '#5b3a29'; ctx.fillRect(x, y + 4, 64, 24);
    ctx.fillStyle = '#1b5e20'; ctx.fillRect(x + 4, y + 8, 56, 16);
    ctx.fillStyle = '#2e7d32'; ctx.fillRect(x + 6, y + 10, 52, 12);
    ctx.fillStyle = '#111';
    for (const [hx, hy] of [[4, 8], [60, 8], [4, 24], [60, 24], [32, 8], [32, 24]]) ctx.fillRect(x + hx - 2, y + hy - 2, 4, 4); // pockets
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 14, y + 14, 3, 3);
    ctx.fillStyle = '#e0a100'; ctx.fillRect(x + 40, y + 12, 3, 3);
    ctx.fillStyle = '#b23a48'; ctx.fillRect(x + 44, y + 17, 3, 3);
    ctx.fillStyle = '#3b6ea5'; ctx.fillRect(x + 47, y + 12, 3, 3);
  } },
  foosball: { w: 3, h: 2, name: 'Pebolim', draw(ctx, x, y) {
    objShadow(ctx, x, y, 48, 32);
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(x + 2, y + 6, 44, 20);
    ctx.fillStyle = '#2e7d32'; ctx.fillRect(x + 6, y + 10, 36, 12);
    ctx.fillStyle = '#eceff1';
    for (const ry of [11, 15, 19]) ctx.fillRect(x + 6, y + ry, 36, 1); // rods
    for (const [bx, c] of [[10, '#b23a48'], [20, '#3b6ea5'], [30, '#b23a48'], [38, '#3b6ea5']]) {
      ctx.fillStyle = c; ctx.fillRect(x + bx, y + 11, 2, 10);
    }
    ctx.fillStyle = '#5b3a29'; ctx.fillRect(x + 4, y + 26, 4, 4); ctx.fillRect(x + 40, y + 26, 4, 4);
  } },
  arcade: { w: 2, h: 2, name: 'Fliperama', draw(ctx, x, y) {
    objShadow(ctx, x, y, 32, 32);
    ctx.fillStyle = '#311b92'; ctx.fillRect(x + 6, y + 2, 20, 28);
    ctx.fillStyle = '#59d6ff'; ctx.fillRect(x + 9, y + 5, 14, 9);  // screen
    ctx.fillStyle = '#1a1040'; ctx.fillRect(x + 11, y + 7, 10, 5);
    ctx.fillStyle = '#ff4081'; ctx.fillRect(x + 6, y + 2, 20, 2);  // marquee
    ctx.fillStyle = '#263238'; ctx.fillRect(x + 8, y + 17, 16, 6); // panel
    ctx.fillStyle = '#e0a100'; ctx.fillRect(x + 11, y + 18, 2, 2);
    ctx.fillStyle = '#b23a48'; ctx.fillRect(x + 17, y + 18, 2, 2);
    ctx.fillStyle = '#2e8b57'; ctx.fillRect(x + 21, y + 18, 2, 2);
  } },
  tv: { w: 3, h: 2, name: 'TV + videogame', draw(ctx, x, y) {
    objShadow(ctx, x, y, 48, 32);
    ctx.fillStyle = '#20262e'; ctx.fillRect(x + 4, y + 3, 40, 18); // TV
    ctx.fillStyle = '#1a1040'; ctx.fillRect(x + 6, y + 5, 36, 14);
    ctx.fillStyle = '#59d6ff'; ctx.fillRect(x + 8, y + 7, 10, 8);  // game on screen
    ctx.fillStyle = '#7ee2a8'; ctx.fillRect(x + 22, y + 10, 8, 5);
    ctx.fillStyle = '#37474f'; ctx.fillRect(x + 4, y + 21, 40, 3); // stand
    ctx.fillStyle = '#263238'; ctx.fillRect(x + 8, y + 25, 12, 4); // console
    ctx.fillStyle = '#7ee2a8'; ctx.fillRect(x + 17, y + 26, 2, 2);
  } },
  pingpong: { w: 4, h: 2, name: 'Ping-pong', draw(ctx, x, y) {
    objShadow(ctx, x, y, 64, 32);
    ctx.fillStyle = '#1565c0'; ctx.fillRect(x, y + 6, 64, 18);
    ctx.fillStyle = '#eceff1'; ctx.fillRect(x, y + 6, 64, 1); ctx.fillRect(x, y + 23, 64, 1); // edges
    ctx.fillRect(x + 31, y + 6, 2, 18); // net
    ctx.fillStyle = '#37474f'; ctx.fillRect(x + 8, y + 24, 3, 6); ctx.fillRect(x + 53, y + 24, 3, 6);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 18, y + 12, 2, 2); // ball
    ctx.fillStyle = '#ff7043'; ctx.fillRect(x + 10, y + 8, 3, 4); // paddle
  } },
  neon: { w: 3, h: 1, name: 'Neon', draw(ctx, x, y) {
    ctx.fillStyle = 'rgba(255,64,129,.25)'; ctx.fillRect(x - 3, y - 1, 54, 18); // glow
    ctx.fillStyle = '#263238'; ctx.fillRect(x, y + 2, 48, 12);
    ctx.fillStyle = '#ff4081';
    ctx.font = '7px monospace';
    ctx.fillText('GG!', x + 8, y + 11);
    ctx.fillStyle = '#80d8ff'; ctx.fillRect(x + 2, y + 4, 3, 8); ctx.fillRect(x + 43, y + 4, 3, 8); // side tubes
  } },
};

export function drawObject(ctx, o, t) {
  const def = OBJECT_CATALOG[o.type];
  if (def) def.draw(ctx, o.x * TILE, o.y * TILE);
}

// ---- walking router: paths go through door gaps and the bottom floor strip ---
const STRIP_Y = 12.3 * TILE; // topo do sprite: pés rentes à borda inferior
function laneX(room) { return (room.x + room.w / 2) * TILE; } // alinhado com as portas
function slotAt(laidOut, x, y) {
  return laidOut.find(r => x >= r.x * TILE && x < (r.x + r.w) * TILE && y >= r.y * TILE && y < (r.y + r.h) * TILE) || null;
}
function routePath(laidOut, from, to, roomB) {
  if (!roomB) return [from, to];
  const roomA = slotAt(laidOut, from.x, from.y);
  const lb = laneX(roomB);
  if (!roomA) return [from, { x: from.x, y: STRIP_Y }, { x: lb, y: STRIP_Y }, { x: lb, y: to.y }, to];
  if (roomA.id === roomB.id) return [from, { x: to.x, y: from.y }, to];
  const la = laneX(roomA);
  return [from, { x: la, y: from.y }, { x: la, y: STRIP_Y }, { x: lb, y: STRIP_Y }, { x: lb, y: to.y }, to];
}
function pathLen(pts) { let n = 0; for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y); return n; }
function walkPathPos(pts, prog) {
  const total = pathLen(pts);
  let d = Math.min(1, Math.max(0, prog)) * total;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i].x - pts[i-1].x, pts[i].y - pts[i-1].y);
    if (d <= l || i === pts.length - 1) {
      const f = l ? Math.min(1, d / l) : 1;
      return { x: pts[i-1].x + (pts[i].x - pts[i-1].x) * f, y: pts[i-1].y + (pts[i].y - pts[i-1].y) * f };
    }
    d -= l;
  }
  return pts[pts.length - 1];
}

// ---- leisure: idle agents go play in the games room --------------------------
const WORKING_STATES = new Set(['typing', 'reading', 'running', 'working', 'waiting', 'error']);
const IDLE_DELAY_MS = 5000;   // how long idle before heading to the games room
const WALK_MS = 900;
const leisure = new Map();    // id -> {pos:{x,y}, target:{x,y,mode,activity}, since, idleSince, phase}

function deskSeat(laidOut, a) {
  const d = deskPos(laidOut, a);
  return { x: d.x * TILE + 8 - 12, y: d.y * TILE + 14, mode: 'seat', desk: d };
}

function computeLeisure(a, laidOut, t, idleDelay, snap = false) {
  let L = leisure.get(a.id);
  if (!L) { L = { pos: null, target: null, since: 0, idleSince: null, phase: 'desk' }; leisure.set(a.id, L); }

  const games = laidOut.find(r => r.kind === 'games');
  let target;
  if (a.status === 'idle' && games) {
    if (L.idleSince == null) L.idleSince = t;
    if (t - L.idleSince > idleDelay) {
      const spots = funSpots(games);
      const n = hash(a.id);
      const spot = spots[n % spots.length];
      target = { x: spot.x, y: spot.y, mode: 'play', activity: spot.activity };
    } else {
      target = deskSeat(laidOut, a);
    }
  } else {
    L.idleSince = null;
    target = deskSeat(laidOut, a);
  }

  if (!L.pos) L.pos = { x: target.x, y: target.y };
  if (!L.target || L.target.x !== target.x || L.target.y !== target.y || L.target.mode !== target.mode) {
    const roomB = target.mode === 'play' ? games : (laidOut.find(r => r.id === a.room) || laidOut[0]);
    L.path = routePath(laidOut, { ...L.pos }, { x: target.x, y: target.y }, roomB);
    L.dur = Math.max(500, Math.min(4000, pathLen(L.path) / 0.5));
    L.target = target;
    L.since = snap ? t - L.dur * 2 : t;
  } else if (snap) {
    L.since = t - L.dur * 2;
  }
  const prog = snap ? 1 : Math.min(1, (t - L.since) / (L.dur || WALK_MS));
  L.pos = L.path ? walkPathPos(L.path, prog) : { x: target.x, y: target.y };
  L.phase = prog < 1 ? 'walk' : target.mode;
  return L;
}

// tests/static renders: settle idle agents straight into their fun spots
export function seedLeisure(state, t) {
  const laidOut = layoutRooms(state.rooms);
  const idleDelay = state.leisureMs ?? IDLE_DELAY_MS;
  for (const a of (state.agents || [])) {
    if (a.status === 'walk') continue;
    if (a.status === 'idle' && !leisure.has(a.id)) {
      leisure.set(a.id, { pos: null, target: null, since: 0, idleSince: t - idleDelay - 1, phase: 'desk' });
    }
    computeLeisure(a, laidOut, t, idleDelay, true);
  }
}

// ---- speech bubbles ----------------------------------------------------------
function wrapText(text, max) {
  const words = String(text).split(/\s+/), lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (next.length <= max) cur = next;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

function drawSayBubble(ctx, cx, topY, text) {
  const lines = wrapText(text, 18);
  if (!lines.length) return;
  const w = Math.max(...lines.map(l => l.length)) * 4 + 8;
  const h = lines.length * 7 + 5;
  const x = Math.max(2, Math.min(COLS * TILE - w - 2, Math.round(cx - w / 2)));
  const y = Math.max(2, Math.round(topY - h - 7));
  rrect(ctx, x, y, w, h, 3, '#fffef2');
  ctx.fillStyle = '#fffef2';
  ctx.fillRect(Math.round(cx) - 2, y + h, 4, 2);
  ctx.fillRect(Math.round(cx) - 1, y + h + 2, 2, 2);
  ctx.fillStyle = '#2a2a33';
  lines.forEach((l, i) => ctx.fillText(l, x + 4, y + 7 + i * 7));
}

function agentBubble(a, t) {
  return a.say && (a.sayUntil == null || t < a.sayUntil) ? a.say : null;
}

// ---- main -----------------------------------------------------------------

export function drawOffice(ctx, state, t) {
  const agents = state.agents || state || [];
  const laidOut = layoutRooms(state.rooms);

  drawWall(ctx);
  drawFloor(ctx);
  for (const room of laidOut) drawRoom(ctx, room);
  for (const o of (state.objects || [])) drawObject(ctx, o, t);

  // door mat
  ctx.fillStyle = '#7a4a21';
  rrect(ctx, DOOR.x * TILE - 14, DOOR.y * TILE + 4, 44, 10, 3, '#7a4a21');
  ctx.fillStyle = '#5e3818';
  ctx.fillRect(DOOR.x * TILE - 10, DOOR.y * TILE + 7, 36, 1);
  ctx.fillRect(DOOR.x * TILE - 10, DOOR.y * TILE + 10, 36, 1);

  const seated = agents.filter(a => a.status !== 'walk');
  const walking = agents.filter(a => a.status === 'walk');
  const idleDelay = state.leisureMs ?? IDLE_DELAY_MS;
  const leisureOf = new Map();
  for (const a of seated) leisureOf.set(a.id, computeLeisure(a, laidOut, t, idleDelay));
  for (const id of [...leisure.keys()]) if (!agents.find(a => a.id === id)) leisure.delete(id);

  for (const room of laidOut) for (const d of room.desks) drawChair(ctx, d.x, d.y);

  for (const a of seated) {
    const L = leisureOf.get(a.id);
    const pal = characterPalette(a.id);
    const frame = Math.floor(t / 180) + (hash(a.id) % 4);
    if (L.phase === 'seat') {
      const st = a.status === 'working' ? 'typing' : a.status === 'done' || a.status === 'error' ? 'idle' : a.status;
      drawSeated(ctx, Math.round(L.pos.x), Math.round(L.pos.y), pal, { frame, status: st });
    } else if (L.phase === 'play') {
      const act = L.target.activity;
      const bob = Math.round(Math.sin(t / 260 + hash(a.id)) * 1.5);
      const armsBusy = act === 'arcade' || act === 'foosball' || act === 'tv';
      drawStanding(ctx, Math.round(L.pos.x), Math.round(L.pos.y) + bob, pal, { frame, status: armsBusy ? 'typing' : 'idle' });
    } else {
      drawStanding(ctx, Math.round(L.pos.x), Math.round(L.pos.y), pal, { status: 'walk', walkFrame: Math.floor(t / 120) });
    }
  }

  for (const room of laidOut) for (const d of room.desks) {
    const occupant = seated.find(a => {
      const L = leisureOf.get(a.id);
      if (L.phase !== 'seat') return false;
      const p = deskPos(laidOut, a);
      return p.x === d.x && p.y === d.y;
    });
    drawDesk(ctx, d.x, d.y, !!occupant, occupant ? occupant.status : 'idle');
  }

  for (const a of seated) {
    const L = leisureOf.get(a.id);
    if (L.phase !== 'seat') continue;
    const desk = deskPos(laidOut, a);
    const px = desk.x * TILE + 8 - 12, py = desk.y * TILE + 14;
    if (a.status === 'reading') { // book on the desk in front of them
      ctx.fillStyle = '#fff';
      ctx.fillRect(px + 7, desk.y * TILE + 10, 10, 5);
      ctx.fillStyle = '#888';
      ctx.fillRect(px + 11, desk.y * TILE + 10, 1, 5);
    }
    if (a.status === 'waiting') drawBubble(ctx, px + 30, py - 4, '!', '#b23a48');
    else if (a.status === 'done') drawBubble(ctx, px + 30, py - 4, '✓', '#2e8b57');
    else if (a.status === 'error') drawBubble(ctx, px + 30, py - 4, 'x', '#b23a48');
    else if ((a.status === 'typing' || a.status === 'running' || a.status === 'working') && a.tool) {
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.fillRect(px - 10, py - 9, 42, 8);
      ctx.strokeStyle = 'rgba(0,0,0,.3)';
      ctx.strokeRect(px - 10.5, py - 9.5, 43, 9);
      ctx.fillStyle = '#222';
      ctx.font = '5px monospace';
      ctx.fillText(String(a.tool).slice(0, 12), px - 8, py - 3);
    }
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.font = '6px monospace';
    ctx.fillText(String(a.label || '?').slice(0, 10), px - 4, desk.y * TILE + 47);
  }

  for (const a of walking) {
    const desk = deskPos(laidOut, a);
    const pal = characterPalette(a.id);
    const sx = DOOR.x * TILE + 8 - 12, sy = DOOR.y * TILE - 30;
    const tx = desk.x * TILE + 8 - 12, ty = desk.y * TILE + 14;
    const roomB = laidOut.find(r => r.id === a.room) || laidOut[0];
    const path = routePath(laidOut, { x: sx, y: sy }, { x: tx, y: ty }, roomB);
    const prog = Math.min(1, ((t - (a.walkStart || t)) / 1800));
    const pos = walkPathPos(path, prog);
    drawStanding(ctx, Math.round(pos.x), Math.round(pos.y), pal, { status: prog < 1 ? 'walk' : 'idle', walkFrame: Math.floor(t / 120) });
  }
}
