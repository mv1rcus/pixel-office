import { drawOffice, SCALE } from '../office.js?v=11';
import { demoStateAt } from './demo-scene.js?v=11';
import { initOfficeUI } from '../ui.js?v=11';

const canvas = document.getElementById('office');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// Tamanho calculado em JS (não depende de min()/dvh/aspect-ratio do CSS):
// o escritório ocupa a maior área que cabe na largura E na altura visíveis.
function fit() {
  const tv = document.body.classList.contains('po-tv');
  const header = document.querySelector('header');
  const leg = document.querySelector('.leg');
  const chrome = tv ? 0 : (header ? header.offsetHeight : 0) + (leg ? leg.offsetHeight : 0) + 8;
  const vv = window.visualViewport;
  const availW = Math.min(vv ? vv.width : window.innerWidth, 1152);
  const availH = Math.max(140, (vv ? vv.height : window.innerHeight) - chrome);
  const ratio = 1152 / 672;
  let w = availW, h = w / ratio;
  if (h > availH) { h = availH; w = h * ratio; }
  canvas.style.width = Math.round(w) + 'px';
  canvas.style.height = Math.round(h) + 'px';
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', fit);
if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);

let overrideLayout = null; // escritório importado da galeria/arquivo na demo
const ui = initOfficeUI({
  canvas,
  getState: () => lastState,
  now: () => performance.now(),
  // dia completo em 4 min na demo, começando de manhã (dá pra ver o ciclo inteiro)
  dayPhaseBase: () => (0.35 + performance.now() / 240000) % 1,
  refit: fit,
  applyLayout: async ({ rooms, objects }) => { overrideLayout = { rooms, objects }; return null; },
});
fit();

let lastState = { agents: [] };
window.__po = { ui, state: () => lastState }; // gancho de teste/depuração
// modo econômico: ~12fps (bateria); aba escondida não desenha nada
let lastDraw = 0;
function loop(t) {
  requestAnimationFrame(loop);
  if (document.hidden) return;
  if (ui.getSaver() && t - lastDraw < 83) return;
  lastDraw = t;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.imageSmoothingEnabled = false;
  lastState = demoStateAt(t);
  lastState.dayPhase = ui.getDayPhase();
  lastState.theme = ui.getTheme();
  lastState.preset = ui.getPreset();
  lastState.pet = ui.getPet();
  // na demo a festinha de pizza vem mais cedo e volta sempre (no uso real é surpresa)
  lastState.party = (t % 90000) >= 25000 && (t % 90000) < 70000 ? { type: 'pizza' } : null;
  if (overrideLayout) {
    if (overrideLayout.rooms) lastState.rooms = overrideLayout.rooms;
    if (overrideLayout.objects) lastState.objects = overrideLayout.objects;
  }
  drawOffice(ctx, lastState, t);
}
requestAnimationFrame(loop);
