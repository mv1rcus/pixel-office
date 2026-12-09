// zoom.js — palco rolável pro canvas, feito pro celular.
// O escritório inteiro (1152px) não fica legível em ~390px de largura, então
// além do modo "fit" (cabe na tela, o comportamento de sempre) existem:
//   big — o escritório ocupa a altura da tela e rola pros lados;
//   max — 3x a largura da tela, rola pros dois lados.
// O botão 🔍 da barra cicla fit → big → max → fit e a escolha fica salva.
// Tocar nos bonecos continua certo: o cálculo de toque usa
// getBoundingClientRect, que já desconta a rolagem do palco.

export const MODES = ['fit', 'big', 'max'];

// modo inicial: a escolha salva; senão, celular em pé começa em "big"
export function pickMode(stored, width, height) {
  if (MODES.includes(stored)) return stored;
  return width < 600 && height > width ? 'big' : 'fit';
}

export function nextMode(mode) {
  const i = MODES.indexOf(mode);
  return MODES[(i + 1) % MODES.length] || 'fit';
}

export function createStage({ canvas, fullWidthTV = false }) {
  // envolve o canvas num div rolável (o "palco")
  const stage = document.createElement('div');
  stage.className = 'po-stage';
  canvas.parentNode.insertBefore(stage, canvas);
  stage.appendChild(canvas);

  const isTV = () => document.body.classList.contains('po-tv');

  let mode = 'fit';
  try { mode = pickMode(localStorage.getItem('po_zoom'), window.innerWidth, window.innerHeight); } catch {}

  // espaço visível: viewport menos o cabeçalho (acima do palco) e o rodapé
  function avail() {
    const tv = isTV();
    const vv = window.visualViewport;
    const W = vv ? vv.width : window.innerWidth;
    const H = vv ? vv.height : window.innerHeight;
    const top = tv ? 0 : stage.getBoundingClientRect().top;
    const next = stage.nextElementSibling;
    const bottom = !tv && next ? next.offsetHeight + 8 : 0;
    return { W, H: Math.max(140, H - top - bottom) };
  }

  function fit() {
    const tv = isTV();
    const { W, H } = avail();
    const ratio = canvas.width / canvas.height;
    const m = tv ? 'fit' : mode;
    stage.classList.toggle('po-fit', m === 'fit');
    if (m === 'big') {
      canvas.style.width = Math.round(H * ratio) + 'px';
      canvas.style.height = Math.round(H) + 'px';
      stage.style.height = Math.round(H) + 'px';
    } else if (m === 'max') {
      const base = tv || !fullWidthTV ? Math.min(W, 1152) : W;
      const w = Math.round(base * 3);
      const h = Math.round(w / ratio);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      stage.style.height = Math.round(Math.min(h, H)) + 'px';
    } else {
      const capW = tv && fullWidthTV ? W : Math.min(W, 1152);
      let w = capW, h = w / ratio;
      if (h > H) { h = H; w = h * ratio; }
      canvas.style.width = Math.round(w) + 'px';
      canvas.style.height = Math.round(h) + 'px';
      stage.style.height = '';
    }
  }

  function center() {
    if (mode === 'fit') { stage.scrollLeft = 0; return; }
    stage.scrollLeft = Math.max(0, (stage.scrollWidth - stage.clientWidth) / 2);
  }

  function setMode(m) {
    if (!MODES.includes(m)) return mode;
    mode = m;
    try { localStorage.setItem('po_zoom', mode); } catch {}
    fit();
    center();
    return mode;
  }

  function cycle() { return setMode(nextMode(mode)); }

  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);
  fit();
  center();

  return { fit, cycle, setMode, getMode: () => mode, stage };
}
