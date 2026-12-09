// ui.js — UI compartilhada da página (uso real e demo):
// tocar no boneco (o que ele faz agora), placar do dia, aviso de aprovação,
// dia/noite e editor de visual por agente. Zero dependências.
// Fachada: a UI vive nos módulos em docs/ui/ (format, sheets, appearance,
// scoreboard, history, looks, alerts, share); aqui ficam só a montagem,
// o popover do agente, o modo TV, o modo econômico e o dia/noite.
import { TILE, COLS, ROWS, SCALE, agentPositions, setLooks, LOOK_OPTIONS, WORKING_STATES, drawOffice } from './office.js?v=14';
import { STATUS_PT, fmtDur, esc } from './ui/format.js?v=14';
import { createShell } from './ui/sheets.js?v=14';
import { createAppearance } from './ui/appearance.js?v=14';
import { createScoreboard } from './ui/scoreboard.js?v=14';
import { createHistory } from './ui/history.js?v=14';
import { createLooks } from './ui/looks.js?v=14';
import { createAlerts } from './ui/alerts.js?v=14';
import { createShare } from './ui/share.js?v=14';
import { createLaunch } from './ui/launch.js?v=14';

export function initOfficeUI(opts) {
  const { canvas, getState, editActive } = opts;
  const now = opts.now || (() => performance.now());
  const dayPhaseBase = opts.dayPhaseBase || (() => 0.4);

  // ---- visual personalizado (por agente, salvo no aparelho) ---------------
  let looks = {};
  try { looks = JSON.parse(localStorage.getItem('po_looks') || '{}'); } catch {}
  setLooks(looks);
  function saveLooks() {
    setLooks(looks);
    try { localStorage.setItem('po_looks', JSON.stringify(looks)); } catch {}
  }

  function agentById(id) { return (getState().agents || []).find(a => a.id === id); }

  // ---- botões no topo -------------------------------------------------------
  const shell = createShell();
  const scoreBtn = shell.mkBtn('🏆', 'estatísticas do dia: trabalho, diversão e tarefas por agente');
  const histBtn = shell.mkBtn('📅', 'histórico: o que rolou nos dias anteriores');
  const bellBtn = shell.mkBtn('🔕', 'avisos no celular: aprovação, tarefa pronta, erro e agente travado');
  const saverBtn = shell.mkBtn('🔋', 'modo econômico: gasta menos bateria (animação mais lenta)');
  const soundBtn = shell.mkBtn('🔇', 'sons do escritório: teclado, sinuca e sininho de tarefa pronta');
  const dayBtn = shell.mkBtn('🌓', 'dia/noite: toque pra alternar automático/dia/noite');
  const weatherBtn = shell.mkBtn('🌦️', 'clima na janela: nublado, chuva, neve ou tempestade');
  const themeBtn = shell.mkBtn('🎀', 'tema sazonal do escritório');
  const presetBtn = shell.mkBtn('🏢', 'estilo do escritório');
  const petBtn = shell.mkBtn('🐾', 'pet do escritório');
  const zoomBtn = opts.zoomCycle ? shell.mkBtn('🔍', 'zoom do escritório: cabe na tela, tela cheia ou bem perto') : null;
  const shareBtn = shell.mkBtn('📤', 'compartilhar: imagem, vídeo e galeria de escritórios');
  const tvBtn = shell.mkBtn('📺', 'modo TV: tela cheia só com o escritório');
  const launchBtn = shell.mkBtn('➕', 'novo agente: lança uma sessão de IA numa pasta');

  // Contexto compartilhado com os módulos de UI.
  const ctx = {
    canvas, getState, now, opts, shell,
    agentPositions, WORKING_STATES, drawOffice, TILE, COLS, ROWS, SCALE, LOOK_OPTIONS,
    themeBtn, presetBtn, petBtn, weatherBtn, zoomBtn, scoreBtn, histBtn, bellBtn, saverBtn, soundBtn, dayBtn, shareBtn, tvBtn, launchBtn,
    looks, saveLooks, agentById,
  };

  // zoom do escritório (palco rolável, ver zoom.js)
  if (zoomBtn) {
    zoomBtn.onclick = () => {
      const m = opts.zoomCycle();
      zoomBtn.classList.toggle('on', m !== 'fit');
      shell.showToast(m === 'big'
        ? 'Zoom: tela cheia. Arraste o escritório pros lados.'
        : m === 'max'
          ? 'Zoom: bem perto. Arraste pra passear pelo escritório.'
          : 'Zoom: escritório inteiro na tela.', 2400);
    };
  }

  // ---- tema / preset / pet ----------------------------------------------------
  const appearance = createAppearance(ctx);
  ctx.getTheme = appearance.getTheme;
  ctx.getPreset = appearance.getPreset;
  ctx.getPet = appearance.getPet;
  ctx.getWeather = appearance.getWeather;
  ctx.appearance = appearance;

  // ---- dia/noite ---------------------------------------------------------------
  const DAY_MODES = ['auto', 'dia', 'noite'];
  const DAY_ICONS = { auto: '🌓', dia: '☀️', noite: '🌙' };
  let dayMode = localStorage.getItem('po_daynight') || 'auto';
  if (!DAY_MODES.includes(dayMode)) dayMode = 'auto';
  function renderDayBtn() { dayBtn.textContent = DAY_ICONS[dayMode]; dayBtn.classList.toggle('on', dayMode !== 'auto'); }
  dayBtn.onclick = () => {
    dayMode = DAY_MODES[(DAY_MODES.indexOf(dayMode) + 1) % DAY_MODES.length];
    try { localStorage.setItem('po_daynight', dayMode); } catch {}
    renderDayBtn();
    shell.showToast(dayMode === 'auto' ? 'Dia/noite seguindo o relógio.' : dayMode === 'dia' ? 'Sempre dia (prévia).' : 'Sempre noite (prévia).', 1800);
  };
  renderDayBtn();
  function getDayPhase() {
    if (dayMode === 'dia') return 0.4;
    if (dayMode === 'noite') return 0.95;
    return dayPhaseBase();
  }
  ctx.getDayPhase = getDayPhase;

  // ---- placar, histórico, visual, avisos e compartilhar -----------------------
  const scoreboard = createScoreboard(ctx);
  const history = createHistory(ctx);
  const looksModule = createLooks(ctx);
  ctx.openLook = looksModule.open;
  const alerts = createAlerts(ctx);
  const share = createShare(ctx);
  const launch = createLaunch(ctx);

  // ---- modo TV (tela cheia só com o escritório) -----------------------------
  const tvExit = document.createElement('button');
  tvExit.id = 'po-tv-exit';
  tvExit.type = 'button';
  tvExit.textContent = '✕ sair da TV';
  document.body.appendChild(tvExit);
  let tvOn = false;
  function setTv(on) {
    tvOn = on;
    document.body.classList.toggle('po-tv', on);
    tvBtn.classList.toggle('on', on);
    if (on && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {}); // iPhone: sem fullscreen real, o CSS já basta
    } else if (!on && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    if (opts.refit) opts.refit();
  }
  tvBtn.onclick = () => setTv(!tvOn);
  tvExit.onclick = () => setTv(false);
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && tvOn) setTv(false);
  });

  // ---- popover do agente ------------------------------------------------------
  const card = shell.mkSheet('po-card');
  let cardAgentId = null;

  function renderCard() {
    const a = cardAgentId && agentById(cardAgentId);
    if (!a) { card.classList.remove('open'); cardAgentId = null; return; }
    let elapsed = '';
    if (a.statusSince) {
      const base = a.statusSince > 1e12 ? Date.now() : now();
      elapsed = fmtDur(base - a.statusSince);
    }
    const rows = [
      `<div class="po-row">🤖 <b>${esc(a.label || a.id)}</b> <span style="color:#888">(${'', esc(a.provider || '?')})</span></div>`,
      `<div class="po-row">agora: <b>${esc(STATUS_PT[a.status] || a.status)}</b>${elapsed ? ` há ${elapsed}` : ''}</div>`,
    ];
    if (a.tool) rows.push(`<div class="po-row">ferramenta: <b>${esc(a.tool)}</b></div>`);
    if (a.file) rows.push(`<div class="po-row">arquivo: <b>${esc(a.file)}</b></div>`);
    card.innerHTML = `<h2>o que está fazendo <button class="po-x" type="button">✕</button></h2>` + rows.join('') +
      `<div class="po-actions"><button type="button" class="po-act" data-act="look">🎨 visual</button>` +
      `<button type="button" class="po-act secondary" data-act="close">fechar</button></div>`;
    card.querySelector('.po-x').onclick = () => { card.classList.remove('open'); cardAgentId = null; };
    card.querySelector('[data-act=close]').onclick = () => { card.classList.remove('open'); cardAgentId = null; };
    card.querySelector('[data-act=look]').onclick = () => ctx.openLook(cardAgentId);
  }


  canvas.addEventListener('pointerdown', (e) => {
    if (editActive && editActive()) return;
    const rect = canvas.getBoundingClientRect();
    const ux = (e.clientX - rect.left) / rect.width * (COLS * TILE);
    const uy = (e.clientY - rect.top) / rect.height * (ROWS * TILE);
    const pos = agentPositions(getState(), now());
    for (const [id, P] of [...pos.entries()].reverse()) {
      if (ux >= P.x - 4 && ux <= P.x + 28 && uy >= P.y - 6 && uy <= P.y + 30) {
        cardAgentId = id;
        shell.closeSheets(card);
        renderCard();
        card.classList.add('open');
        return;
      }
    }
    card.classList.remove('open'); cardAgentId = null;
  });


  // ---- modo econômico (bateria) -----------------------------------------------
  let saverOn = localStorage.getItem('po_saver') === '1';
  function renderSaver() {
    saverBtn.classList.toggle('on', saverOn);
    saverBtn.textContent = saverOn ? '🍃' : '🔋';
  }
  saverBtn.onclick = () => {
    saverOn = !saverOn;
    try { localStorage.setItem('po_saver', saverOn ? '1' : '0'); } catch {}
    renderSaver();
    shell.showToast(saverOn ? 'Modo econômico ligado: animação a ~12fps pra gastar menos bateria.' : 'Modo econômico desligado: animação fluida.', 2400);
  };
  renderSaver();

  // ---- relógio de 1s -------------------------------------------------------------
  setInterval(() => {
    scoreboard.tick();
    alerts.tick();
    if (card.classList.contains('open')) renderCard();
    if (scoreboard.isOpen()) scoreboard.render();
  }, 1000);

  return {
    getDayPhase,
    getTheme: appearance.getTheme,
    getPreset: appearance.getPreset,
    getPet: appearance.getPet,
    getWeather: appearance.getWeather,
    getSaver: () => saverOn,
    openCard: (id) => { cardAgentId = id; shell.closeSheets(card); renderCard(); card.classList.add('open'); },
    open_score: () => scoreboard.open(),
    open_hist: () => history.open(),
    open_bell: () => alerts.open(),
  };
}
