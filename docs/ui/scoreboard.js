// scoreboard.js — placar do dia: trabalho, diversão e tarefas por agente.
// Conta sozinho a cada 1s (tick) e salva no aparelho (chave do dia).

import { esc, fmtTotal } from './format.js';

export function createScoreboard(ctx) {
  const { shell, scoreBtn, getState, now, agentPositions, WORKING_STATES } = ctx;
  const { mkSheet, closeSheets } = shell;
  const score = mkSheet('po-score');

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


  function open() {
    const isOpen = !score.classList.contains('open');
    closeSheets(isOpen ? score : null);
    if (isOpen) { renderScore(); score.classList.add('open'); }
  }
  scoreBtn.onclick = open;
  return { tick: tickScore, render: renderScore, open, isOpen: () => score.classList.contains('open') };
}
