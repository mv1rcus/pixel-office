// alerts.js — avisos no celular (aprovação, tarefa pronta, erro, travado)
// e sons do escritório (teclado, sinuca, sininho). Só eventos que importam:
// nunca um aviso por passo do agente. Os dois compartilham o audioCtx.

import { fmtDur } from './format.js';

export function createAlerts(ctx) {
  const { shell, bellBtn, soundBtn, getState, now, agentPositions } = ctx;
  const { mkSheet, closeSheets, showToast } = shell;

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
    renderBell();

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


  function open() {
    const isOpen = !bellSheet.classList.contains('open');
    closeSheets(isOpen ? bellSheet : null);
    if (isOpen) { renderBellSheet(); bellSheet.classList.add('open'); }
  }
  bellBtn.onclick = open;
  return { tick: tickNotify, open, renderBell };
}
