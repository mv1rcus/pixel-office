// environment.js — chão, parede, mesas, cadeiras, salas e objetos decorativos.
// Toda a arte é procedural (desenhada por código); nenhum asset copiado.

import { TILE, COLS, ROWS } from './constants.js';
import { hash, mixHex, rrect } from './utils.js';

// ---- environment ----------------------------------------------------------

// ---- presets de escritório --------------------------------------------------
// state.preset: 'startup' | 'hacker' | 'cafeteria' | 'espaco' | ''/undefined = padrão.
export const PRESETS = ['startup', 'hacker', 'cafeteria', 'espaco', 'praia', 'zen', 'cyberpunk', 'biblioteca', 'mar', 'oeste'];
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
    case 'praia':
      return { wall: '#bfeaf0', base: '#e8d9a8', floor: ['#ecd9a0', '#e8d39a', '#f0dfa9', '#e4cf94'], seam: 'rgba(170,140,80,.18)', skyD: '#7fd0f0', skyN: '#1a2a5a' };
    case 'zen':
      return { wall: '#e6eddc', base: '#b9c4a4', floor: ['#c9c99a', '#cdcd9f', '#c4c493', '#d0d0a4'], seam: 'rgba(90,100,50,.28)', skyD: '#d9efd2', skyN: '#1a2a2a' };
    case 'cyberpunk':
      return { wall: '#1a0f2e', base: '#2a1148', floor: ['#1b1530', '#1e1736', '#181229', '#211a3a'], seam: 'rgba(255,0,200,.16)', skyD: '#2b0f4a', skyN: '#0a0420', star: 'rgba(255,90,220,' };
    case 'biblioteca':
      return { wall: '#5a3a26', base: '#3b2416', floor: ['#7a5232', '#7e5636', '#744c2d', '#825a3a'], seam: 'rgba(30,15,5,.35)', skyD: '#c9a86a', skyN: '#14102a' };
    case 'mar':
      return { wall: '#1d5f8f', base: '#16456b', floor: ['#c9b98a', '#cdbd8f', '#c3b383', '#d1c194'], seam: 'rgba(40,90,120,.22)', skyD: '#2a8fc4', skyN: '#0b2c52' };
    case 'oeste':
      return { wall: '#a8764a', base: '#6e4527', floor: ['#9a6a3e', '#a07042', '#946436', '#a67646'], seam: 'rgba(50,25,8,.35)', skyD: '#f2c98a', skyN: '#2a1a3a' };
    default: return null;
  }
}

export function drawFloor(ctx, preset = null) {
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

export function drawWall(ctx, night = 0, preset = null, t = 0, weather = null) {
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
    } else if (!weather && night < 0.5) {
      ctx.fillStyle = '#fff7c2'; // sun
      ctx.fillRect(x + 6, y + 3, 5, 5);
    } else if (!weather) {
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
    if (weather === 'nublado' || weather === 'chuva' || weather === 'neve' || weather === 'tempestade') {
      drawWeather(ctx, x, y, w, h, weather, t, wx, night);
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

// clima dentro da janela: nuvens, chuva, neve e relâmpago animados pelo tempo t
function drawWeather(ctx, x, y, w, h, weather, t, wx, night) {
  const tt = t || 0;
  if (weather === 'tempestade') { // céu mais pesado
    ctx.fillStyle = 'rgba(10,14,40,.35)';
    ctx.fillRect(x, y, w, h);
  }
  if (weather !== 'neve') { // nuvens atravessando devagar
    const nc = weather === 'tempestade' ? '#5a6070' : mixHex('#e8e8ee', '#8a90a0', night * 0.7);
    ctx.fillStyle = nc;
    for (let i = 0; i < 3; i++) {
      const cx = x + ((hash(`cl${wx},${i}`) + (tt / 90) * (1 + i * 0.3)) % (w + 24)) - 12;
      const cy = y + 2 + (hash(`cl2${wx},${i}`) % 8);
      ctx.fillRect(Math.round(cx), cy, 14, 4);
      ctx.fillRect(Math.round(cx) + 3, cy - 2, 8, 2);
    }
  }
  if (weather === 'chuva' || weather === 'tempestade') {
    const drops = weather === 'tempestade' ? 14 : 8;
    ctx.fillStyle = 'rgba(140,190,255,.8)';
    for (let i = 0; i < drops; i++) {
      const rx = x + 2 + (hash(`r${wx},${i}`) % (w - 6));
      const ry = y + ((hash(`r2${wx},${i}`) + tt / 22) % (h - 2));
      ctx.fillRect(rx, Math.round(ry), 1, 3);
      ctx.fillRect(rx - 1, Math.round(ry) + 2, 1, 1); // leve diagonal
    }
  }
  if (weather === 'neve') {
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 12; i++) {
      const fall = (hash(`s2${wx},${i}`) + tt / 55) % (h - 2);
      const sx = x + 2 + (hash(`s${wx},${i}`) % (w - 6)) + Math.round(Math.sin(tt / 500 + i) * 2);
      ctx.fillRect(Math.max(x + 1, Math.min(x + w - 2, sx)), y + Math.round(fall), 2, 2);
    }
  }
  if (weather === 'tempestade' && ((tt / 1000 + wx * 1.7) % 5) < 0.22) { // relâmpago
    ctx.fillStyle = 'rgba(255,255,240,.5)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#fffbe0';
    const bx = x + 8 + (hash(`b${wx}`) % (w - 20));
    ctx.fillRect(bx, y + 1, 2, 8);
    ctx.fillRect(bx - 2, y + 8, 2, 6);
    ctx.fillRect(bx - 1, y + 14, 2, 5);
  }
}

// festa de tarefas zeradas: chuva de confete no escritório inteiro + faixa
export function drawPartyConfetti(ctx, t) {
  const W = COLS * TILE, H = ROWS * TILE;
  const cores = ['#ffd54f', '#ff6fb1', '#59d6ff', '#7ee2a8', '#b39ddb', '#ff8a65'];
  for (let i = 0; i < 70; i++) {
    const x = (hash(`cf${i}`) % W) + Math.round(Math.sin(t / 350 + i) * 4);
    const y = (hash(`cf2${i}`) + t / 6) % H;
    ctx.fillStyle = cores[i % cores.length];
    ctx.fillRect(x, y, 3, 2);
    if (i % 3 === 0) ctx.fillRect(x + 1, y - 2, 1, 1);
  }
  rrect(ctx, W / 2 - 38, TILE * 2 + 2, 76, 11, 3, 'rgba(20,22,28,.88)');
  ctx.fillStyle = '#ffd54f';
  ctx.font = '6px monospace';
  ctx.fillText('TUDO PRONTO!', W / 2 - 22, TILE * 2 + 10);
}

// cor de cada IA: caneca e adesivo na mesa (quem está sentado define)
export const PROVIDER_COLORS = {
  claude: '#d97757', gemini: '#6c8cff', codex: '#2fbf8f', cursor: '#e8e8e8', qwen: '#8e5be8',
  copilot: '#8a5cf6', crush: '#ff6fb1', opencode: '#2dd4d4', aider: '#9acd32',
};
export function providerColor(provider) { return PROVIDER_COLORS[String(provider || '').toLowerCase()] || null; }

export function drawDesk(ctx, dx, dy, active, status, extra = {}) {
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
  const pc = providerColor(extra.provider);
  if (active && (status === 'typing' || status === 'working' || status === 'running')) {
    // código rolando no monitor: linhas curtas que sobem
    const t = extra.t || 0, seed = hash(`${dx},${dy}`);
    ctx.fillStyle = 'rgba(10,30,50,.55)';
    for (let i = 0; i < 4; i++) {
      const row = (Math.floor(t / 220) + i + seed) % 4;
      const len = 3 + (hash(`ln${seed},${Math.floor(t / 220) + i}`) % 8);
      ctx.fillRect(cx - 6 + (i % 2) * 2, y0 + 3 + row * 2 - (row === 0 ? 0 : 0), Math.min(len, 11), 1);
    }
  } else if (active && status === 'reading') {
    ctx.fillStyle = 'rgba(10,50,30,.5)';
    for (let i = 0; i < 3; i++) ctx.fillRect(cx - 6, y0 + 4 + i * 2, 12 - i * 3, 1);
  }
  if (pc) { ctx.fillStyle = pc; ctx.fillRect(cx - 9, y0 + 11, 18, 1); } // faixa da IA embaixo da tela
  ctx.fillStyle = '#20262e';
  ctx.fillRect(cx - 1, y0 + 12, 2, 2);

  // keyboard
  ctx.fillStyle = '#3a3f47';
  ctx.fillRect(cx - 8, y0 + 13, 16, 2);

  // coffee mug on some desks
  if (pc && active || hash(`mug${dx},${dy}`) % 2 === 0) {
    ctx.fillStyle = pc && active ? pc : '#fff';
    ctx.fillRect(x0 + 4, y0 + 3, 4, 4);
    ctx.fillStyle = '#ccc';
    ctx.fillRect(x0 + 8, y0 + 4, 1, 2);
  }
  if (pc && active) { // adesivo no canto da mesa
    ctx.fillStyle = pc; ctx.fillRect(x0 + w - 9, y0 + 3, 5, 5);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x0 + w - 8, y0 + 4, 1, 1);
  }
  if (active && (extra.night || 0) > 0.25) { // luminária acesa: brilho quente na mesa
    ctx.fillStyle = '#c9a24a'; ctx.fillRect(x0 + w - 14, y0 + 1, 2, 6); ctx.fillRect(x0 + w - 16, y0, 5, 2);
    ctx.fillStyle = `rgba(255,214,130,${0.20 * extra.night})`; ctx.fillRect(x0 + 2, y0 - 6, w, 26);
    ctx.fillStyle = `rgba(255,214,130,${0.14 * extra.night})`; ctx.fillRect(x0 + 8, y0 - 10, w - 12, 34);
  }
}

export function drawChair(ctx, dx, dy) {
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

export function drawRoom(ctx, room) {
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
