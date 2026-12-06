// office.js — fachada: orquestra os módulos em docs/office/ e reexporta a
// API pública (mesmos nomes de antes, pra app.js, ui.js, demo e testes
// continuarem importando daqui sem mudar nada).
// Desenho puro: funciona num CanvasRenderingContext2D do navegador ou no
// stub de gravação de test/render.js. Usa só fillRect/strokeRect/fillText.

import { TILE, COLS, ROWS, DOOR, layoutRooms, deskPos } from './office/constants.js';
import { characterPalette, drawSeated, drawStanding } from './office/characters.js';
import { drawFloor, drawWall, drawRoom, drawObject, drawDesk, drawChair, drawBubble } from './office/environment.js';
import { WORKING_STATES, computeLeisure, routePath, buildTimeline, timelineAt, agentPace, agentStride, WALK_SPEED, WALK_MS, WALK_STRIDE, GREET_MS, SIT_MS, STAND_MS, leisure, drawSayBubble, agentBubble, PIZZA_SPOT } from './office/movement.js';
import { autoTheme, drawTheme } from './office/themes.js';
import { hash, shade, mixHex, smooth, rrect } from './office/utils.js';

export { TILE, COLS, ROWS, SCALE, DOOR, DEFAULT_ROOMS, layoutRooms, deskPos } from './office/constants.js';
export { setLooks, LOOK_OPTIONS, characterPalette } from './office/characters.js';
export { PRESETS, OBJECT_CATALOG, drawObject, drawBubble } from './office/environment.js';
export { WORKING_STATES, seedLeisure } from './office/movement.js';
export { THEMES, autoTheme } from './office/themes.js';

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

// state.dayPhase: 0..1 (0 = midnight, 0.5 = noon). undefined -> always day.
export function nightFactor(dayPhase) {
  if (dayPhase == null) return 0;
  const h = (((dayPhase % 1) + 1) % 1) * 24;
  return Math.min(1, smooth(17, 20, h) + (h < 7 ? 1 - smooth(5, 7, h) : 0));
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
