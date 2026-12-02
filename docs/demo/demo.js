import { drawOffice, SCALE } from '../office.js?v=3';
import { demoStateAt } from './demo-scene.js?v=3';

const canvas = document.getElementById('office');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// Tamanho calculado em JS (não depende de min()/dvh/aspect-ratio do CSS):
// o escritório ocupa a maior área que cabe na largura E na altura visíveis.
function fit() {
  const header = document.querySelector('header');
  const leg = document.querySelector('.leg');
  const chrome = (header ? header.offsetHeight : 0) + (leg ? leg.offsetHeight : 0) + 8;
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
fit();

function loop(t) {
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.imageSmoothingEnabled = false;
  drawOffice(ctx, demoStateAt(t), t);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
