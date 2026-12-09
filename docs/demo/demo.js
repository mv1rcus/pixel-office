import { drawOffice, SCALE } from '../office.js?v=14';
import { demoStateAt } from './demo-scene.js?v=14';
import { initOfficeUI } from '../ui.js?v=14';
import { createStage } from '../zoom.js?v=14';

const canvas = document.getElementById('office');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// Tamanho/zoom calculados pelo palco rolável (zoom.js): no celular o
// escritório abre em tela cheia e rola pros lados; o botão 🔍 cicla os modos.
const stage = createStage({ canvas });
const fit = stage.fit;

let overrideLayout = null; // escritório importado da galeria/arquivo na demo
const ui = initOfficeUI({
  canvas,
  getState: () => lastState,
  now: () => performance.now(),
  // dia completo em 4 min na demo, começando de manhã (dá pra ver o ciclo inteiro)
  dayPhaseBase: () => (0.35 + performance.now() / 240000) % 1,
  refit: fit,
  zoomCycle: stage.cycle,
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
  lastState.weather = ui.getWeather();
  // na demo a festinha de pizza vem mais cedo e volta sempre (no uso real é surpresa)
  lastState.party = (t % 90000) >= 25000 && (t % 90000) < 70000 ? { type: 'pizza' } : null;
  // no fim do ciclo todo mundo zera as tarefas junto: festa de confete por alguns segundos
  if ((t % 90000) >= 78000) for (const a of lastState.agents) a.status = 'done';
  if (overrideLayout) {
    if (overrideLayout.rooms) lastState.rooms = overrideLayout.rooms;
    if (overrideLayout.objects) lastState.objects = overrideLayout.objects;
  }
  drawOffice(ctx, lastState, t);
}
requestAnimationFrame(loop);
