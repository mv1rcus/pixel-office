// Testes do "criar agente pela página" (POST /api/launch). Usa uma IA falsa
// (script "claude" num PATH temporário) que manda eventos pro escritório.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'po-launch-'));
const root = path.join(tmp, 'projetos'); fs.mkdirSync(path.join(root, 'app'), { recursive: true });
const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
const marker = path.join(tmp, 'ran.txt');
fs.writeFileSync(path.join(bin, 'claude'), `#!/usr/bin/env node
const fs = require('fs');
fs.writeFileSync(${JSON.stringify(marker)}, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd(), room: process.env.OFFICE_ROOM }));
const post = (kind) => fetch(process.env.OFFICE_URL + '/api/events', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + process.env.OFFICE_TOKEN }, body: JSON.stringify({ provider: 'claude', sessionId: 'fake1', kind }) });
post('sessionStart').then(() => post('toolStart')).then(() => setTimeout(() => {}, 3000));
`, { mode: 0o755 });

const port = 18792, TOKEN = 'launch-token';
let child, out = '';
const api = (p, opt = {}) => fetch(`http://127.0.0.1:${port}${p}`, { ...opt, headers: { authorization: `Bearer ${TOKEN}`, ...(opt.headers || {}) } });
const post = (body) => api('/api/launch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

before(async () => {
  child = spawn('node', ['server/index.js'], { cwd: REPO, env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, OFFICE_TOKEN: TOKEN, PIXEL_OFFICE_DATA: tmp, PORT: String(port), OFFICE_ALLOW_LAUNCH: '1', OFFICE_LAUNCH_ROOT: root } });
  child.stdout.on('data', d => { out += d; });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('servidor não subiu: ' + out)), 5000);
    const tick = setInterval(async () => { try { if ((await api('/healthz')).ok) { clearTimeout(t); clearInterval(tick); resolve(); } } catch {} }, 150);
  });
});
after(() => { child.kill(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('capabilities lista as IAs quando o launch está ligado', async () => {
  const c = await (await api('/api/capabilities')).json();
  assert.equal(c.launch, true);
  assert.ok(c.providers.some(p => p.id === 'claude'));
});

test('lança o agente na pasta certa, com sala, e ele aparece no escritório', async () => {
  const r = await post({ provider: 'claude', dir: 'app', room: 'codigo', prompt: 'corrija o bug' });
  assert.equal(r.status, 200);
  await new Promise(r => setTimeout(r, 1200));
  const ran = JSON.parse(fs.readFileSync(marker, 'utf8'));
  assert.deepEqual(ran.args, ['-p', 'corrija o bug']);
  assert.equal(fs.realpathSync(ran.cwd), fs.realpathSync(path.join(root, 'app')));
  assert.equal(ran.room, 'codigo');
  const st = await (await api('/api/state')).json();
  assert.ok(st.agents.some(a => a.provider === 'claude'), 'agente apareceu');
});

test('rejeita pasta fora da raiz, IA desconhecida, prompt vazio e falta de token', async () => {
  assert.equal((await post({ provider: 'claude', dir: '..', prompt: 'x' })).status, 400);
  assert.equal((await post({ provider: 'claude', dir: '/etc', prompt: 'x' })).status, 400);
  assert.equal((await post({ provider: 'rm', dir: '.', prompt: 'x' })).status, 400);
  assert.equal((await post({ provider: 'claude', dir: '.', prompt: '  ' })).status, 400);
  const r = await fetch(`http://127.0.0.1:${port}/api/launch`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(r.status, 401);
});

test('sem OFFICE_ALLOW_LAUNCH o launch fica desligado', async () => {
  const { launchAgent } = await import('../server/launch.js');
  const old = process.env.OFFICE_ALLOW_LAUNCH; delete process.env.OFFICE_ALLOW_LAUNCH;
  assert.equal(launchAgent({ provider: 'claude', prompt: 'x' }, {}).status, 403);
  if (old) process.env.OFFICE_ALLOW_LAUNCH = old;
});
