// themes.js — temas sazonais (Natal, Ano Novo, Carnaval, Páscoa, Junina,
// Halloween) e a escolha automática pela data.

import { TILE, COLS } from './constants.js';
import { hash, shade } from './utils.js';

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

export function drawTheme(ctx, theme, t, night) {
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
