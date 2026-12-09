// Teste de fumaça da UI dividida (docs/ui/*): sobe o initOfficeUI num DOM
// mínimo, clica em todos os botões do topo, abre placar/histórico/avisos e
// simula o toque no boneco. Não é teste de navegador: só garante que a
// divisão em módulos não quebrou a fiação (imports, ctx, sheets, getters).
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./query-loader.mjs', import.meta.url);

const { makeCtx } = await import('./canvas-stub.js');
const { agentPositions, COLS, TILE, ROWS } = await import('../docs/office.js');
const { DEMO_STATE } = await import('./demo-agents.js');

// ---- DOM mínimo ---------------------------------------------------------------
function makeClassList() {
  const s = new Set();
  return {
    add: (...c) => c.forEach(x => s.add(x)),
    remove: (...c) => c.forEach(x => s.delete(x)),
    toggle: (c, force) => {
      const on = force !== undefined ? force : !s.has(c);
      if (on) s.add(c); else s.delete(c);
      return on;
    },
    contains: (c) => s.has(c),
  };
}
const createdEls = [];
function fakeEl(tag = 'div') {
  const el = {
    tagName: (tag || 'div').toUpperCase(),
    id: '', className: '',
    classList: makeClassList(),
    style: {}, dataset: {}, children: [],
    textContent: '', innerHTML: '', title: '', type: '', disabled: false,
    appendChild(child) { this.children.push(child); return child; },
    addEventListener() {},
    querySelector() { return fakeEl(); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1152, height: 672 }; },
    getContext() { const c = makeCtx(); c.scale = () => {}; c.setTransform = () => {}; return c; },
    toBlob(cb) { cb(null); },
    click() { if (typeof this.onclick === 'function') this.onclick(); },
  };
  createdEls.push(el);
  return el;
}
const body = fakeEl('body');
globalThis.document = {
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: (tag) => fakeEl(tag),
  body,
  title: 'pixel office',
  addEventListener: () => {},
  documentElement: {},
  fullscreenElement: null,
};
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.location = { search: '', pathname: '/index.html' };
Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
globalThis.fetch = async () => ({ ok: true, json: async () => ({ days: [], layouts: [] }) });
const intervals = [];
globalThis.setInterval = (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; };
const realSetTimeout = setTimeout;
globalThis.setTimeout = (fn, ms, ...a) => {
  const t = realSetTimeout(fn, ms, ...a);
  if (t.unref) t.unref();
  return t;
};

const { initOfficeUI } = await import('../docs/ui.js');

const canvas = fakeEl('canvas');
const handlers = {};
canvas.addEventListener = (type, fn) => { handlers[type] = fn; };

const ui = initOfficeUI({
  canvas,
  getState: () => DEMO_STATE(0),
  now: () => 0,
  dayPhaseBase: () => 0.4,
  zoomCycle: () => 'big',
});
const sleep = (ms) => new Promise(r => realSetTimeout(r, ms));
const sheetById = (id) => createdEls.find(e => e.id === id);
const buttonByTitle = (frag) => createdEls.find(e => e.tagName === 'BUTTON' && (e.title || '').includes(frag));

test('init devolve a API pública e os getters padrão', () => {
  for (const k of ['getDayPhase', 'getTheme', 'getPreset', 'getPet', 'getSaver', 'openCard', 'open_score', 'open_hist', 'open_bell']) {
    assert.equal(typeof ui[k], 'function', k);
  }
  assert.equal(ui.getDayPhase(), 0.4);
  assert.equal(ui.getTheme(), undefined); // auto
  assert.equal(ui.getPreset(), undefined); // padrão
  assert.equal(ui.getPet(), null); // sem pet
  assert.equal(ui.getSaver(), false);
  // 14 botões do topo (zoom e clima inclusos) + botão de sair da TV
  assert.equal(createdEls.filter(e => e.tagName === 'BUTTON').length, 15);
  // folhas registradas
  for (const id of ['po-theme', 'po-preset', 'po-pet', 'po-weather', 'po-share', 'po-card', 'po-score', 'po-hist', 'po-look', 'po-bell']) {
    assert.ok(sheetById(id), id);
  }
  // relógio de 1s + som de 260ms registrados
  assert.ok(intervals.some(i => i.ms === 1000), 'clock 1s');
  assert.ok(intervals.some(i => i.ms === 260), 'tickSound 260ms');
});

test('abrir placar, histórico e avisos não quebra (e fechar abre um só)', async () => {
  ui.openCard('claude:a1b2c3');
  assert.ok(sheetById('po-card').classList.contains('open'), 'card abre');
  ui.open_score();
  assert.ok(sheetById('po-score').classList.contains('open'), 'placar abre');
  assert.ok(!sheetById('po-card').classList.contains('open'), 'placar fecha o card');
  ui.open_hist();
  await sleep(30); // renderHist é async (fetch stub)
  assert.ok(sheetById('po-hist').classList.contains('open'), 'histórico abre');
  ui.open_bell();
  assert.ok(sheetById('po-bell').classList.contains('open'), 'avisos abrem');
});

test('toque no boneco abre o popover do agente', () => {
  const pos = agentPositions(DEMO_STATE(0), 0);
  const [id, P] = [...pos.entries()][0];
  handlers.pointerdown({
    clientX: (P.x + 10) / (COLS * TILE) * 1152,
    clientY: (P.y + 10) / (ROWS * TILE) * 672,
  });
  assert.ok(sheetById('po-card').classList.contains('open'), 'popover abre no toque');
  ui.openCard(id); // caminho direto também funciona
  assert.ok(sheetById('po-card').classList.contains('open'), 'openCard abre');
});

test('todos os botões do topo respondem sem erro', async () => {
  for (const frag of ['estatísticas do dia', 'histórico', 'avisos no celular', 'modo econômico',
    'sons do escritório', 'dia/noite', 'tema sazonal', 'estilo do escritório',
    'pet do escritório', 'clima na janela', 'zoom do escritório', 'compartilhar', 'modo TV']) {
    const b = buttonByTitle(frag);
    assert.ok(b, frag);
    await b.onclick(); // alguns handlers são async
    await sleep(10);
  }
});

test('relógio de 1s conta o placar e salva no aparelho', () => {
  const clock = intervals.find(i => i.ms === 1000);
  clock.fn();
  assert.ok([...store.keys()].some(k => k.startsWith('po_score_')), 'placar salvo');
  const tickSound = intervals.find(i => i.ms === 260);
  tickSound.fn(); // sons desligados: não faz nada, mas não quebra
});
