// launch.js — botão ➕ "novo agente": lança uma sessão de IA numa pasta do
// servidor. Só aparece quando o servidor liga OFFICE_ALLOW_LAUNCH=1 (na demo
// estática não existe servidor, então o botão fica escondido).
import { esc } from './format.js';

export function createLaunch(ctx) {
  const { shell, launchBtn, getState } = ctx;
  const { mkSheet, closeSheets, showToast } = shell;
  launchBtn.style.display = 'none';
  const sheet = mkSheet('po-launch');
  let caps = null;

  function render() {
    const rooms = (getState().rooms || []).filter(r => r.kind !== 'games');
    sheet.innerHTML = `<h2>novo agente <button class="po-x" type="button">✕</button></h2>
      <div class="po-row">IA <select id="po-l-prov">${caps.providers.map(p => `<option value="${esc(p.id)}">${esc(p.label)}</option>`).join('')}</select></div>
      <div class="po-row">pasta <input id="po-l-dir" type="text" value="." placeholder="projeto (dentro de ${esc(caps.root || '')})" style="width:100%"></div>
      <div class="po-row">sala <select id="po-l-room"><option value="">automática</option>${rooms.map(r => `<option value="${esc(r.id)}">${esc(r.name || r.id)}</option>`).join('')}</select></div>
      <div class="po-row">tarefa <textarea id="po-l-prompt" rows="3" style="width:100%" placeholder="o que o agente deve fazer?"></textarea></div>
      <div class="po-actions"><button type="button" class="po-act" data-act="go">🚀 lançar</button><button type="button" class="po-act secondary" data-act="close">fechar</button></div>`;
    sheet.querySelector('.po-x').onclick = () => sheet.classList.remove('open');
    sheet.querySelector('[data-act=close]').onclick = () => sheet.classList.remove('open');
    sheet.querySelector('[data-act=go]').onclick = async () => {
      const body = {
        provider: sheet.querySelector('#po-l-prov').value,
        dir: sheet.querySelector('#po-l-dir').value || '.',
        room: sheet.querySelector('#po-l-room').value,
        prompt: sheet.querySelector('#po-l-prompt').value,
      };
      try {
        const r = await fetch('/api/launch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) { showToast(`Não lançou: ${j.error || r.status}`, 5000); return; }
        sheet.classList.remove('open');
        showToast('Agente lançado! Ele entra no escritório quando o primeiro evento chegar.', 4500);
      } catch { showToast('Não consegui falar com o servidor.', 4000); }
    };
  }

  launchBtn.onclick = () => {
    const open = !sheet.classList.contains('open');
    closeSheets(open ? sheet : null);
    if (open) { render(); sheet.classList.add('open'); }
  };

  // descobre se o servidor deixa lançar (404/401/rede = demo ou sem permissão: some)
  (async () => {
    try {
      const r = await fetch('/api/capabilities', { cache: 'no-store' });
      if (!r.ok) return;
      caps = await r.json();
      if (caps.launch && caps.providers.length) launchBtn.style.display = '';
    } catch {}
  })();
  return {};
}
