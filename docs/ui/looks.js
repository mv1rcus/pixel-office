// looks.js — editor de visual por agente (pele, cabelo, roupa, acessório).
// Salvo no aparelho (po_looks); a paleta base deriva do id, igual ao desenho.

import { STYLE_PT, ACC_PT, esc } from './format.js';

export function createLooks(ctx) {
  const { shell, agentById, looks, saveLooks, LOOK_OPTIONS } = ctx;
  const { mkSheet, closeSheets } = shell;
  const lookSheet = mkSheet('po-look');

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


  return { open: openLook };
}
