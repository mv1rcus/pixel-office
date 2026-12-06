// history.js — histórico de sessões (dias anteriores, salvo no servidor).
// Autentica pelo cookie de sessão; o ?token= só entra se ainda estiver na URL.

import { esc, fmtTotal } from './format.js';

export function createHistory(ctx) {
  const { shell, histBtn, getState } = ctx;
  const { mkSheet, closeSheets } = shell;

    // ---- histórico de sessões (dias anteriores, salvo no servidor) ---------------
    const histSheet = mkSheet('po-hist');
    async function renderHist() {
      let html = `<h2>histórico <button class="po-x" type="button">✕</button></h2>`;
      html += `<div class="po-empty" id="po-hist-body">carregando…</div>`;
      html += `<div class="po-actions"><button type="button" class="po-act secondary" data-act="close">fechar</button></div>`;
      histSheet.innerHTML = html;
      histSheet.querySelector('.po-x').onclick = () => histSheet.classList.remove('open');
      histSheet.querySelector('[data-act=close]').onclick = () => histSheet.classList.remove('open');
      const body = histSheet.querySelector('#po-hist-body');
      try {
        // autentica pelo cookie de sessão; o ?token= só entra se ainda estiver na URL
        const tokenParam = new URLSearchParams(location.search).get('token') || '';
        const url = tokenParam ? `/api/history?token=${encodeURIComponent(tokenParam)}` : '/api/history';
        const r = await fetch(url, { cache: 'no-store' });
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
      } catch {
        body.textContent = location.pathname.includes('/demo/')
          ? 'na demo não há servidor: no uso real, cada sessão encerrada vira um registro aqui, dia a dia.'
          : 'não deu pra carregar o histórico agora.';
      }
    }

  function open() {
    const isOpen = !histSheet.classList.contains('open');
    closeSheets(isOpen ? histSheet : null);
    if (isOpen) { renderHist(); histSheet.classList.add('open'); }
  }
  histBtn.onclick = open;
  return { render: renderHist, open };
}
