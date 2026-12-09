import { TILE, COLS, ROWS, SCALE, DEFAULT_ROOMS, OBJECT_CATALOG, drawOffice } from './office.js?v=12';
import { initOfficeUI } from './ui.js?v=12';

const canvas = document.getElementById('office');
const ctx = canvas.getContext('2d');
canvas.width = COLS * TILE * SCALE;
canvas.height = ROWS * TILE * SCALE;
ctx.imageSmoothingEnabled = false;

// tamanho visível calculado em JS (robusto no Safari do iPhone); no modo TV ocupa a tela toda
function fit() {
  const tv = document.body.classList.contains('po-tv');
  const header = document.querySelector('header');
  const hint = document.getElementById('hint');
  const chrome = tv ? 0 : (header ? header.offsetHeight : 0) + (hint ? hint.offsetHeight : 0) + 8;
  const vv = window.visualViewport;
  const availW = Math.min(vv ? vv.width : window.innerWidth, tv ? Infinity : 1152);
  const availH = Math.max(140, (vv ? vv.height : window.innerHeight) - chrome);
  const ratio = canvas.width / canvas.height;
  let w = availW, h = w / ratio;
  if (h > availH) { h = availH; w = h * ratio; }
  canvas.style.width = Math.round(w) + 'px';
  canvas.style.height = Math.round(h) + 'px';
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', fit);
if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);

// PWA (avisos de aprovação no celular)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Auth: o token só aparece na URL no primeiro acesso. Ele é trocado por um
// cookie de sessão HttpOnly (POST /api/session) e some da URL, pra não ficar
// no histórico do navegador. Depois disso o navegador se autentica pelo
// cookie (7 dias). Compatibilidade: instalações antigas guardavam o token no
// localStorage — ele é usado uma vez pra criar a sessão e depois apagado.
const urlToken = new URLSearchParams(location.search).get('token') || '';
const legacyToken = localStorage.getItem('po_token') || '';
let authed = localStorage.getItem('po_session') === '1';
const exchangeToken = urlToken || legacyToken;
if (exchangeToken) {
  try {
    const r = await fetch('/api/session', { method: 'POST', headers: { Authorization: `Bearer ${exchangeToken}` } });
    if (r.ok) { authed = true; localStorage.setItem('po_session', '1'); }
  } catch {}
  localStorage.removeItem('po_token');
  if (urlToken) history.replaceState(null, '', location.pathname + location.hash);
}
// token só vai pra URL quando ainda não há sessão (ex.: troca falhou)
const token = authed ? '' : exchangeToken;

let state = { agents: [], rooms: null };
const walkStart = new Map();

function setState(d) {
  const now = performance.now();
  const list = d.agents || [];
  for (const a of list) {
    if (a.status === 'walk' && !walkStart.has(a.id)) walkStart.set(a.id, now);
    a.walkStart = walkStart.get(a.id);
    if (a.sayTtl != null) { a.sayUntil = now + a.sayTtl; delete a.sayTtl; }
  }
  for (const id of [...walkStart.keys()]) if (!list.find(a => a.id === id)) walkStart.delete(id);
  state = { agents: list, rooms: d.rooms || null, objects: d.objects || [] };
  document.getElementById('count').textContent = list.length;
}

if (authed || token) {
  const es = new EventSource(token ? `/api/stream?token=${encodeURIComponent(token)}` : '/api/stream');
  es.onmessage = (m) => { const d = JSON.parse(m.data); if (d.type === 'state') setState(d); };
  es.onerror = () => { document.getElementById('hint').textContent = 'conexão perdida, tentando de novo...'; };
} else {
  document.getElementById('hint').textContent = 'Abra com ?token=... (o servidor imprime a URL ao iniciar). Depois do primeiro acesso, o navegador fica logado por 7 dias.';
}

// ---- layout edit mode --------------------------------------------------------
const catalog = document.getElementById('catalog');
const catalogItems = document.getElementById('catalog-items');
let editMode = false;
let placingType = null;
let selectedId = null;
let dragObj = null;
let saveTimer = null;

const canvasEl = document.getElementById('office');

function tileFromEvent(e) {
  const rect = canvasEl.getBoundingClientRect();
  return {
    x: Math.floor((e.clientX - rect.left) / rect.width * COLS),
    y: Math.floor((e.clientY - rect.top) / rect.height * ROWS),
  };
}

function objAt(tx, ty) {
  // topmost object whose footprint contains the tile
  for (let i = state.objects.length - 1; i >= 0; i--) {
    const o = state.objects[i];
    const def = OBJECT_CATALOG[o.type];
    if (def && tx >= o.x && tx < o.x + def.w && ty >= o.y && ty < o.y + def.h) return o;
  }
  return null;
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await fetch(`/api/layout?token=${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ objects: state.objects }),
      });
    } catch {}
  }, 300);
}

function renderCatalog() {
  catalogItems.innerHTML = '';
  for (const [type, def] of Object.entries(OBJECT_CATALOG)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = def.name;
    b.className = placingType === type ? 'selected' : '';
    b.onclick = () => { placingType = placingType === type ? null : type; selectedId = null; renderCatalog(); };
    catalogItems.append(b);
  }
  document.getElementById('del-obj').disabled = !selectedId;
}

document.getElementById('edit-btn').onclick = () => {
  editMode = true; placingType = null; selectedId = null;
  renderCatalog();
  catalog.classList.add('open');
  panel.classList.remove('open');
};
document.getElementById('done-edit').onclick = () => {
  editMode = false; placingType = null; selectedId = null; dragObj = null;
  catalog.classList.remove('open');
};
document.getElementById('del-obj').onclick = () => {
  if (!selectedId) return;
  state.objects = state.objects.filter(o => o.id !== selectedId);
  selectedId = null;
  renderCatalog();
  scheduleSave();
};

canvasEl.addEventListener('pointerdown', (e) => {
  if (!editMode) return;
  const { x, y } = tileFromEvent(e);
  if (placingType) {
    const def = OBJECT_CATALOG[placingType];
    const nx = Math.max(0, Math.min(COLS - def.w, x));
    const ny = Math.max(2, Math.min(ROWS - def.h, y));
    const o = { id: `o${Date.now()}`, type: placingType, x: nx, y: ny };
    state.objects.push(o);
    selectedId = o.id;
    renderCatalog();
    scheduleSave();
    return;
  }
  const hit = objAt(x, y);
  selectedId = hit ? hit.id : null;
  dragObj = hit || null;
  renderCatalog();
});
canvasEl.addEventListener('pointermove', (e) => {
  if (!editMode || !dragObj) return;
  const { x, y } = tileFromEvent(e);
  const def = OBJECT_CATALOG[dragObj.type];
  dragObj.x = Math.max(0, Math.min(COLS - def.w, x));
  dragObj.y = Math.max(2, Math.min(ROWS - def.h, y));
});
canvasEl.addEventListener('pointerup', () => {
  if (dragObj) { dragObj = null; scheduleSave(); }
});

// ---- room editor -----------------------------------------------------------
const panel = document.getElementById('panel');
const roomList = document.getElementById('room-list');
let draft = null; // rooms being edited

function currentRooms() { return state.rooms && state.rooms.length ? state.rooms : DEFAULT_ROOMS; }

function renderEditor() {
  roomList.innerHTML = '';
  draft.forEach((r, i) => {
    const row = document.createElement('div');
    row.className = 'room-row';
    const color = document.createElement('input');
    color.type = 'color'; color.value = r.color;
    color.oninput = () => { r.color = color.value; };
    const name = document.createElement('input');
    name.type = 'text'; name.value = r.name; name.maxLength = 24; name.placeholder = 'nome da sala';
    name.oninput = () => { r.name = name.value; };
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'del'; del.textContent = '✕';
    del.disabled = draft.length <= 1;
    del.onclick = () => { draft.splice(i, 1); renderEditor(); };
    row.append(color, name, del);
    roomList.append(row);
  });
  document.getElementById('add-room').disabled = draft.length >= 4;
}

document.getElementById('rooms-btn').onclick = () => {
  draft = currentRooms().map(r => ({ ...r }));
  renderEditor();
  document.getElementById('save-msg').textContent = '';
  panel.classList.add('open');
};
document.getElementById('close-panel').onclick = () => panel.classList.remove('open');
document.getElementById('add-room').onclick = () => {
  if (draft.length >= 4) return;
  draft.push({ id: `sala${draft.length + 1}`, name: `Sala ${draft.length + 1}`, color: '#5a6b8a' });
  renderEditor();
};
document.getElementById('save-rooms').onclick = async () => {
  const msg = document.getElementById('save-msg');
  try {
    const res = await fetch(`/api/rooms?token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ rooms: draft }),
    });
    if (!res.ok) throw new Error(await res.text());
    msg.textContent = 'salvo!';
    setTimeout(() => panel.classList.remove('open'), 500);
  } catch (e) { msg.textContent = 'erro ao salvar: ' + e.message; }
};

function drawEditOverlay() {
  if (!editMode) return;
  ctx.strokeStyle = 'rgba(255,255,255,.12)';  // grid
  for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x * TILE, 2 * TILE); ctx.lineTo(x * TILE, ROWS * TILE); ctx.stroke(); }
  for (let y = 2; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * TILE); ctx.lineTo(COLS * TILE, y * TILE); ctx.stroke(); }
  if (selectedId) {
    const o = state.objects.find(o => o.id === selectedId);
    if (o) {
      const def = OBJECT_CATALOG[o.type];
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2;
      ctx.strokeRect(o.x * TILE - 1, o.y * TILE - 1, def.w * TILE + 2, def.h * TILE + 2);
      ctx.lineWidth = 1;
    }
  }
}

const ui = initOfficeUI({
  canvas,
  getState: () => state,
  now: () => performance.now(),
  editActive: () => editMode,
  dayPhaseBase: () => { const d = new Date(); return (d.getHours() * 60 + d.getMinutes()) / 1440; },
  refit: fit,
  applyLayout: async ({ rooms, objects }) => { // import da galeria/arquivo
    if (!authed && !token) return 'pra aplicar um escritório aqui precisa do token na URL';
    if (rooms) {
      const r = await fetch(`/api/rooms?token=${encodeURIComponent(token)}`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rooms }),
      });
      if (!r.ok) return 'erro ao salvar salas: ' + (await r.text());
    }
    if (objects) {
      const r = await fetch(`/api/layout?token=${encodeURIComponent(token)}`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ objects }),
      });
      if (!r.ok) return 'erro ao salvar objetos: ' + (await r.text());
    }
    return null;
  },
});
window.__po = { ui, state: () => state }; // gancho de teste/depuração
// TESTE: #sheet=score|hist|bell abre a folha correspondente
const wantSheet = new URLSearchParams(location.hash.slice(1)).get('sheet');
if (wantSheet && ui['open_' + wantSheet]) { try { ui['open_' + wantSheet](); } catch (e) {} }
fit();

// modo econômico: ~12fps (bateria); aba escondida não desenha nada
let lastDraw = 0;
function loop(t) {
  requestAnimationFrame(loop);
  if (document.hidden) return;
  if (ui.getSaver() && t - lastDraw < 83) return;
  lastDraw = t;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  state.dayPhase = ui.getDayPhase();
  state.theme = ui.getTheme();
  state.preset = ui.getPreset();
  state.pet = ui.getPet();
  drawOffice(ctx, state, t);
  drawEditOverlay();
}
requestAnimationFrame(loop);
