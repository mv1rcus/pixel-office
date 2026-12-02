// Renders frames for the animated README GIF, then calls ffmpeg.
// Usage: node test/gif.js  (needs ffmpeg on PATH)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { drawOffice, seedLeisure } from '../docs/office.js';
import { makeCtx, encodePng } from './canvas-stub.js';
import { DEMO_STATE } from './demo-agents.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = '/tmp/po-frames';
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const FRAMES = 12, STEP = 200, T0 = Number(process.env.DEMO_T || 0);
for (let i = 0; i < FRAMES; i++) {
  const t = T0 + i * STEP;
  const state = DEMO_STATE(t);
  state.agents = state.agents.map(a => a.status === 'walk' ? { ...a, walkStart: T0 - 200 + ((i * STEP) % 1900) } : a);
  const ctx = makeCtx();
  seedLeisure(state, t);
  drawOffice(ctx, state, t);
  fs.writeFileSync(path.join(dir, `f${String(i).padStart(2, '0')}.png`), encodePng(ctx.buf));
}
const out = path.join(__dirname, '..', 'docs', 'assets', 'office.gif');
execFileSync('ffmpeg', ['-y', '-framerate', '7', '-i', `${dir}/f%02d.png`, '-vf', 'scale=768:-1:flags=neighbor,split[s0][s1];[s0]palettegen=max_colors=64[p];[s1][p]paletteuse=dither=none', '-loop', '0', out], { stdio: 'inherit' });
console.log('wrote', out);
