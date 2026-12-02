// Renders a still of the office headlessly. Usage: node test/render.js [out.png]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawOffice, seedLeisure } from '../docs/office.js';
import { makeCtx, encodePng } from './canvas-stub.js';
import { DEMO_STATE } from './demo-agents.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || path.join(__dirname, '..', 'docs', 'assets', 'office-preview.png');
const T0 = Number(process.env.DEMO_T || 0);
const ctx = makeCtx();
const state = DEMO_STATE(T0);
seedLeisure(state, T0);
drawOffice(ctx, state, T0);
fs.writeFileSync(out, encodePng(ctx.buf));
console.log('wrote', out);
