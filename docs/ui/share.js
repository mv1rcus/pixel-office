// share.js — compartilhar: imagem, vídeo, exportar/importar JSON e galeria.
// Usa os getters de tema/preset/pet e os modos do appearance.js.

export function createShare(ctx) {
  const { shell, shareBtn, getState, now, opts, appearance, drawOffice, TILE, COLS, ROWS, SCALE } = ctx;
  const { mkSheet, closeSheets, showToast } = shell;
  const { getDayPhase, getTheme, getPreset, getPet } = ctx;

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
      const data = { name: 'meu escritorio', rooms: st.rooms, objects: st.objects || [], preset: appearance.modes.preset, pet: appearance.modes.pet, theme: appearance.modes.theme };
      shareOrDownload(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'pixel-office-layout.json', 'meu escritório pixel office');
    }
    async function applyLayoutData(d) {
      if (!d || typeof d !== 'object' || (d.rooms != null && !Array.isArray(d.rooms)) || (d.objects != null && !Array.isArray(d.objects))) {
        showToast('Esse arquivo não é um escritório válido.'); return;
      }
      if (d.preset && appearance.PRESET_PT[d.preset]) { appearance.modes.preset = d.preset; try { localStorage.setItem('po_preset', appearance.modes.preset); } catch {} }
      if (d.pet && appearance.PET_PT[d.pet]) { appearance.modes.pet = d.pet; try { localStorage.setItem('po_pet', appearance.modes.pet); } catch {} }
      if (d.theme === 'auto' || d.theme === 'none' || appearance.THEME_PT[d.theme]) { appearance.modes.theme = d.theme; try { localStorage.setItem('po_theme', appearance.modes.theme); } catch {} }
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

  function open() {
    const isOpen = !shareSheet.classList.contains('open');
    closeSheets(isOpen ? shareSheet : null);
    if (isOpen) { renderShareSheet(); shareSheet.classList.add('open'); }
  }
  shareBtn.onclick = open;
  return { open };
}
