// Testes do servidor (node:test nativo, zero dependências).
// Estágio 3: + sessão por cookie HttpOnly (POST /api/session).
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(__dirname, '..');

async function spawnServer(port, dataDir) {
  const child = spawn('node', ['server/index.js'], {
    cwd: REPO,
    env: { ...process.env, OFFICE_TOKEN: 'test-token', PIXEL_OFFICE_DATA: dataDir, PORT: String(port) },
  });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('servidor não subiu: ' + out)), 5000);
    const tick = setInterval(async () => {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/api/state?token=test-token`);
        if (r.ok) { clearTimeout(t); clearInterval(tick); resolve(); }
      } catch {}
    }, 200);
  });
  return child;
}

test('URL malformada responde 400 e o servidor continua vivo', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'po-test-'));
  const port = 18781;
  const child = await spawnServer(port, dir);
  try {
    const code = await new Promise((resolve, reject) => {
      const r = http.request({ host: '127.0.0.1', port, path: '/%zz', method: 'GET' }, (res) => resolve(res.statusCode));
      r.on('error', reject);
      r.end();
    });
    assert.equal(code, 400);
    const alive = await fetch(`http://127.0.0.1:${port}/api/state?token=test-token`);
    assert.equal(alive.status, 200);
  } finally {
    child.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('boot com layout.json inválido usa o padrão e avisa no console', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'po-boot-'));
  fs.writeFileSync(path.join(dir, 'layout.json'), JSON.stringify({ objects: [{ type: 'nave', x: 0, y: 2 }] }));
  const port = 18791;
  const child = spawn('node', ['server/index.js'], {
    cwd: REPO,
    env: { ...process.env, OFFICE_TOKEN: 'boot-token', PIXEL_OFFICE_DATA: dir, PORT: String(port) },
  });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  try {
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('servidor não subiu: ' + out)), 5000);
      const tick = setInterval(async () => {
        try {
          const r = await fetch(`http://127.0.0.1:${port}/api/state?token=boot-token`);
          if (r.ok) { clearTimeout(t); clearInterval(tick); resolve(); }
        } catch {}
      }, 200);
    });
    assert.match(out, /layout\.json inválido/);
    const state = await (await fetch(`http://127.0.0.1:${port}/api/state?token=boot-token`)).json();
    assert.equal(state.objects.length, 6); // layout padrão
    assert.equal(state.objects[0].id, 'p1');
  } finally {
    child.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('sessão por cookie', () => {
  let child;
  let dir;
  const port = 18782;
  const base = `http://127.0.0.1:${port}`;
  before(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'po-sess-'));
    child = await spawnServer(port, dir);
  });
  after(() => {
    child.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('POST /api/session cria cookie HttpOnly e o cookie autentica', async () => {
    const r = await fetch(`${base}/api/session`, { method: 'POST', headers: { authorization: 'Bearer test-token' } });
    assert.equal(r.status, 200);
    const setCookie = r.headers.get('set-cookie');
    assert.match(setCookie, /^po_session=[^;]+; HttpOnly; Path=\/; Max-Age=604800; SameSite=Lax$/);
    const cookie = setCookie.split(';')[0];
    const ok = await fetch(`${base}/api/state`, { headers: { cookie } });
    assert.equal(ok.status, 200);
  });

  test('POST /api/session exige Bearer no header (não aceita ?token=)', async () => {
    const r = await fetch(`${base}/api/session?token=test-token`, { method: 'POST' });
    assert.equal(r.status, 401);
    const r2 = await fetch(`${base}/api/state`);
    assert.equal(r2.status, 401);
  });
});
