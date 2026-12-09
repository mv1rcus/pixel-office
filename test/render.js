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
if (process.env.DEMO_PHASE) state.dayPhase = Number(process.env.DEMO_PHASE); // 0..1 (0 = meia-noite)
if (process.env.DEMO_PRESET) state.preset = process.env.DEMO_PRESET; // startup|hacker|cafeteria|espaco|praia|zen|cyberpunk|biblioteca|mar|oeste
if (process.env.DEMO_PET) { const [kind, color] = process.env.DEMO_PET.split(':'); state.pet = { kind, color }; }
if (process.env.DEMO_PARTY) state.party = { type: process.env.DEMO_PARTY }; // pizza
seedLeisure(state, T0);
drawOffice(ctx, state, T0);
fs.writeFileSync(out, encodePng(ctx.buf));
console.log('wrote', out);
