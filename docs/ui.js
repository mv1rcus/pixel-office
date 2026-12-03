// ui.js — UI compartilhada da página (uso real e demo):
// tocar no boneco (o que ele faz agora), placar do dia, aviso de aprovação,
// dia/noite e editor de visual por agente. Zero dependências.
import { TILE, COLS, ROWS, SCALE, agentPositions, setLooks, LOOK_OPTIONS, WORKING_STATES, drawOffice } from './office.js?v=10';

const STATUS_PT = {
  typing: 'escrevendo código', working: 'trabalhando', running: 'rodando comando',
  reading: 'lendo / pesquisando', waiting: 'esperando sua aprovação',
  done: 'terminou agora', idle: 'descansando', walk: 'chegando',
  error: 'deu erro', gone: 'fora do escritório',
};
const STYLE_PT = { short: 'curto', long: 'longo', bun: 'coque', curly: 'cacheado', spiky: 'espetado' };
const ACC_PT = { none: 'nenhum', cap: 'boné', headphones: 'fone', glasses: 'óculos' };

function fmtDur(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}min`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min`;
}
function fmtTotal(sec) {
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}min`;
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
}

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

  // ---- botões no topo -------------------------------------------------------
  let bar = document.getElementById('ui-actions');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'ui-actions';
    (document.querySelector('header') || document.body).appendChild(bar);
  }
  const mkBtn = (label, title) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.title = title;
    bar.appendChild(b);
    return b;
  };
  const scoreBtn = mkBtn('🏆', 'estatísticas do dia: trabalho, diversão e tarefas por agente');
  const histBtn = mkBtn('📅', 'histórico: o que rolou nos dias anteriores');
  const bellBtn = mkBtn('🔕', 'avisos no celular: aprovação, tarefa pronta, erro e agente travado');
  const saverBtn = mkBtn('🔋', 'modo econômico: gasta menos bateria (animação mais lenta)');
  const soundBtn = mkBtn('🔇', 'sons do escritório: teclado, sinuca e sininho de tarefa pronta');
  const dayBtn = mkBtn('🌓', 'dia/noite: toque pra alternar automático/dia/noite');
  const themeBtn = mkBtn('🎀', 'tema sazonal do escritório');
  const presetBtn = mkBtn('🏢', 'estilo do escritório');
  const petBtn = mkBtn('🐾', 'pet do escritório');
  const shareBtn = mkBtn('📤', 'compartilhar: imagem, vídeo e galeria de escritórios');
  const tvBtn = mkBtn('📺', 'modo TV: tela cheia só com o escritório');

  // ---- tema sazonal -----------------------------------------------------------
  const THEME_PT = { natal: '🎄 Natal', anonovo: '🎆 Ano Novo', carnaval: '🎊 Carnaval', pascoa: '🐣 Páscoa', junina: '🔥 Festa Junina', halloween: '🎃 Halloween' };
  const themeSheet = mkSheet('po-theme');
  let themeMode = localStorage.getItem('po_theme') || 'auto';
  function getTheme() {
    if (themeMode === 'auto') return undefined; // office.js decide pela data
    if (themeMode === 'none') return '';
    return themeMode;
  }
  function renderThemeSheet() {
    let html = `<h2>tema do escritório <button class="po-x" type="button">✕</button></h2>`;
    html += `<div class="po-swatches">`;
    const opt = (v, label) => `<button type="button" class="txt ${themeMode === v ? 'sel' : ''}" data-t="${v}">${label}</button>`;
    html += opt('auto', '🗓 automático (pela data)');
    for (const [id, label] of Object.entries(THEME_PT)) html += opt(id, label);
    html += opt('none', '🚫 sem tema');
    html += `</div><div class="po-actions"><button type="button" class="po-act" data-act="done">pronto</button></div>`;
    themeSheet.innerHTML = html;
    themeSheet.querySelector('.po-x').onclick = () => themeSheet.classList.remove('open');
    themeSheet.querySelector('[data-act=done]').onclick = () => themeSheet.classList.remove('open');
    themeSheet.querySelectorAll('[data-t]').forEach(b => {
      b.onclick = () => {
        themeMode = b.dataset.t;
        try { localStorage.setItem('po_theme', themeMode); } catch {}
        renderThemeSheet();
      };
    });
  }
  themeBtn.onclick = () => {
    const open = !themeSheet.classList.contains('open');
    closeSheets(open ? themeSheet : null);
    if (open) { renderThemeSheet(); themeSheet.classList.add('open'); }
  };

  // ---- estilo do escritório (preset) ------------------------------------------
  const PRESET_PT = { padrao: '🏠 padrão', startup: '🚀 startup', hacker: '💚 hacker neon', cafeteria: '☕ cafeteria', espaco: '🪐 espaço' };
  const presetSheet = mkSheet('po-preset');
  let presetMode = localStorage.getItem('po_preset') || 'padrao';
  if (!PRESET_PT[presetMode]) presetMode = 'padrao';
  function getPreset() { return presetMode === 'padrao' ? undefined : presetMode; }
  function renderPresetSheet() {
    let html = `<h2>estilo do escritório <button class="po-x" type="button">✕</button></h2><div class="po-swatches">`;
    for (const [id, label] of Object.entries(PRESET_PT)) {
      html += `<button type="button" class="txt ${presetMode === id ? 'sel' : ''}" data-p="${id}">${label}</button>`;
    }
    html += `</div><div class="po-actions"><button type="button" class="po-act" data-act="done">pronto</button></div>`;
    presetSheet.innerHTML = html;
    presetSheet.querySelector('.po-x').onclick = () => presetSheet.classList.remove('open');
    presetSheet.querySelector('[data-act=done]').onclick = () => presetSheet.classList.remove('open');
    presetSheet.querySelectorAll('[data-p]').forEach(b => {
      b.onclick = () => {
        presetMode = b.dataset.p;
        try { localStorage.setItem('po_preset', presetMode); } catch {}
        renderPresetSheet();
      };
    });
  }
  presetBtn.onclick = () => {
    const open = !presetSheet.classList.contains('open');
    closeSheets(open ? presetSheet : null);
    if (open) { renderPresetSheet(); presetSheet.classList.add('open'); }
  };

  // ---- pet do escritório --------------------------------------------------------
  const PET_PT = { none: '🚫 sem pet', 'cat:laranja': '🐱 gato laranja', 'cat:cinza': '🐱 gato cinza', 'cat:preto': '🐱 gato preto', 'dog:caramelo': '🐶 cachorro caramelo', 'dog:marrom': '🐶 cachorro marrom' };
  const petSheet = mkSheet('po-pet');
  let petMode = localStorage.getItem('po_pet') || 'none';
  if (!PET_PT[petMode]) petMode = 'none';
  function getPet() {
    if (petMode === 'none') return null;
    const [kind, color] = petMode.split(':');
    return { kind, color };
  }
  function renderPetSheet() {
    let html = `<h2>pet do escritório <button class="po-x" type="button">✕</button></h2>` +
      `<div class="po-empty">ele passeia pelo corredor, tira sonecas e dorme de noite.</div><div class="po-swatches">`;
    for (const [id, label] of Object.entries(PET_PT)) {
      html += `<button type="button" class="txt ${petMode === id ? 'sel' : ''}" data-m="${id}">${label}</button>`;
    }
    html += `</div><div class="po-actions"><button type="button" class="po-act" data-act="done">pronto</button></div>`;
    petSheet.innerHTML = html;
    petSheet.querySelector('.po-x').onclick = () => petSheet.classList.remove('open');
    petSheet.querySelector('[data-act=done]').onclick = () => petSheet.classList.remove('open');
    petSheet.querySelectorAll('[data-m]').forEach(b => {
      b.onclick = () => {
        petMode = b.dataset.m;
        try { localStorage.setItem('po_pet', petMode); } catch {}
        renderPetSheet();
      };
    });
  }
  petBtn.onclick = () => {
    const open = !petSheet.classList.contains('open');
    closeSheets(open ? petSheet : null);
    if (open) { renderPetSheet(); petSheet.classList.add('open'); }
  };

  // ---- compartilhar: imagem, vídeo e galeria da comunidade ----------------------
  const shareSheet = mkSheet('po-share');
  function exportCanvas() {
    const off = document.createElement('canvas');
    off.width = COLS * TILE * SCALE; off.height = ROWS * TILE * SCALE;
    const octx = off.getContext('2d');
    octx.imageSmoothingEnabled = false;
    octx.scale(SCALE, SCALE);
    const st = { ...getState(), dayPhase: getDayPhase(), theme: getTheme(), preset: getPreset(), pet: getPet() };
    drawOffice(octx, st, now());
    return off;
  }
  async function shareOrDownload(blob, filename, title) {
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function shareImage() {
    exportCanvas().toBlob(async (blob) => {
      if (blob) await shareOrDownload(blob, 'pixel-office.png', 'meu pixel office');
    }, 'image/png');
  }
  let recording = false;
  async function shareVideo() {
    if (recording) return;
    if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
      showToast('Esse navegador não grava vídeo do escritório — manda a imagem.'); return;
    }
    const mime = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
    if (!mime) { showToast('Esse navegador não grava vídeo do escritório — manda a imagem.'); return; }
    recording = true;
    renderShareSheet();
    const off = exportCanvas();
    const octx = off.getContext('2d');
    const rec = new MediaRecorder(off.captureStream(12), { mimeType: mime, videoBitsPerSecond: 2000000 });
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = async () => {
      recording = false;
      renderShareSheet();
      await shareOrDownload(new Blob(chunks, { type: mime }), 'pixel-office.' + (mime.includes('mp4') ? 'mp4' : 'webm'), 'meu pixel office');
    };
    const t0 = now();
    const timer = setInterval(() => {
      octx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      const st = { ...getState(), dayPhase: getDayPhase(), theme: getTheme(), preset: getPreset(), pet: getPet() };
      drawOffice(octx, st, now());
      if (now() - t0 > 4200) { clearInterval(timer); rec.stop(); }
    }, 83);
    rec.start();
    showToast('Gravando 4 segundos...', 4200);
  }
  function exportLayout() {
    const st = getState();
    const data = { name: 'meu escritorio', rooms: st.rooms, objects: st.objects || [], preset: presetMode, pet: petMode, theme: themeMode };
    shareOrDownload(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'pixel-office-layout.json', 'meu escritório pixel office');
  }
  async function applyLayoutData(d) {
    if (!d || typeof d !== 'object' || (d.rooms != null && !Array.isArray(d.rooms)) || (d.objects != null && !Array.isArray(d.objects))) {
      showToast('Esse arquivo não é um escritório válido.'); return;
    }
    if (d.preset && PRESET_PT[d.preset]) { presetMode = d.preset; try { localStorage.setItem('po_preset', presetMode); } catch {} }
    if (d.pet && PET_PT[d.pet]) { petMode = d.pet; try { localStorage.setItem('po_pet', petMode); } catch {} }
    if (d.theme === 'auto' || d.theme === 'none' || THEME_PT[d.theme]) { themeMode = d.theme; try { localStorage.setItem('po_theme', themeMode); } catch {} }
    if ((d.rooms || d.objects) && opts.applyLayout) {
      try {
        const err = await opts.applyLayout({ rooms: d.rooms, objects: d.objects });
        if (err) { showToast(err); return; }
      } catch (e) { showToast('erro ao aplicar: ' + e.message); return; }
    }
    showToast('Escritório importado!');
    shareSheet.classList.remove('open');
  }
  async function renderShareSheet() {
    let html = `<h2>compartilhar <button class="po-x" type="button">✕</button></h2><div class="po-swatches">`;
    html += `<button type="button" class="txt" data-act="img">📷 imagem (PNG)</button>`;
    html += `<button type="button" class="txt" data-act="vid" ${recording ? 'disabled' : ''}>${recording ? '⏺ gravando...' : '🎬 vídeo de 4s'}</button>`;
    html += `<button type="button" class="txt" data-act="exp">📦 exportar meu escritório (JSON)</button>`;
    html += `</div><div class="po-empty">galeria da comunidade — mande o seu por pull request na pasta <b>gallery/</b> do repo:</div>`;
    html += `<div class="po-swatches" id="po-gallery"><button type="button" class="txt" disabled>carregando…</button></div>`;
    html += `<div class="po-actions"><label class="po-act secondary" for="po-import-file">📂 importar JSON</label>` +
      `<input id="po-import-file" type="file" accept="application/json,.json" style="display:none">` +
      `<button type="button" class="po-act secondary" data-act="close">fechar</button></div>`;
    shareSheet.innerHTML = html;
    shareSheet.querySelector('.po-x').onclick = () => shareSheet.classList.remove('open');
    shareSheet.querySelector('[data-act=close]').onclick = () => shareSheet.classList.remove('open');
    shareSheet.querySelector('[data-act=img]').onclick = shareImage;
    shareSheet.querySelector('[data-act=vid]').onclick = shareVideo;
    shareSheet.querySelector('[data-act=exp]').onclick = exportLayout;
    shareSheet.querySelector('#po-import-file').onchange = async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try { await applyLayoutData(JSON.parse(await f.text())); } catch { showToast('Não deu pra ler esse JSON.'); }
    };
    const galEl = shareSheet.querySelector('#po-gallery');
    try {
      const r = await fetch(new URL('gallery/index.json', import.meta.url), { cache: 'no-store' });
      const gal = r.ok ? ((await r.json()).layouts || []) : [];
      galEl.innerHTML = '';
      if (!gal.length) galEl.innerHTML = `<button type="button" class="txt" disabled>galeria vazia por enquanto</button>`;
      for (const g of gal) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'txt';
        b.textContent = `🏙 ${g.name || g.file}`;
        if (g.desc) b.title = g.desc;
        b.onclick = async () => {
          try {
            const r2 = await fetch(new URL('gallery/' + g.file, import.meta.url), { cache: 'no-store' });
            await applyLayoutData(await r2.json());
          } catch { showToast('Não deu pra carregar esse escritório.'); }
        };
        galEl.appendChild(b);
      }
    } catch { galEl.innerHTML = `<button type="button" class="txt" disabled>galeria indisponível offline</button>`; }
  }
  shareBtn.onclick = () => {
    const open = !shareSheet.classList.contains('open');
    closeSheets(open ? shareSheet : null);
    if (open) { renderShareSheet(); shareSheet.classList.add('open'); }
  };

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

  // ---- folhas (sheets) --------------------------------------------------------
  function mkSheet(id) {
    const el = document.createElement('div');
    el.id = id; el.className = 'po-sheet';
    document.body.appendChild(el);
    return el;
  }
  const card = mkSheet('po-card');
  const score = mkSheet('po-score');
  const lookSheet = mkSheet('po-look');
  const toast = document.createElement('div');
  toast.id = 'po-toast';
  document.body.appendChild(toast);
  let toastTimer = null;
  function showToast(msg, ms = 4200) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
  }
  function closeSheets(except) {
    for (const s of [card, score, histSheet, lookSheet, themeSheet, presetSheet, petSheet, shareSheet, bellSheet]) if (s !== except) s.classList.remove('open');
  }

  // ---- popover do agente ------------------------------------------------------
  let cardAgentId = null;
  function agentById(id) { return (getState().agents || []).find(a => a.id === id); }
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
    card.querySelector('[data-act=look]').onclick = () => openLook(cardAgentId);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  canvas.addEventListener('pointerdown', (e) => {
    if (editActive && editActive()) return;
    const rect = canvas.getBoundingClientRect();
    const ux = (e.clientX - rect.left) / rect.width * (COLS * TILE);
    const uy = (e.clientY - rect.top) / rect.height * (ROWS * TILE);
    const pos = agentPositions(getState(), now());
    for (const [id, P] of [...pos.entries()].reverse()) {
      if (ux >= P.x - 4 && ux <= P.x + 28 && uy >= P.y - 6 && uy <= P.y + 30) {
        cardAgentId = id;
        closeSheets(card);
        renderCard();
        card.classList.add('open');
        return;
      }
    }
    card.classList.remove('open'); cardAgentId = null;
  });

  // ---- placar do dia ----------------------------------------------------------
  const dayKey = `po_score_${new Date().toLocaleDateString('sv')}`;
  let scoreData = {};
  try { scoreData = JSON.parse(localStorage.getItem(dayKey) || '{}'); } catch {}
  const prevTasks = new Map(); // id -> contagem de 'done' já somada (cliente)
  function tickScore() {
    const st = getState();
    const agents = st.agents || [];
    if (!agents.length) return;
    const pos = agentPositions(st, now());
    for (const a of agents) {
      const P = pos.get(a.id);
      const e = scoreData[a.id] || (scoreData[a.id] = { label: a.label || a.id, work: 0, play: 0, idle: 0, tasks: 0 });
      e.label = a.label || a.id;
      if (P && P.activity) e.play++;
      else if (WORKING_STATES.has(a.status)) e.work++;
      else e.idle++;
      // tarefas concluídas: servidor conta (a.stats.tasks); sem servidor, conta transições pra 'done'
      if (a.stats && typeof a.stats.tasks === 'number') e.tasks = a.stats.tasks;
      else {
        const was = prevTasks.get(a.id) || 0;
        if (a.status === 'done' && !was) e.tasks++;
        prevTasks.set(a.id, a.status === 'done' ? 1 : 0);
      }
    }
    try { localStorage.setItem(dayKey, JSON.stringify(scoreData)); } catch {}
  }
  function renderScore() {
    const entries = Object.entries(scoreData).sort((x, y) => (y[1].work + y[1].play) - (x[1].work + x[1].play));
    let html = `<h2>estatísticas do dia <button class="po-x" type="button">✕</button></h2>`;
    if (!entries.length) html += `<div class="po-empty">ainda sem dados hoje — o placar conta sozinho enquanto a página fica aberta.</div>`;
    const max = Math.max(1, ...entries.map(([, e]) => e.work + e.play + (e.idle || 0)));
    for (const [, e] of entries) {
      html += `<div class="po-score-row"><div class="nm"><b>${esc(e.label)}</b></div>` +
        `<div class="po-bar"><span class="w" style="width:${(e.work / max) * 100}%"></span><span class="p" style="width:${(e.play / max) * 100}%"></span><span class="i" style="width:${((e.idle || 0) / max) * 100}%"></span></div>` +
        `<div class="tm"><span>💼 ${fmtTotal(e.work)}</span><span>🎮 ${fmtTotal(e.play)}</span><span>😴 ${fmtTotal(e.idle || 0)}</span><span>✅ ${e.tasks || 0}</span></div></div>`;
    }
    html += `<div class="po-empty">💼 trabalho · 🎮 diversão · 😴 parado · ✅ tarefas concluídas</div>`;
    html += `<div class="po-actions"><button type="button" class="po-act secondary" data-act="close">fechar</button></div>`;
    score.innerHTML = html;
    score.querySelector('.po-x').onclick = () => score.classList.remove('open');
    score.querySelector('[data-act=close]').onclick = () => score.classList.remove('open');
  }

  // ---- histórico de sessões (dias anteriores, salvo no servidor) ---------------
  const histSheet = mkSheet('po-hist');
  async function renderHist() {
    let html = `<h2>histórico <button class="po-x" type="button">✕</button></h2>`;
    const tokenParam = new URLSearchParams(location.search).get('token') || localStorage.getItem('po_token') || '';
    if (!tokenParam) {
      html += `<div class="po-empty">na demo não há servidor: no uso real, cada sessão encerrada vira um registro aqui, dia a dia.</div>`;
    } else {
      html += `<div class="po-empty" id="po-hist-body">carregando…</div>`;
    }
    html += `<div class="po-actions"><button type="button" class="po-act secondary" data-act="close">fechar</button></div>`;
    histSheet.innerHTML = html;
    histSheet.querySelector('.po-x').onclick = () => histSheet.classList.remove('open');
    histSheet.querySelector('[data-act=close]').onclick = () => histSheet.classList.remove('open');
    if (!tokenParam) return;
    const body = histSheet.querySelector('#po-hist-body');
    try {
      const r = await fetch(`/api/history?token=${encodeURIComponent(tokenParam)}`, { cache: 'no-store' });
      if (!r.ok) throw new Error();
      const { days } = await r.json();
      // soma as sessões ao vivo de hoje por cima dos registros
      const today = new Date().toLocaleDateString('sv');
      const live = getState().agents || [];
      const rows = [];
      const dayMap = new Map((days || []).map(d => [d.date, d]));
      if (live.length) {
        const d = dayMap.get(today) || { date: today, agents: {}, sessions: 0 };
        dayMap.set(today, d);
        for (const a of live) {
          if (!a.stats) continue;
          const g = d.agents[a.label || a.id] || (d.agents[a.label || a.id] = { label: a.label || a.id, provider: a.provider, workMs: 0, tasks: 0, sessions: 0 });
          g.workMs += a.stats.workMs || 0;
          g.tasks += a.stats.tasks || 0;
        }
      }
      const list = [...dayMap.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
      if (!list.length) { body.textContent = 'nada registrado ainda — o histórico começa quando a primeira sessão termina.'; return; }
      body.innerHTML = '';
      for (const d of list) {
        const div = document.createElement('div');
        div.className = 'po-hist-day';
        let inner = `<div class="d">${d.date === today ? 'hoje' : d.date} · ${d.sessions} sess${d.sessions === 1 ? 'ão' : 'ões'}</div>`;
        for (const g of Object.values(d.agents).sort((x, y) => y.workMs - x.workMs)) {
          inner += `<div class="po-hist-row"><span><b>${esc(g.label)}</b> <span style="color:#888">(${esc(g.provider || '?')})</span></span><span>💼 ${fmtTotal(Math.round(g.workMs / 1000))} · ✅ ${g.tasks}</span></div>`;
        }
        div.innerHTML = inner;
        body.appendChild(div);
      }
    } catch { body.textContent = 'não deu pra carregar o histórico agora.'; }
  }
  histBtn.onclick = () => {
    const open = !histSheet.classList.contains('open');
    closeSheets(open ? histSheet : null);
    if (open) { renderHist(); histSheet.classList.add('open'); }
  };
  scoreBtn.onclick = () => {
    const open = !score.classList.contains('open');
    closeSheets(open ? score : null);
    if (open) { renderScore(); score.classList.add('open'); }
  };

  // ---- editor de visual -------------------------------------------------------
  let lookAgentId = null;
  function swatchRow(label, colors, cur, pick) {
    const btns = colors.map(c =>
      `<button type="button" style="background:${c}" class="${c === cur ? 'sel' : ''}" data-c="${c}"></button>`).join('');
    return { label, btns, pick };
  }
  function textRow(label, options, names, cur) {
    const btns = options.map(o =>
      `<button type="button" class="txt ${o === cur ? 'sel' : ''}" data-v="${o}">${names[o] || o}</button>`).join('');
    return { label, btns };
  }
  function openLook(id) {
    lookAgentId = id;
    closeSheets(lookSheet);
    renderLook();
    lookSheet.classList.add('open');
  }
  function currentLook(id) {
    return { ...(looks[id] || {}) };
  }
  function renderLook() {
    const a = lookAgentId && agentById(lookAgentId);
    if (!a) { lookSheet.classList.remove('open'); return; }
    const lk = currentLook(a.id);
    const pal = basePal(a.id);
    const O = LOOK_OPTIONS;
    const groups = [
      swatchRow('pele', O.SKINS, lk.skin || pal.s, 'skin'),
      swatchRow('cor do cabelo', O.HAIRC, lk.hair || pal.h, 'hair'),
      textRow('cabelo', O.STYLES.map(String), STYLE_PT, String(lk.style != null ? O.STYLES[lk.style] : O.STYLES[pal.style])),
      swatchRow('camisa', O.SHIRTS, lk.shirt || pal.c, 'shirt'),
      swatchRow('calça', O.PANTS, lk.pants || pal.p, 'pants'),
      textRow('acessório', O.ACCS, ACC_PT, lk.acc || pal.acc),
      swatchRow('cor do boné', O.CAPS, lk.cap || pal.cap, 'cap'),
    ];
    let html = `<h2>visual de ${esc(a.label || a.id)} <button class="po-x" type="button">✕</button></h2>`;
    groups.forEach((g, i) => {
      html += `<div class="po-look-group" data-g="${i}"><div class="lbl">${g.label}</div><div class="po-swatches">${g.btns}</div></div>`;
    });
    html += `<div class="po-actions"><button type="button" class="po-act secondary" data-act="reset">voltar ao padrão</button>` +
      `<button type="button" class="po-act" data-act="done">pronto</button></div>`;
    lookSheet.innerHTML = html;
    lookSheet.querySelector('.po-x').onclick = () => lookSheet.classList.remove('open');
    lookSheet.querySelector('[data-act=done]').onclick = () => lookSheet.classList.remove('open');
    lookSheet.querySelector('[data-act=reset]').onclick = () => {
      delete looks[a.id];
      saveLooks();
      renderLook();
    };
    lookSheet.querySelectorAll('.po-look-group').forEach((gEl) => {
      const gi = Number(gEl.dataset.g);
      gEl.querySelectorAll('button').forEach(b => {
        b.onclick = () => {
          const e = looks[a.id] || (looks[a.id] = {});
          if (gi === 2) e.style = LOOK_OPTIONS.STYLES.indexOf(b.dataset.v);           // cabelo estilo
          else if (gi === 5) e.acc = b.dataset.v;                                      // acessório
          else e[groups[gi].pick] = b.dataset.c;                                       // cores
          saveLooks();
          renderLook();
        };
      });
    });
  }
  // paleta base (hash do id, sem override) — mesma conta do characterPalette
  function basePal(id) {
    let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const O = LOOK_OPTIONS;
    return {
      s: O.SKINS[h % O.SKINS.length],
      h: O.HAIRC[(h >>> 3) % O.HAIRC.length],
      c: O.SHIRTS[(h >>> 6) % O.SHIRTS.length],
      p: O.PANTS[(h >>> 9) % O.PANTS.length],
      style: (h >>> 12) % 5,
      acc: (h >>> 15) % 4 === 0 ? 'none' : ['none', 'cap', 'headphones', 'glasses'][(h >>> 15) % 4],
      cap: O.CAPS[(h >>> 17) % O.CAPS.length],
    };
  }

  // ---- avisos no celular (aprovação, tarefa pronta, erro, travado) -----------
  // Só eventos que importam: nunca um aviso por passo do agente.
  let notifyOn = localStorage.getItem('po_notify') === '1';
  let notifyKinds = { waiting: true, done: true, error: true, stuck: true };
  try { notifyKinds = { ...notifyKinds, ...JSON.parse(localStorage.getItem('po_notify_kinds') || '{}') }; } catch {}
  const STUCK_MS = 10 * 60 * 1000; // parado num status de trabalho há 10min = travado
  const KIND_PT = {
    waiting: ['🖐', 'pedir sua aprovação'],
    done: ['✅', 'terminar uma tarefa'],
    error: ['⚠️', 'der erro'],
    stuck: ['🧊', 'ficar travado (10min sem sair do lugar)'],
  };
  let audioCtx = null;
  const baseTitle = document.title;
  let flashTimer = null;
  const prevWaiting = new Set();
  const prevDone = new Set();
  const prevError = new Set();
  const statusSeen = new Map(); // id -> {status, since}
  const stuckNotified = new Set();
  function beep() {
    if (!audioCtx) return;
    try {
      const t0 = audioCtx.currentTime;
      for (const [f, dt] of [[880, 0], [1174, 0.16]]) {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(0.06, t0 + dt);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.14);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(t0 + dt); o.stop(t0 + dt + 0.15);
      }
    } catch {}
  }
  function flashTitle(on) {
    if (on && !flashTimer) {
      let flip = false;
      flashTimer = setInterval(() => {
        document.title = flip ? baseTitle : '🔴 aprovação pendente!';
        flip = !flip;
      }, 900);
    } else if (!on && flashTimer) {
      clearInterval(flashTimer);
      flashTimer = null;
      document.title = baseTitle;
    }
  }
  function fire(kind, msg) {
    if (!notifyOn || !notifyKinds[kind]) return;
    beep();
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification('pixel office', { body: msg }); } catch {}
    }
  }
  function tickNotify() {
    const agents = getState().agents || [];
    const t = Date.now();
    const waiting = agents.filter(a => a.status === 'waiting');
    const ids = new Set(waiting.map(a => a.id));
    for (const a of waiting) {
      if (!prevWaiting.has(a.id)) fire('waiting', `${a.label || a.id} precisa da sua aprovação`);
    }
    prevWaiting.clear();
    for (const id of ids) prevWaiting.add(id);
    flashTitle(ids.size > 0);
    // terminou / erro / travado
    for (const a of agents) {
      if (a.status === 'done' && !prevDone.has(a.id)) fire('done', `${a.label || a.id} terminou a tarefa ✅`);
      if (a.status === 'error' && !prevError.has(a.id)) fire('error', `${a.label || a.id} deu erro ⚠️`);
      const seen = statusSeen.get(a.id);
      if (!seen || seen.status !== a.status) statusSeen.set(a.id, { status: a.status, since: t });
      else if (notifyKinds.stuck && ['typing', 'reading', 'running', 'working'].includes(a.status) && t - seen.since > STUCK_MS && !stuckNotified.has(a.id)) {
        stuckNotified.add(a.id);
        fire('stuck', `${a.label || a.id} parece travado há ${fmtDur(t - seen.since)}`);
      }
      if (!['typing', 'reading', 'running', 'working'].includes(a.status)) stuckNotified.delete(a.id);
    }
    prevDone.clear();
    prevError.clear();
    for (const a of agents) {
      if (a.status === 'done') prevDone.add(a.id);
      if (a.status === 'error') prevError.add(a.id);
    }
    for (const id of [...statusSeen.keys()]) if (!agents.find(a => a.id === id)) { statusSeen.delete(id); stuckNotified.delete(id); }
  }
  const bellSheet = mkSheet('po-bell');
  function renderBellSheet() {
    let html = `<h2>avisos no celular <button class="po-x" type="button">✕</button></h2>` +
      `<div class="po-empty">avisa só quando algo precisa de você — nunca a cada passo do agente.</div><div class="po-swatches">`;
    html += `<button type="button" class="txt ${notifyOn ? 'sel' : ''}" data-k="__on">${notifyOn ? '🔔 avisos ligados' : '🔕 avisos desligados'}</button>`;
    for (const [k, [icon, label]] of Object.entries(KIND_PT)) {
      html += `<button type="button" class="txt ${notifyKinds[k] ? 'sel' : ''}" data-k="${k}">${icon} quando ${label}</button>`;
    }
    html += `</div><div class="po-empty">no iPhone, notificação do sistema só funciona com o app na tela de início (compartilhar → adicionar à tela de início). Na aba aberta, sempre toca o som e pisca o título.</div>`;
    html += `<div class="po-actions"><button type="button" class="po-act" data-act="done">pronto</button></div>`;
    bellSheet.innerHTML = html;
    bellSheet.querySelector('.po-x').onclick = () => bellSheet.classList.remove('open');
    bellSheet.querySelector('[data-act=done]').onclick = () => bellSheet.classList.remove('open');
    bellSheet.querySelectorAll('[data-k]').forEach(b => {
      b.onclick = async () => {
        const k = b.dataset.k;
        if (k === '__on') {
          notifyOn = !notifyOn;
          try { localStorage.setItem('po_notify', notifyOn ? '1' : '0'); } catch {}
          if (notifyOn) {
            if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
            if (audioCtx && audioCtx.state === 'suspended') { try { await audioCtx.resume(); } catch {} }
            beep();
            if ('Notification' in window && Notification.permission === 'default') {
              const p = await Notification.requestPermission().catch(() => 'denied');
              showToast(p === 'granted' ? 'Avisos ligados: som, título e notificação.' : 'Notificação bloqueada pelo navegador — ficam o som e o título piscando.');
            }
          }
        } else {
          notifyKinds[k] = !notifyKinds[k];
          try { localStorage.setItem('po_notify_kinds', JSON.stringify(notifyKinds)); } catch {}
        }
        renderBell();
        renderBellSheet();
      };
    });
  }
  function renderBell() {
    bellBtn.textContent = notifyOn ? '🔔' : '🔕';
    bellBtn.classList.toggle('on', notifyOn);
  }
  bellBtn.onclick = () => {
    const open = !bellSheet.classList.contains('open');
    closeSheets(open ? bellSheet : null);
    if (open) { renderBellSheet(); bellSheet.classList.add('open'); }
  };
  renderBell();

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
    showToast(saverOn ? 'Modo econômico ligado: animação a ~12fps pra gastar menos bateria.' : 'Modo econômico desligado: animação fluida.', 2400);
  };
  renderSaver();

  // ---- sons do escritório (opcionais, desligados por padrão) ---------------------
  let soundOn = localStorage.getItem('po_sound') === '1';
  function renderSoundBtn() { soundBtn.textContent = soundOn ? '🔊' : '🔇'; soundBtn.classList.toggle('on', soundOn); }
  function tone(f0, f1, dur, type = 'square', vol = 0.05, when = 0) {
    if (!audioCtx) return;
    try {
      const t0 = audioCtx.currentTime + when;
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch {}
  }
  function clack() { tone(1500 + Math.random() * 900, 900, 0.03, 'square', 0.02); } // teclado
  function poolToc() { tone(1200, 300, 0.05, 'triangle', 0.06); }                   // bolinha de sinuca
  function doneChime() { tone(784, 784, 0.14, 'sine', 0.07); tone(1175, 1175, 0.22, 'sine', 0.07, 0.13); } // sininho
  let lastClack = 0, lastToc = 0;
  const prevDoneSound = new Set();
  function seedDoneSound() {
    prevDoneSound.clear();
    for (const a of (getState().agents || [])) if (a.status === 'done') prevDoneSound.add(a.id);
  }
  function tickSound() {
    if (!soundOn || !audioCtx) return;
    const st = getState();
    const agents = st.agents || [];
    const t = now();
    if (agents.some(a => a.status === 'typing') && t - lastClack > 240 + Math.random() * 320) { lastClack = t; clack(); }
    const pos = agentPositions(st, t);
    if ([...pos.values()].some(P => P.activity === 'pool') && t - lastToc > 2600 + Math.random() * 3200) { lastToc = t; poolToc(); }
    for (const a of agents) if (a.status === 'done' && !prevDoneSound.has(a.id)) doneChime();
    prevDoneSound.clear();
    for (const a of agents) if (a.status === 'done') prevDoneSound.add(a.id);
  }
  soundBtn.onclick = async () => {
    soundOn = !soundOn;
    try { localStorage.setItem('po_sound', soundOn ? '1' : '0'); } catch {}
    renderSoundBtn();
    if (soundOn) {
      if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
      if (audioCtx && audioCtx.state === 'suspended') { try { await audioCtx.resume(); } catch {} }
      seedDoneSound();
      doneChime(); // confirma que ligou
      showToast('Sons ligados: teclado, sinuca e sininho de tarefa pronta.', 1800);
    }
  };
  setInterval(tickSound, 260);
  renderSoundBtn();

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
    showToast(dayMode === 'auto' ? 'Dia/noite seguindo o relógio.' : dayMode === 'dia' ? 'Sempre dia (prévia).' : 'Sempre noite (prévia).', 1800);
  };
  renderDayBtn();
  function getDayPhase() {
    if (dayMode === 'dia') return 0.4;
    if (dayMode === 'noite') return 0.95;
    return dayPhaseBase();
  }

  // ---- relógio de 1s -------------------------------------------------------------
  setInterval(() => {
    tickScore();
    tickNotify();
    if (card.classList.contains('open')) renderCard();
    if (score.classList.contains('open')) renderScore();
  }, 1000);

  return {
    getDayPhase,
    getTheme,
    getPreset,
    getPet,
    getSaver: () => saverOn,
    openCard: (id) => { cardAgentId = id; closeSheets(card); renderCard(); card.classList.add('open'); },
    open_score: () => { closeSheets(score); renderScore(); score.classList.add('open'); },
    open_hist: () => { closeSheets(histSheet); renderHist(); histSheet.classList.add('open'); },
    open_bell: () => { closeSheets(bellSheet); renderBellSheet(); bellSheet.classList.add('open'); },
  };
}
