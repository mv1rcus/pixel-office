// sheets.js — folhas (sheets), botões do topo e toast compartilhados.
// Uma instância por initOfficeUI: registra as folhas criadas pra fechar
// todas de uma vez (closeSheets), como a ui.js monolítica fazia.

// Cria a barra de ações (se não existir) e devolve as fábricas da UI.
export function createShell() {
  let bar = document.getElementById('ui-actions');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'ui-actions';
    (document.querySelector('header') || document.body).appendChild(bar);
  }
  function mkBtn(label, title) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.title = title;
    bar.appendChild(b);
    return b;
  }
  const sheets = new Set();
  function mkSheet(id) {
    const el = document.createElement('div');
    el.id = id; el.className = 'po-sheet';
    document.body.appendChild(el);
    sheets.add(el);
    return el;
  }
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
    for (const s of sheets) if (s !== except) s.classList.remove('open');
  }
  return { mkBtn, mkSheet, showToast, closeSheets };
}
