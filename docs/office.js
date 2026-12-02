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
      if (status === 'reading' && key === 'a') dy = PIX;
      if (status === 'walk' && (y === 10 || y === 11)) { if ((walkFrame + (x < 6 ? 0 : 1)) % 2) continue; } // legs alternate
      ctx.fillStyle = pal[key] || '#f0f';
      ctx.fillRect(px + x * PIX + dx, py + y * PIX + dy, PIX, PIX);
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

// ---- presets de escritório --------------------------------------------------
// state.preset: 'startup' | 'hacker' | 'cafeteria' | 'espaco' | ''/undefined = padrão.
export const PRESETS = ['startup', 'hacker', 'cafeteria', 'espaco'];
function presetPal(preset) {
  switch (preset) {
    case 'startup':
      return { wall: '#e7ebf2', base: '#c3cad6', floor: ['#caa471', '#cea978', '#c59e6b', '#d2ae7c'], seam: 'rgba(96,74,44,.22)' };
    case 'hacker':
      return { wall: '#161a24', base: '#0d1017', floor: ['#22262f', '#252932', '#20242c', '#282c36'], seam: 'rgba(0,255,140,.08)', skyN: '#02180c', star: 'rgba(120,255,170,' };
    case 'cafeteria':
      return { wall: '#f3e3c8', base: '#d8c4a2', floor: null, seam: 'rgba(120,60,40,.25)' }; // floor null = xadrez
    case 'espaco':
      return { wall: '#0b1026', base: '#141a33', floor: ['#39404f', '#3d4453', '#363d4b', '#404756'], seam: 'rgba(150,170,220,.18)', skyD: '#05070f', skyN: '#05070f' };
    default: return null;
  }
}

function drawFloor(ctx, preset = null) {
  if (preset === 'cafeteria') {
    // piso xadrez de lanchonete
    for (let y = 2; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#efe6d8' : '#c2504a';
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        ctx.fillStyle = 'rgba(120,60,40,.18)';
        ctx.fillRect(x * TILE, y * TILE, TILE, 1);
        ctx.fillRect(x * TILE, y * TILE, 1, TILE);
      }
    }
    return;
  }
  const pal = presetPal(preset);
  const shades = pal ? pal.floor : ['#b98d5f', '#bd9468', '#b3885a', '#c09a6e'];
  const seam = pal ? pal.seam : 'rgba(90,60,30,.25)';
  // wood planks
  for (let y = 2; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const n = hash(`${x},${y}`);
      ctx.fillStyle = shades[n % shades.length];
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      ctx.fillStyle = seam; // plank seams
      if ((n >>> 4) % 3 === 0) ctx.fillRect(x * TILE + (n % 12), y * TILE, 1, TILE);
      ctx.fillRect(x * TILE, y * TILE, TILE, 1);
    }
  }
}

function drawWall(ctx, night = 0, preset = null) {
  const pal = presetPal(preset);
  ctx.fillStyle = pal ? pal.wall : '#e8dcc0';
  ctx.fillRect(0, 0, COLS * TILE, TILE * 2);
  ctx.fillStyle = pal ? pal.base : '#c9b892'; // baseboard
  ctx.fillRect(0, TILE * 2 - 3, COLS * TILE, 3);
  if (preset === 'espaco') { // estrelas na parede
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 26; i++) {
      const sx = hash(`ws${i}`) % (COLS * TILE);
      const sy = 2 + (hash(`ws2${i}`) % (TILE * 2 - 6));
      ctx.fillRect(sx, sy, 1, 1);
    }
  }

  // three windows over the desk groups (sky follows the day/night cycle)
  const skyD = pal && pal.skyD ? pal.skyD : '#aee3ff';
  const skyN = pal && pal.skyN ? pal.skyN : '#131c40';
  for (const wx of [2, 10, 18]) {
    const x = wx * TILE, y = 5, w = TILE * 4, h = 22;
    ctx.fillStyle = preset === 'espaco' ? '#9aa4b8' : '#fdfdfd'; // frame
    ctx.fillRect(x - 2, y - 2, w + 4, h + 6);
    ctx.fillStyle = mixHex(skyD, skyN, preset === 'espaco' ? 0 : night); // sky
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = mixHex(pal && pal.skyD ? pal.skyD : '#d8f1ff', pal && pal.skyN ? pal.skyN : '#0d1430', preset === 'espaco' ? 0 : night);
    ctx.fillRect(x, y + h - 7, w, 7);
    if (preset === 'espaco') { // janela dá pro espaço: estrelas + planeta
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(x + 3 + (hash(`sp${wx},${i}`) % (w - 8)), y + 2 + (hash(`sp2${wx},${i}`) % 16), 1, 1);
      }
      const ex = x + 5 + (wx % 3) * 6, ey = y + 3;
      ctx.fillStyle = '#2e6fb2'; // planeta
      ctx.fillRect(ex, ey, 8, 8);
      ctx.fillRect(ex - 1, ey + 2, 10, 4);
      ctx.fillStyle = '#3f9e4d';
      ctx.fillRect(ex + 1, ey + 1, 3, 2);
      ctx.fillRect(ex + 5, ey + 4, 2, 3);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.fillRect(ex + 2, ey + 2, 2, 1);
    } else if (night < 0.5) {
      ctx.fillStyle = '#fff7c2'; // sun
      ctx.fillRect(x + 6, y + 3, 5, 5);
    } else {
      ctx.fillStyle = '#f4f1d8'; // moon
      ctx.fillRect(x + w - 13, y + 3, 5, 5);
      ctx.fillStyle = mixHex('#f4f1d8', '#131c40', 0.45);
      ctx.fillRect(x + w - 12, y + 4, 2, 2);
      if (night > 0.2) { // stars
        ctx.fillStyle = `${pal && pal.star ? pal.star : 'rgba(255,255,255,'}${0.85 * night})`;
        for (let i = 0; i < 4; i++) {
          const sx = x + 3 + (hash(`st${wx},${i}`) % (w - 8));
          const sy = y + 2 + (hash(`st2${wx},${i}`) % 9);
          ctx.fillRect(sx, sy, 1, 1);
        }
      }
    }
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
export const WORKING_STATES = new Set(['typing', 'reading', 'running', 'working', 'waiting', 'error']);
const IDLE_DELAY_MS = 5000;   // how long idle before heading to the games room
const WALK_MS = 900;
const WALK_SPEED = 0.11;      // px/ms (~110 px/s): passo de gente, não disparada
const WALK_STRIDE = 13;       // px por meio-passo: cadência das pernas e do balanço
// suaviza o progresso da caminhada: acelera no começo e desacelera no fim
function easeWalk(p) { return p * p * (3 - 2 * p); }
const CORNER_MS = 240;        // pausa pra olhar pro lado antes de virar o corredor
const SIT_MS = 300;           // animação de sentar na cadeira
const STAND_MS = 300;         // animação de levantar da cadeira
const GREET_MS = 1500;        // conversinha quando dois bonecos se cruzam
// cada boneco tem seu ritmo e tamanho de passo (derivados do id, estáveis)
function agentPace(id) { return 0.85 + (hash('pace' + id) % 40) / 100; }
function agentStride(id) { return WALK_STRIDE * (0.9 + (hash('stride' + id) % 25) / 100); }

// Linha do tempo da caminhada: trechos andados (com aceleração suave em cada um)
// intercalados com pausas nas esquinas, quando o boneco olha pro lado antes de virar.
function buildTimeline(path, speed) {
  const segs = [];
  let t = 0, d0 = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 0.5) continue;
    const dur = Math.max(200, len / speed);
    segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, len, t0: t, t1: t + dur, d0, look: 0 });
    t += dur; d0 += len;
    if (i < path.length - 1) {
      segs.push({ pause: true, ax: b.x, ay: b.y, bx: b.x, by: b.y, len: 0, t0: t, t1: t + CORNER_MS, d0, look: Math.sign(path[i + 1].x - b.x) || 0 });
      t += CORNER_MS;
    }
  }
  return { segs, total: t, len: d0 };
}
function timelineAt(tl, te) {
  const segs = tl.segs;
  if (!segs.length) return null;
  let s = segs[segs.length - 1];
  for (const g of segs) { if (te < g.t1) { s = g; break; } }
  if (s.pause) return { x: s.ax, y: s.ay, look: s.look, dist: s.d0 };
  const p = Math.min(1, Math.max(0, (te - s.t0) / (s.t1 - s.t0)));
  const e = easeWalk(p);
  return { x: s.ax + (s.bx - s.ax) * e, y: s.ay + (s.by - s.ay) * e, look: 0, dist: s.d0 + e * s.len };
}
const leisure = new Map();    // id -> {pos:{x,y}, target:{x,y,mode,activity}, since, idleSince, phase}

function deskSeat(laidOut, a) {
  const d = deskPos(laidOut, a);
  return { x: d.x * TILE + 8 - 12, y: d.y * TILE + 14, mode: 'seat', desk: d };
}

function computeLeisure(a, laidOut, t, idleDelay, snap = false, party = null) {
  let L = leisure.get(a.id);
  if (!L) { L = { pos: null, target: null, since: 0, idleSince: null, phase: 'desk' }; leisure.set(a.id, L); }

  const games = laidOut.find(r => r.kind === 'games');
  let target;
  if (party && party.type === 'pizza' && a.status !== 'walk' && !WORKING_STATES.has(a.status)) {
    // festinha de pizza: quem está de bobeira vai comer (em vez de jogar)
    const slots = pizzaSlots();
    const s = slots[hash(a.id) % slots.length];
    L.idleSince = null;
    target = { x: s.x + (hash(a.id) % 5), y: s.y, mode: 'play', activity: 'pizza' };
  } else if (a.status === 'idle' && games) {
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
    const wasSeated = L.target && L.target.mode === 'seat';
    L.path = routePath(laidOut, { ...L.pos }, { x: target.x, y: target.y }, roomB);
    L.tl = buildTimeline(L.path, WALK_SPEED * agentPace(a.id));
    L.stride = agentStride(a.id);
    L.len = L.tl.len;
    L.dur = L.tl.total;
    L.target = target;
    // levantar da cadeira: instante em pé antes de sair andando
    const standing = wasSeated && target.mode !== 'seat' && !snap;
    L.standUntil = standing ? t + STAND_MS : 0;
    L.standPos = standing ? { ...L.pos } : null;
    L.since = snap ? t - L.dur * 2 : t + (standing ? STAND_MS : 0);
    L.arrivedAt = null;
    L.greeted = null;
    L.hold = null;
  } else if (snap) {
    L.since = t - L.dur * 2;
  }
  // conversinha de corredor: outro boneco segurou este pra conversar
  if (L.hold && t >= L.hold.until) { L.since += L.hold.until - L.hold.t0; L.hold = null; }
  const te = snap ? L.dur + 1 : Math.max(0, t - L.since);
  const prog = snap || !(L.dur > 0) ? 1 : Math.min(1, te / L.dur);
  const st = L.path && L.tl ? timelineAt(L.tl, Math.min(te, L.dur)) : null;
  if (L.hold) {
    L.phase = 'greet'; // posição congelada no ponto do encontro
  } else {
    L.pos = st ? { x: st.x, y: st.y } : { x: target.x, y: target.y };
    L.walkDist = st ? st.dist : 0;
    L.look = st ? st.look : 0;
    const prevPhase = L.phase;
    if (t < (L.standUntil || 0)) { L.phase = 'standup'; L.pos = L.standPos || L.pos; }
    else L.phase = prog < 1 ? 'walk' : target.mode;
    // acabou de chegar andando: dispara a animação de sentar
    if (prog >= 1 && prevPhase === 'walk' && L.arrivedAt == null) L.arrivedAt = t;
  }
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

// ---- temas sazonais ---------------------------------------------------------
// state.theme: id do tema, '' = sem tema, undefined = automático pela data.
export const THEMES = ['natal', 'anonovo', 'carnaval', 'pascoa', 'junina', 'halloween'];
export function autoTheme(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  if (m === 12 && day <= 25) return 'natal';
  if ((m === 12 && day >= 26) || (m === 1 && day <= 6)) return 'anonovo';
  if (m === 2 && day <= 25) return 'carnaval';
  if ((m === 3 && day >= 20) || (m === 4 && day <= 20)) return 'pascoa';
  if (m === 6) return 'junina';
  if (m === 10 && day >= 15) return 'halloween';
  return null;
}

// pisca-pisca no rodapé da parede
function drawStringLights(ctx, colors, t, night) {
  const y0 = TILE * 2 + 2;
  for (let i = 0, x = 4; x < COLS * TILE - 4; x += 11, i++) {
    const sag = Math.round(Math.sin((x / COLS) * 0.35) * 2 + 2);
    const c = colors[i % colors.length];
    const blink = (Math.floor(t / 450) + i) % 4 === 0;
    if (night > 0.2 && !blink) {
      ctx.fillStyle = `rgba(255,255,220,${0.12 * night})`;
      ctx.fillRect(x - 2, y0 + sag - 2, 7, 7);
    }
    ctx.fillStyle = blink ? shade(c, 0.45) : c;
    ctx.fillRect(x, y0 + sag, 3, 3);
  }
}

// bandeirinhas (triângulos de 3 fileiras de pixels)
function drawBunting(ctx, colors) {
  const y0 = TILE * 2 + 2;
  for (let i = 0, x = 6; x < COLS * TILE - 6; x += 14, i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(x, y0, 6, 2);
    ctx.fillRect(x + 1, y0 + 2, 4, 2);
    ctx.fillRect(x + 2, y0 + 4, 2, 2);
  }
}

function drawTree(ctx, x, y, t) { // x = centro, y = base (px)
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x - 26, y - 3, 52, 4);
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(x - 4, y - 8, 8, 8); // tronco
  const greens = ['#1b5e20', '#2e7d32', '#43a047'];
  const layers = [[46, 18], [34, 29], [22, 39]];
  layers.forEach(([w, topOff], i) => {
    const prevOff = i === 0 ? 8 : layers[i - 1][1];
    ctx.fillStyle = greens[i % 3];
    ctx.fillRect(x - w / 2, y - topOff, w, topOff - prevOff);
  });
  ctx.fillStyle = '#ffd54f'; // estrela
  ctx.fillRect(x - 2, y - 45, 5, 5);
  ctx.fillRect(x - 1, y - 47, 3, 9);
  const cols = ['#ff5252', '#ffd54f', '#80d8ff', '#ff80c0'];
  for (let i = 0; i < 10; i++) { // enfeites que piscam
    const row = i % 3;
    const lw = [40, 28, 16][row];
    const lx = x - lw / 2 + (hash(`orn${i}`) % Math.max(1, lw - 4));
    const ly = y - 13 - row * 10;
    const blink = (Math.floor(t / 400) + i) % 3 === 0;
    ctx.fillStyle = blink ? '#ffffff' : cols[i % 4];
    ctx.fillRect(lx, ly, 3, 3);
  }
  ctx.fillStyle = '#b23a48'; ctx.fillRect(x - 24, y - 8, 10, 8); // presentes
  ctx.fillStyle = '#ffd54f'; ctx.fillRect(x - 20, y - 8, 2, 8);
  ctx.fillStyle = '#3b6ea5'; ctx.fillRect(x + 14, y - 8, 10, 8);
  ctx.fillStyle = '#fff'; ctx.fillRect(x + 18, y - 8, 2, 8);
}

function drawPumpkin(ctx, x, y, t, night) { // x,y = top-left
  ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(x + 1, y + 11, 14, 3);
  ctx.fillStyle = '#e07b1f';
  ctx.fillRect(x + 2, y + 2, 12, 10);
  ctx.fillRect(x, y + 4, 16, 6);
  ctx.fillStyle = '#c96a15'; // gomos
  ctx.fillRect(x + 5, y + 2, 1, 10);
  ctx.fillRect(x + 10, y + 2, 1, 10);
  ctx.fillStyle = '#3a6b2a'; ctx.fillRect(x + 7, y, 3, 3); // talo
  const glow = night > 0.3 && (Math.floor(t / 600) % 2 === 0);
  ctx.fillStyle = glow ? '#ffd54f' : '#3a1c00'; // cara
  ctx.fillRect(x + 4, y + 5, 2, 2);
  ctx.fillRect(x + 11, y + 5, 2, 2);
  ctx.fillRect(x + 5, y + 9, 7, 2);
}

function drawBonfire(ctx, x, y, t) { // x = centro, y = base
  ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(x - 12, y - 2, 24, 3);
  ctx.fillStyle = '#5b3a29'; // lenhas
  ctx.fillRect(x - 10, y - 5, 20, 3);
  ctx.fillRect(x - 8, y - 8, 16, 3);
  const f = Math.floor(t / 200) % 2;
  ctx.fillStyle = '#e65100'; // chamas
  ctx.fillRect(x - 6, y - 16 - f * 2, 12, 8 + f * 2);
  ctx.fillStyle = '#ff9800';
  ctx.fillRect(x - 4, y - 20 + f * 2, 8, 10 - f * 2);
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(x - 2, y - 17 - f, 4, 8 + f);
}

function drawEggs(ctx) {
  const spots = [[3.2, 13.4], [7.5, 13.6], [15.5, 13.4], [21.5, 13.5]];
  const cols = ['#ff80c0', '#80d8ff', '#ffd54f', '#a5d6a7'];
  spots.forEach(([tx, ty], i) => {
    const x = tx * TILE, y = ty * TILE;
    ctx.fillStyle = cols[i % 4];
    ctx.fillRect(x, y, 5, 6);
    ctx.fillRect(x + 1, y - 1, 3, 1);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y + 2, 5, 1);
  });
  // cestinha perto da porta
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(10.6 * TILE, 13.2 * TILE, 14, 8);
  ctx.fillStyle = '#6d4c41'; ctx.fillRect(10.6 * TILE, 13.2 * TILE, 14, 2);
  ctx.fillStyle = '#ff80c0'; ctx.fillRect(10.8 * TILE, 13.05 * TILE, 3, 3);
  ctx.fillStyle = '#80d8ff'; ctx.fillRect(11.3 * TILE, 13.05 * TILE, 3, 3);
}

function drawConfetti(ctx) {
  const cols = ['#2e8b57', '#ffd54f', '#ff80c0', '#3b6ea5', '#ff5252'];
  for (let i = 0; i < 46; i++) {
    const x = (hash(`cf${i}`) % (COLS * TILE - 4)) + 2;
    const y = (12.4 * TILE) + (hash(`cfy${i}`) % (1.4 * TILE));
    ctx.fillStyle = cols[i % 5];
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawFireworks(ctx, t, night) {
  if (night <= 0.3) return;
  const cols = ['#ffd54f', '#ff80c0', '#80d8ff'];
  for (const [wi, wx] of [2, 10, 18].entries()) {
    const cx = wx * TILE + 20 + (hash(`fw${wi}`) % 24), cy = 10 + (hash(`fwy${wi}`) % 6);
    const phase = (t / 700 + wi) % 3;
    if (phase > 1.6) continue;
    const r = 2 + phase * 4;
    ctx.fillStyle = cols[wi % 3];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 2, 2);
    }
  }
}

function drawSpiderWeb(ctx, x, y) { // canto superior direito
  ctx.fillStyle = 'rgba(220,220,220,.5)';
  ctx.fillRect(x, y, 20, 1);
  ctx.fillRect(x + 19, y, 1, 16);
  ctx.fillRect(x + 4, y + 3, 12, 1);
  ctx.fillRect(x + 15, y + 3, 1, 9);
  ctx.fillRect(x + 8, y + 7, 8, 1);
  ctx.fillRect(x + 4, y + 3, 1, 6);
  ctx.fillRect(x + 9, y + 11, 5, 1);
}

function drawTheme(ctx, theme, t, night) {
  switch (theme) {
    case 'natal':
      drawStringLights(ctx, ['#ff5252', '#43a047', '#ffd54f', '#80d8ff'], t, night);
      drawTree(ctx, Math.round(1.7 * TILE), Math.round(13.9 * TILE), t);
      break;
    case 'anonovo':
      drawStringLights(ctx, ['#ffd54f', '#ffffff', '#fff7c2'], t, night);
      drawFireworks(ctx, t, night);
      break;
    case 'carnaval':
      drawBunting(ctx, ['#2e8b57', '#ffd54f', '#3b6ea5', '#ff80c0']);
      drawConfetti(ctx);
      break;
    case 'pascoa':
      drawEggs(ctx);
      drawStringLights(ctx, ['#ff80c0', '#80d8ff', '#a5d6a7'], t, night);
      break;
    case 'junina':
      drawBunting(ctx, ['#ff5252', '#ffd54f', '#2e8b57', '#3b6ea5', '#ff80c0']);
      drawBonfire(ctx, Math.round(6.5 * TILE), Math.round(13.8 * TILE), t);
      break;
    case 'halloween':
      drawStringLights(ctx, ['#e07b1f', '#7d4aa8', '#e07b1f'], t, night);
      drawPumpkin(ctx, Math.round(10.3 * TILE), Math.round(13.1 * TILE), t, night);
      drawPumpkin(ctx, Math.round(13.4 * TILE), Math.round(13.1 * TILE), t, night);
      drawSpiderWeb(ctx, Math.round(22.6 * TILE), 2);
      break;
  }
}

// ---- main -----------------------------------------------------------------

// Where every agent is on screen right now (unscaled pixels, sprite top-left).
// Used by drawOffice and by the page for tap hit-testing / scoreboard.
export function agentPositions(state, t) {
  const agents = state.agents || state || [];
  const laidOut = layoutRooms(state.rooms);
  const idleDelay = state.leisureMs ?? IDLE_DELAY_MS;
  const party = currentParty(state, t);
  const out = new Map();
  for (const a of agents) {
    if (a.status === 'walk') continue;
    const L = computeLeisure(a, laidOut, t, idleDelay, false, party);
    out.set(a.id, { x: L.pos.x, y: L.pos.y, phase: L.phase, walkDist: L.walkDist || 0, stride: L.stride, look: L.look || 0, greetDir: L.greetDir || 0, standLeft: L.standUntil ? Math.max(0, L.standUntil - t) : 0, sitP: (L.arrivedAt != null && L.target && L.target.mode === 'seat' && t - L.arrivedAt < SIT_MS) ? (t - L.arrivedAt) / SIT_MS : null, activity: L.target && L.target.activity, desk: deskPos(laidOut, a), agent: a });
  }
  for (const id of [...leisure.keys()]) if (!agents.find(a => a.id === id)) leisure.delete(id);
  for (const a of agents) {
    if (a.status !== 'walk') continue;
    const desk = deskPos(laidOut, a);
    const sx = DOOR.x * TILE + 8 - 12, sy = DOOR.y * TILE - 30;
    const tx = desk.x * TILE + 8 - 12, ty = desk.y * TILE + 14;
    const roomB = laidOut.find(r => r.id === a.room) || laidOut[0];
    const path = routePath(laidOut, { x: sx, y: sy }, { x: tx, y: ty }, roomB);
    const tl = buildTimeline(path, WALK_SPEED * agentPace(a.id));
    const dur = tl.total || WALK_MS;
    const te = Math.min(Math.max(0, t - (a.walkStart || t)), dur);
    const st = timelineAt(tl, te) || { x: tx, y: ty, look: 0, dist: tl.len };
    out.set(a.id, { x: st.x, y: st.y, phase: 'walkin', walkDist: st.dist, stride: agentStride(a.id), look: st.look || 0, desk, agent: a });
  }

  // bonecos andando se desviam um do outro e conversam quando se cruzam
  const walkers = [...out.entries()].filter(([, P]) => P.phase === 'walk' || P.phase === 'walkin');
  for (let i = 0; i < walkers.length; i++) {
    for (let j = i + 1; j < walkers.length; j++) {
      const [idA, A] = walkers[i], [idB, B] = walkers[j];
      const adx = Math.abs(B.x - A.x), ady = Math.abs(B.y - A.y);
      if (adx < 16 && ady < 8) {
        // desvio: cada um cede um pouco pro lado ao passar
        const k = (1 - adx / 16) * 4;
        A.oy = (A.oy || 0) - k;
        B.oy = (B.oy || 0) + k;
      }
      // conversinha: dois passeantes próximos param e trocam um balão (uma vez por caminhada)
      if (adx < 22 && ady < 10 && A.phase === 'walk' && B.phase === 'walk') {
        const LA = leisure.get(idA), LB = leisure.get(idB);
        if (LA && LB && !LA.hold && !LB.hold && !(LA.greeted && LA.greeted[idB])) {
          LA.hold = { t0: t, until: t + GREET_MS };
          LB.hold = { t0: t, until: t + GREET_MS };
          LA.greeted = { ...(LA.greeted || {}), [idB]: 1 };
          LB.greeted = { ...(LB.greeted || {}), [idA]: 1 };
          LA.greetDir = Math.sign(B.x - A.x) || 1;
          LB.greetDir = -LA.greetDir;
          A.phase = 'greet'; B.phase = 'greet';
          A.greetDir = LA.greetDir; B.greetDir = LB.greetDir;
        }
      }
    }
  }
  return out;
}

// ---- festinhas: pizza e comemoração ------------------------------------------
// Pizza: de tempos em tempos chega uma entrega e quem está de bobeira vai comer.
// state.party: {type:'pizza'} força a festa (demo/testes).
let partyState = { type: null, until: 0, next: 6 * 60000 + (hash('pizza') % (6 * 60000)) };
function currentParty(state, t) {
  if (state.party && state.party.type) return state.party;
  if (partyState.type && t > partyState.until) {
    partyState.type = null;
    partyState.next = t + (18 + (hash('pz' + Math.floor(t / 60000)) % 18)) * 60000; // daqui a 18-36min
  }
  if (!partyState.type && t > partyState.next) {
    partyState.type = 'pizza';
    partyState.until = t + 3 * 60000;
  }
  return partyState.type ? partyState : null;
}
const PIZZA_SPOT = { x: 11 * TILE, y: 12.2 * TILE }; // mesinha no corredor de baixo
function pizzaSlots() {
  const { x, y } = PIZZA_SPOT;
  return [
    { x: x - 26, y: y - 2 }, { x: x + 52, y: y - 2 }, { x: x - 14, y: y + 3 },
    { x: x + 40, y: y + 3 }, { x: x - 38, y: y + 1 }, { x: x + 64, y: y + 1 },
  ];
}
function drawParty(ctx, t) {
  const { x, y } = PIZZA_SPOT;
  // mesinha
  ctx.fillStyle = '#7a5a34'; ctx.fillRect(x - 8, y + 14, 4, 10); ctx.fillRect(x + 42, y + 14, 4, 10);
  rrect(ctx, x - 12, y + 8, 62, 8, 2, '#8a6a40');
  // caixas empilhadas
  ctx.fillStyle = '#d9b98a'; ctx.fillRect(x - 8, y - 2, 22, 5);
  ctx.fillStyle = '#caa874'; ctx.fillRect(x - 7, y - 6, 20, 4);
  ctx.fillStyle = '#d9b98a'; ctx.fillRect(x + 28, y, 22, 5);
  // caixa aberta com pizza
  ctx.fillStyle = '#e8cf9e'; ctx.fillRect(x + 3, y + 2, 24, 6);
  ctx.fillStyle = '#e0a100'; ctx.fillRect(x + 6, y + 3, 18, 4); // queijo
  ctx.fillStyle = '#b23a48'; // pepperoni
  ctx.fillRect(x + 8, y + 4, 2, 2); ctx.fillRect(x + 14, y + 3, 2, 2); ctx.fillRect(x + 19, y + 4, 2, 2);
  // vapor quentinho
  if (Math.floor(t / 400) % 2 === 0) {
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.fillRect(x + 10, y - 2, 1, 2); ctx.fillRect(x + 18, y - 3, 1, 2);
  }
}

// comemoração: chuva de confete quando um agente entrega uma tarefa (done)
const lastStatus = new Map();
const celebrating = new Map(); // id -> until
function trackCelebrations(agents, t) {
  for (const a of agents) {
    const prev = lastStatus.get(a.id);
    if (a.status === 'done' && prev !== 'done') celebrating.set(a.id, t + 20000);
    lastStatus.set(a.id, a.status);
  }
  for (const [id, until] of celebrating) if (t > until) celebrating.delete(id);
}
const CONFETTI = ['#ff4081', '#ffd54f', '#80d8ff', '#7cfc00', '#c96f2b', '#b388ff'];
function drawCelebration(ctx, P, t, id) {
  const h = hash('cf' + id);
  for (let i = 0; i < 14; i++) {
    const fx = P.x - 12 + ((h + i * 37) % 48);
    const fy = P.y - 40 + ((Math.floor(t / 6) + i * 53 + h) % 90);
    if (fy > P.y + 26) continue;
    ctx.fillStyle = CONFETTI[(h + i) % CONFETTI.length];
    ctx.fillRect(Math.round(fx), Math.round(fy), i % 2 ? 2 : 1, 2);
  }
}

// ---- day/night --------------------------------------------------------------
function smooth(a, b, x) { const f = Math.min(1, Math.max(0, (x - a) / (b - a))); return f * f * (3 - 2 * f); }
// state.dayPhase: 0..1 (0 = midnight, 0.5 = noon). undefined -> always day.
export function nightFactor(dayPhase) {
  if (dayPhase == null) return 0;
  const h = (((dayPhase % 1) + 1) % 1) * 24;
  return Math.min(1, smooth(17, 20, h) + (h < 7 ? 1 - smooth(5, 7, h) : 0));
}
function mixHex(c1, c2, f) {
  const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
  const ch = (sa, sb) => Math.max(0, Math.min(255, Math.round(sa + (sb - sa) * f)));
  return '#' + [ch(a >> 16, b >> 16), ch((a >> 8) & 255, (b >> 8) & 255), ch(a & 255, b & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
}

// night pass: dims everything, then lights it back up (lamps, monitors, neon)
function drawNight(ctx, night, laidOut, positions, state) {
  ctx.fillStyle = `rgba(8,10,30,${0.55 * night})`;
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  // warm lamp pools over the desks
  for (const room of laidOut) for (const d of room.desks) {
    const cx = d.x * TILE + 8, cy = d.y * TILE + 22;
    ctx.fillStyle = `rgba(255,205,120,${0.05 * night})`; ctx.fillRect(cx - 42, cy - 30, 84, 60);
    ctx.fillStyle = `rgba(255,205,120,${0.06 * night})`; ctx.fillRect(cx - 30, cy - 22, 60, 44);
    ctx.fillStyle = `rgba(255,205,120,${0.07 * night})`; ctx.fillRect(cx - 18, cy - 14, 36, 28);
  }
  // monitor glow on desks with someone working
  for (const P of positions.values()) {
    if (P.phase !== 'seat' || !P.agent || !WORKING_STATES.has(P.agent.status)) continue;
    const cx = P.desk.x * TILE + 8;
    ctx.fillStyle = `rgba(120,200,255,${0.14 * night})`;
    ctx.fillRect(cx - 14, P.desk.y * TILE - 2, 28, 18);
  }
  // neon signs shine at night
  for (const o of (state.objects || [])) {
    if (o.type !== 'neon') continue;
    ctx.fillStyle = `rgba(255,64,129,${0.22 * night})`;
    ctx.fillRect(o.x * TILE - 8, o.y * TILE - 4, 64, 24);
    ctx.fillStyle = `rgba(255,120,180,${0.25 * night})`;
    ctx.fillRect(o.x * TILE + 2, o.y * TILE + 3, 44, 10);
  }
}

// decoração extra de cada preset (cores já consideram a noite)
function drawPresetDecor(ctx, preset, t, night) {
  if (preset === 'startup') {
    // tapete da área de convivência + vasinhos
    rrect(ctx, 8.5 * TILE, 11.6 * TILE, 7 * TILE, 2.4 * TILE, 5, 'rgba(74,122,168,.28)');
    rrect(ctx, 8.8 * TILE, 11.9 * TILE, 6.4 * TILE, 1.8 * TILE, 4, 'rgba(120,170,220,.28)');
    for (const px of [Math.round(0.6 * TILE), Math.round(23 * TILE)]) {
      const py = Math.round(13.4 * TILE);
      ctx.fillStyle = '#b23a48'; ctx.fillRect(px, py, 8, 6);
      ctx.fillStyle = '#2e8b57';
      ctx.fillRect(px + 1, py - 4, 2, 4); ctx.fillRect(px + 4, py - 6, 2, 6); ctx.fillRect(px + 6, py - 3, 2, 3);
    }
  } else if (preset === 'hacker') {
    // rodapé neon + chuva de pixels nas janelas + terminal no quadro
    ctx.fillStyle = 'rgba(0,255,140,.5)'; ctx.fillRect(0, TILE * 2 - 1, COLS * TILE, 1);
    for (const wx of [2, 10, 18]) {
      for (let i = 0; i < 6; i++) {
        const col = wx * TILE + 4 + (hash(`mx${wx},${i}`) % 56);
        const yy = 5 + ((Math.floor(t / 90) + i * 7 + (hash(`my${wx},${i}`) % 20)) % 20);
        ctx.fillStyle = i % 3 ? 'rgba(0,255,140,.75)' : 'rgba(160,255,200,.9)';
        ctx.fillRect(col, yy, 1, 2);
      }
    }
    ctx.fillStyle = '#0f3'; ctx.font = '6px monospace';
    ctx.fillText('root@office:~$', Math.round(6.7 * TILE), 27);
  } else if (preset === 'cafeteria') {
    // luminárias penduradas + quadro de menu
    for (const lx of [4.5, 12, 19.5]) {
      const x = Math.round(lx * TILE);
      ctx.fillStyle = '#5a4632'; ctx.fillRect(x, 0, 1, 14);
      ctx.fillStyle = '#c2504a'; ctx.fillRect(x - 3, 14, 7, 3);
      ctx.fillStyle = mixHex('#cbb9a0', '#ffd98a', night); ctx.fillRect(x - 1, 17, 3, 2);
      if (night > 0.1) { ctx.fillStyle = `rgba(255,215,140,${0.10 * night})`; ctx.fillRect(x - 8, 18, 17, 26); }
    }
    ctx.fillStyle = '#3a2f28'; ctx.fillRect(270, 6, 16, 20);
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(272, 9, 12, 1); ctx.fillRect(272, 13, 9, 1); ctx.fillRect(272, 17, 11, 1); ctx.fillRect(272, 21, 7, 1);
  } else if (preset === 'espaco') {
    // pôster de foguete + luz de status piscando
    const px = Math.round(23.15 * TILE), py = 3;
    ctx.fillStyle = '#c9d2e0'; ctx.fillRect(px + 3, py, 4, 10);      // corpo
    ctx.fillStyle = '#d94f3d'; ctx.fillRect(px + 3, py - 2, 4, 2);    // ponta
    ctx.fillRect(px + 1, py + 8, 2, 3); ctx.fillRect(px + 7, py + 8, 2, 3); // aletas
    ctx.fillStyle = '#7fd4ff'; ctx.fillRect(px + 4, py + 3, 2, 2);    // vigia
    ctx.fillStyle = '#ffb347'; ctx.fillRect(px + 4, py + 11, 2, 3);   // chama
    if (Math.floor(t / 600) % 2 === 0) {
      ctx.fillStyle = 'rgba(255,90,90,.9)'; ctx.fillRect(Math.round(22.6 * TILE), 4, 2, 2);
    }
  }
}

// ---- pets --------------------------------------------------------------------
// state.pet: { kind: 'cat'|'dog', color: '<hex ou nome>' } | null.
export const PETS = {
  cat: { colors: { laranja: '#e0a100', cinza: '#9aa0a6', preto: '#404040' } },
  dog: { colors: { caramelo: '#b06a2a', marrom: '#6b4a2a' } },
};
const petS = { x: 2.5 * TILE, tx: 8 * TILE, dir: 1, mode: 'walk', lastT: 0, until: 0 };
function computePet(t, night) {
  const s = petS;
  const dt = Math.min(200, Math.max(0, t - s.lastT)); s.lastT = t;
  const napX = DOOR.x * TILE - 40; // cantinho do capacho
  if (s.mode === 'walk') {
    if (night > 0.6) s.tx = napX; // de noite vai pro cantinho dormir
    const d = Math.sign(s.tx - s.x) || 1;
    s.dir = d;
    s.x += d * 0.05 * dt;
    if (Math.abs(s.x - s.tx) < 2) {
      const r = hash(`pet${Math.floor(t / 977)}`);
      if (night > 0.6 || r % 4 === 0) { s.mode = 'sleep'; s.until = t + 6000 + (r % 5) * 1000; }
      else { s.mode = 'pause'; s.until = t + 1500 + (r % 4) * 700; }
    }
  } else if (t > s.until && (s.mode !== 'sleep' || night <= 0.6)) {
    s.mode = 'walk';
    const r = hash(`petgo${Math.floor(t / 1313)}`);
    s.tx = (1.5 + (r % 200) / 10) * TILE; // passeia pelo corredor de baixo
  }
  return s;
}
function drawPet(ctx, x, y, kind, color, mode, dir, frame, t) {
  const dark = shade(color, 0.7);
  const f = mode === 'walk' ? frame % 2 : 0;
  if (mode === 'sleep') { // enrolado dormindo
    ctx.fillStyle = color;
    ctx.fillRect(x, y - 4, 9, 4);
    ctx.fillRect(x + 7, y - 3, 4, 3); // cabeça encostada
    ctx.fillStyle = dark;
    ctx.fillRect(x, y - 1, 11, 1);    // rabo por cima
    ctx.fillRect(x + 7, y - 4, 1, 1); // orelha
    return;
  }
  if (dir < 0) x += 2; // compensa o rabo do outro lado
  if (kind === 'cat') {
    ctx.fillStyle = dark; // rabo levantado atrás
    ctx.fillRect(x - 2, y - 7 + f, 2, 2);
    ctx.fillRect(x - 3, y - 8 + f, 1, 2);
    ctx.fillStyle = color;
    ctx.fillRect(x, y - 6, 10, 5);                       // corpo
    ctx.fillRect(x + 9, y - 8, 5, 5);                    // cabeça
    ctx.fillRect(x + 9, y - 9, 2, 1); ctx.fillRect(x + 12, y - 9, 2, 1); // orelhas
    ctx.fillRect(x + 1 + f, y - 1, 2, 1); ctx.fillRect(x + 7 - f, y - 1, 2, 1); // patas
    ctx.fillStyle = dark;
    ctx.fillRect(x + 12, y - 6, 1, 1); // olho
  } else {
    ctx.fillStyle = dark; // rabo abanando
    ctx.fillRect(x - 1 - f, y - 9 + f, 2, 3);
    ctx.fillStyle = color;
    ctx.fillRect(x, y - 7, 11, 6);                       // corpo
    ctx.fillRect(x + 10, y - 9, 5, 6);                   // cabeça
    ctx.fillRect(x + 15, y - 6, 2, 2);                   // focinho
    ctx.fillRect(x + 1 + f, y - 1, 2, 1); ctx.fillRect(x + 7 - f, y - 1, 2, 1); // patas
    ctx.fillStyle = dark;
    ctx.fillRect(x + 13, y - 9, 2, 3); // orelha caída
    ctx.fillRect(x + 16, y - 6, 1, 1); // nariz
  }
}
function drawPets(ctx, state, t, night) {
  const pet = state.pet;
  if (!pet || !pet.kind || !PETS[pet.kind]) return;
  const color = PETS[pet.kind].colors[pet.color] || pet.color || Object.values(PETS[pet.kind].colors)[0];
  const s = computePet(t, night);
  const y = Math.round(13.42 * TILE);
  drawPet(ctx, Math.round(s.x), y, pet.kind, color, s.mode, s.dir, Math.floor(t / 160), t);
  if (s.mode === 'sleep' && Math.floor(t / 700) % 2 === 0) {
    ctx.fillStyle = '#777'; ctx.font = '6px monospace';
    ctx.fillText('z', Math.round(s.x) + 13, y - 8);
  }
}

export function drawOffice(ctx, state, t) {
  const agents = state.agents || state || [];
  const laidOut = layoutRooms(state.rooms);
  const night = nightFactor(state.dayPhase);
  const preset = state.preset || null;

  drawWall(ctx, night, preset);
  drawFloor(ctx, preset);
  for (const room of laidOut) drawRoom(ctx, room);
  for (const o of (state.objects || [])) drawObject(ctx, o, t);

  // door mat
  ctx.fillStyle = '#7a4a21';
  rrect(ctx, DOOR.x * TILE - 14, DOOR.y * TILE + 4, 44, 10, 3, '#7a4a21');
  ctx.fillStyle = '#5e3818';
  ctx.fillRect(DOOR.x * TILE - 10, DOOR.y * TILE + 7, 36, 1);
  ctx.fillRect(DOOR.x * TILE - 10, DOOR.y * TILE + 10, 36, 1);

  const positions = agentPositions(state, t);

  for (const room of laidOut) for (const d of room.desks) drawChair(ctx, d.x, d.y);

  for (const a of agents) {
    const P = positions.get(a.id);
    if (!P) continue;
    const pal = characterPalette(a.id);
    const frame = Math.floor(t / 180) + (hash(a.id) % 4);
    if (P.phase === 'seat') {
      if (P.sitP != null) {
        // sentando: corpo desce na cadeira numa transição rápida
        drawStanding(ctx, Math.round(P.x), Math.round(P.y) - Math.round((1 - P.sitP) * 3), pal, { frame, status: 'idle' });
      } else {
        const st = a.status === 'working' ? 'typing' : a.status === 'done' || a.status === 'error' ? 'idle' : a.status;
        drawSeated(ctx, Math.round(P.x), Math.round(P.y), pal, { frame, status: st });
      }
    } else if (P.phase === 'standup') {
      // levantando: corpo sobe da cadeira antes de sair andando
      const p = 1 - (P.standLeft || 0) / STAND_MS;
      drawStanding(ctx, Math.round(P.x), Math.round(P.y) - 3 + Math.round(p * 3), pal, { frame, status: 'idle' });
    } else if (P.phase === 'play') {
      const act = P.activity;
      const bob = Math.round(Math.sin(t / 260 + hash(a.id)) * 1.5);
      const armsBusy = act === 'arcade' || act === 'foosball' || act === 'tv';
      drawStanding(ctx, Math.round(P.x), Math.round(P.y) + bob, pal, { frame, status: armsBusy ? 'typing' : 'idle' });
    } else if (P.phase === 'greet') {
      // conversinha de corredor: parados, olhando um pro outro, com balão
      drawStanding(ctx, Math.round(P.x), Math.round(P.y), pal, { frame, status: 'idle', lookX: P.greetDir || 0 });
      const papo = ['e aí?', 'opa!', 'oi!', 'fala!'];
      drawSayBubble(ctx, Math.round(P.x) + 12, Math.round(P.y) - 6, papo[hash(a.id + 'papo') % papo.length]);
    } else {
      // pernas e balanço vertical atrelados à distância andada (não ao relógio):
      // o passo acompanha a velocidade, inclusive na aceleração/desaceleração
      const dist = P.walkDist || 0;
      const stride = P.stride || WALK_STRIDE;
      const bob = Math.floor(dist / (stride / 2)) % 2 ? -1 : 0;
      drawStanding(ctx, Math.round(P.x + (P.ox || 0)), Math.round(P.y + (P.oy || 0)) + bob, pal, { status: 'walk', walkFrame: Math.floor(dist / stride), lookX: P.look || 0 });
    }
  }

  for (const room of laidOut) for (const d of room.desks) {
    const occupant = agents.find(a => {
      const P = positions.get(a.id);
      return P && P.phase === 'seat' && P.desk.x === d.x && P.desk.y === d.y;
    });
    drawDesk(ctx, d.x, d.y, !!occupant, occupant ? occupant.status : 'idle');
  }

  // festinha de pizza: mesinha no corredor (quem está de bobeira já veio comer)
  const party = currentParty(state, t);
  if (party && party.type === 'pizza') drawParty(ctx, t);

  for (const a of agents) {
    const P = positions.get(a.id);
    if (!P || P.phase !== 'seat') continue;
    const desk = P.desk;
    const px = P.x, py = P.y;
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

  // speech bubbles (evento say) sobre a cabeça, na mesa ou na sala de jogos
  for (const a of agents) {
    const P = positions.get(a.id);
    if (!P) continue;
    let say = agentBubble(a, t);
    if (!say && P.activity === 'pizza' && hash(a.id + Math.floor(t / 3000)) % 3 === 0) say = '🍕';
    if (say) drawSayBubble(ctx, P.x + 12, P.y - 6, say);
  }

  // confete pra quem acabou de entregar uma tarefa
  trackCelebrations(agents, t);
  for (const a of agents) {
    if (!celebrating.has(a.id)) continue;
    const P = positions.get(a.id);
    if (P) drawCelebration(ctx, P, t, a.id);
  }

  // decoração sazonal (automática pela data, ou escolhida na página)
  const theme = state.theme === '' ? null : (state.theme || autoTheme());
  if (theme) drawTheme(ctx, theme, t, night);
  if (preset) drawPresetDecor(ctx, preset, t, night);
  drawPets(ctx, state, t, night);

  if (night > 0.03) drawNight(ctx, night, laidOut, positions, state);
}
