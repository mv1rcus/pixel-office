import { drawOffice } from '../office.js';
import { demoStateAt } from './demo-scene.js';

const canvas = document.getElementById('office');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

function loop(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawOffice(ctx, demoStateAt(t), t);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
