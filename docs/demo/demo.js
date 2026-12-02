import { drawOffice, SCALE } from '../office.js';
import { demoStateAt } from './demo-scene.js';

const canvas = document.getElementById('office');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

function loop(t) {
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.imageSmoothingEnabled = false;
  drawOffice(ctx, demoStateAt(t), t);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
