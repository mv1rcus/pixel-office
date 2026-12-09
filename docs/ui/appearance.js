// appearance.js — tema sazonal, estilo do escritório (preset) e pet.
// Os modos ficam no objeto `modes` (compartilhado com share.js, que
// exporta/importa o escritório inteiro). Valores salvos no aparelho.

export function createAppearance(ctx) {
  const { shell, themeBtn, presetBtn, petBtn, weatherBtn } = ctx;
  const { mkSheet, closeSheets } = shell;
  const modes = { theme: 'auto', preset: 'padrao', pet: 'none' };

    // ---- tema sazonal -----------------------------------------------------------
    const THEME_PT = { natal: '🎄 Natal', anonovo: '🎆 Ano Novo', carnaval: '🎊 Carnaval', pascoa: '🐣 Páscoa', junina: '🔥 Festa Junina', halloween: '🎃 Halloween' };
    const themeSheet = mkSheet('po-theme');
    modes.theme = localStorage.getItem('po_theme') || 'auto';
    function getTheme() {
      if (modes.theme === 'auto') return undefined; // office.js decide pela data
      if (modes.theme === 'none') return '';
      return modes.theme;
    }
    function renderThemeSheet() {
      let html = `<h2>tema do escritório <button class="po-x" type="button">✕</button></h2>`;
      html += `<div class="po-swatches">`;
      const opt = (v, label) => `<button type="button" class="txt ${modes.theme === v ? 'sel' : ''}" data-t="${v}">${label}</button>`;
      html += opt('auto', '🗓 automático (pela data)');
      for (const [id, label] of Object.entries(THEME_PT)) html += opt(id, label);
      html += opt('none', '🚫 sem tema');
      html += `</div><div class="po-actions"><button type="button" class="po-act" data-act="done">pronto</button></div>`;
      themeSheet.innerHTML = html;
      themeSheet.querySelector('.po-x').onclick = () => themeSheet.classList.remove('open');
      themeSheet.querySelector('[data-act=done]').onclick = () => themeSheet.classList.remove('open');
      themeSheet.querySelectorAll('[data-t]').forEach(b => {
        b.onclick = () => {
          modes.theme = b.dataset.t;
          try { localStorage.setItem('po_theme', modes.theme); } catch {}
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
    const PRESET_PT = { padrao: '🏠 padrão', startup: '🚀 startup', hacker: '💚 hacker neon', cafeteria: '☕ cafeteria', espaco: '🪐 espaço', praia: '🏖 praia', zen: '🎋 floresta zen', cyberpunk: '🌃 cyberpunk', biblioteca: '📚 biblioteca', mar: '🐠 fundo do mar', oeste: '🤠 velho oeste' };
    const presetSheet = mkSheet('po-preset');
    modes.preset = localStorage.getItem('po_preset') || 'padrao';
    if (!PRESET_PT[modes.preset]) modes.preset = 'padrao';
    function getPreset() { return modes.preset === 'padrao' ? undefined : modes.preset; }
    function renderPresetSheet() {
      let html = `<h2>estilo do escritório <button class="po-x" type="button">✕</button></h2><div class="po-swatches">`;
      for (const [id, label] of Object.entries(PRESET_PT)) {
        html += `<button type="button" class="txt ${modes.preset === id ? 'sel' : ''}" data-p="${id}">${label}</button>`;
      }
      html += `</div><div class="po-actions"><button type="button" class="po-act" data-act="done">pronto</button></div>`;
      presetSheet.innerHTML = html;
      presetSheet.querySelector('.po-x').onclick = () => presetSheet.classList.remove('open');
      presetSheet.querySelector('[data-act=done]').onclick = () => presetSheet.classList.remove('open');
      presetSheet.querySelectorAll('[data-p]').forEach(b => {
        b.onclick = () => {
          modes.preset = b.dataset.p;
          try { localStorage.setItem('po_preset', modes.preset); } catch {}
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
    modes.pet = localStorage.getItem('po_pet') || 'none';
    if (!PET_PT[modes.pet]) modes.pet = 'none';
    function getPet() {
      if (modes.pet === 'none') return null;
      const [kind, color] = modes.pet.split(':');
      return { kind, color };
    }
    function renderPetSheet() {
      let html = `<h2>pet do escritório <button class="po-x" type="button">✕</button></h2>` +
        `<div class="po-empty">ele passeia pelo corredor, tira sonecas e dorme de noite.</div><div class="po-swatches">`;
      for (const [id, label] of Object.entries(PET_PT)) {
        html += `<button type="button" class="txt ${modes.pet === id ? 'sel' : ''}" data-m="${id}">${label}</button>`;
      }
      html += `</div><div class="po-actions"><button type="button" class="po-act" data-act="done">pronto</button></div>`;
      petSheet.innerHTML = html;
      petSheet.querySelector('.po-x').onclick = () => petSheet.classList.remove('open');
      petSheet.querySelector('[data-act=done]').onclick = () => petSheet.classList.remove('open');
      petSheet.querySelectorAll('[data-m]').forEach(b => {
        b.onclick = () => {
          modes.pet = b.dataset.m;
          try { localStorage.setItem('po_pet', modes.pet); } catch {}
          renderPetSheet();
        };
      });
    }
    petBtn.onclick = () => {
      const open = !petSheet.classList.contains('open');
      closeSheets(open ? petSheet : null);
      if (open) { renderPetSheet(); petSheet.classList.add('open'); }
    };


    // ---- clima na janela ----------------------------------------------------------
    const WEATHER_PT = { none: '☀️ sem clima (sol e lua normais)', nublado: '☁️ nublado', chuva: '🌧 chuva', neve: '❄️ neve', tempestade: '⛈ tempestade' };
    const weatherSheet = mkSheet('po-weather');
    modes.weather = localStorage.getItem('po_weather') || 'none';
    if (!WEATHER_PT[modes.weather]) modes.weather = 'none';
    function getWeather() { return modes.weather === 'none' ? undefined : modes.weather; }
    function renderWeatherSheet() {
      let html = `<h2>clima na janela <button class="po-x" type="button">✕</button></h2>` +
        `<div class="po-empty">só muda o que se vê pelas janelas; o dia/noite continua pelo relógio.</div><div class="po-swatches">`;
      for (const [id, label] of Object.entries(WEATHER_PT)) {
        html += `<button type="button" class="txt ${modes.weather === id ? 'sel' : ''}" data-w="${id}">${label}</button>`;
      }
      html += `</div><div class="po-actions"><button type="button" class="po-act" data-act="done">pronto</button></div>`;
      weatherSheet.innerHTML = html;
      weatherSheet.querySelector('.po-x').onclick = () => weatherSheet.classList.remove('open');
      weatherSheet.querySelector('[data-act=done]').onclick = () => weatherSheet.classList.remove('open');
      weatherSheet.querySelectorAll('[data-w]').forEach(b => {
        b.onclick = () => {
          modes.weather = b.dataset.w;
          try { localStorage.setItem('po_weather', modes.weather); } catch {}
          renderWeatherSheet();
        };
      });
    }
    weatherBtn.onclick = () => {
      const open = !weatherSheet.classList.contains('open');
      closeSheets(open ? weatherSheet : null);
      if (open) { renderWeatherSheet(); weatherSheet.classList.add('open'); }
    };

  return { getTheme, getPreset, getPet, getWeather, modes, PRESET_PT, PET_PT, THEME_PT, WEATHER_PT };
}
