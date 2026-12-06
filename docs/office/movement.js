// movement.js — rotas de caminhada, lazer (sala de jogos) e balões de fala.
// O estado do lazer (leisure) vive aqui e é compartilhado com office.js.

import { TILE, COLS, deskPos, funSpots, layoutRooms } from './constants.js';
import { hash, rrect } from './utils.js';

// ---- walking router: paths go through door gaps and the bottom floor strip ---
const STRIP_Y = 12.3 * TILE; // topo do sprite: pés rentes à borda inferior
function laneX(room) { return (room.x + room.w / 2) * TILE; } // alinhado com as portas
function slotAt(laidOut, x, y) {
  return laidOut.find(r => x >= r.x * TILE && x < (r.x + r.w) * TILE && y >= r.y * TILE && y < (r.y + r.h) * TILE) || null;
}
export function routePath(laidOut, from, to, roomB) {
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
export const IDLE_DELAY_MS = 5000;   // how long idle before heading to the games room
export const WALK_MS = 900;
export const WALK_SPEED = 0.11;      // px/ms (~110 px/s): passo de gente, não disparada
export const WALK_STRIDE = 13;       // px por meio-passo: cadência das pernas e do balanço
// suaviza o progresso da caminhada: acelera no começo e desacelera no fim
function easeWalk(p) { return p * p * (3 - 2 * p); }
const CORNER_MS = 240;        // pausa pra olhar pro lado antes de virar o corredor
export const SIT_MS = 300;           // animação de sentar na cadeira
export const STAND_MS = 300;         // animação de levantar da cadeira
export const GREET_MS = 1500;        // conversinha quando dois bonecos se cruzam
// cada boneco tem seu ritmo e tamanho de passo (derivados do id, estáveis)
export function agentPace(id) { return 0.85 + (hash('pace' + id) % 40) / 100; }
export function agentStride(id) { return WALK_STRIDE * (0.9 + (hash('stride' + id) % 25) / 100); }

// Linha do tempo da caminhada: trechos andados (com aceleração suave em cada um)
// intercalados com pausas nas esquinas, quando o boneco olha pro lado antes de virar.
export function buildTimeline(path, speed) {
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
export function timelineAt(tl, te) {
  const segs = tl.segs;
  if (!segs.length) return null;
  let s = segs[segs.length - 1];
  for (const g of segs) { if (te < g.t1) { s = g; break; } }
  if (s.pause) return { x: s.ax, y: s.ay, look: s.look, dist: s.d0 };
  const p = Math.min(1, Math.max(0, (te - s.t0) / (s.t1 - s.t0)));
  const e = easeWalk(p);
  return { x: s.ax + (s.bx - s.ax) * e, y: s.ay + (s.by - s.ay) * e, look: 0, dist: s.d0 + e * s.len };
}
export const leisure = new Map();    // id -> {pos:{x,y}, target:{x,y,mode,activity}, since, idleSince, phase}

function deskSeat(laidOut, a) {
  const d = deskPos(laidOut, a);
  return { x: d.x * TILE + 8 - 12, y: d.y * TILE + 14, mode: 'seat', desk: d };
}

export function computeLeisure(a, laidOut, t, idleDelay, snap = false, party = null) {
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

export function drawSayBubble(ctx, cx, topY, text) {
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

export function agentBubble(a, t) {
  return a.say && (a.sayUntil == null || t < a.sayUntil) ? a.say : null;
}

// ---- pizza: a mesinha e os lugares dela vivem aqui porque é o
// computeLeisure que manda os bonecos de bobeira pra comer. ----------
export const PIZZA_SPOT = { x: 11 * TILE, y: 12.2 * TILE }; // mesinha no corredor de baixo
export function pizzaSlots() {
  const { x, y } = PIZZA_SPOT;
  return [
    { x: x - 26, y: y - 2 }, { x: x + 52, y: y - 2 }, { x: x - 14, y: y + 3 },
    { x: x + 40, y: y + 3 }, { x: x - 38, y: y + 1 }, { x: x + 64, y: y + 1 },
  ];
}
