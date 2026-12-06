// Testes do servidor (node:test nativo, zero dependências).
// Cobre sanitizeRooms/sanitizeObjects, applyEvent (via HTTP), authed
// (Bearer, ?token= e cookie de sessão) e o boot com layout.json inválido.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(__dirname, '..');

const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'po-test-'));
process.env.PIXEL_OFFICE_DATA = DATA_DIR;
process.env.OFFICE_TOKEN = 'test-token';
const mod = await import('../server/index.js');
const { sanitizeRooms, sanitizeObjects, applyEvent, authed, createSession, server } = mod;

let base = '';
before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
});

const req = (headers, url) => ({ headers: headers || {}, url: url || '/api/state' });

// ---- sanitizeRooms ---------------------------------------------------------
test('sanitizeRooms aceita salas válidas', () => {
  const out = sanitizeRooms([
    { id: 'codigo', name: 'Código', color: '#40618a' },
    { id: 'jogos', name: 'Jogos', color: '#6a4a8a', kind: 'games' },
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[1].kind, 'games');
});

test('sanitizeRooms rejeita lista vazia, mais de 4 e id duplicado', () => {
  assert.equal(sanitizeRooms([]), null);
  assert.equal(sanitizeRooms([1, 2, 3, 4, 5].map((i) => ({ id: 's' + i }))), null);
  assert.equal(sanitizeRooms([{ id: 'a' }, { id: 'a' }]), null);
});

test('sanitizeRooms normaliza id e usa cor padrão quando a cor é inválida', () => {
  const out = sanitizeRooms([{ id: 'Minha Sala!', color: 'banana' }]);
  assert.equal(out[0].id, 'minha-sala');
  assert.match(out[0].color, /^#[0-9a-f]{6}$/);
});

test('sanitizeRooms só aceita uma sala de jogos', () => {
  const out = sanitizeRooms([
    { id: 'j1', kind: 'games' },
    { id: 'j2', kind: 'games' },
  ]);
  assert.equal(out[0].kind, 'games');
  assert.equal(out[1].kind, undefined);
});

// ---- sanitizeObjects -------------------------------------------------------
test('sanitizeObjects aceita objetos válidos e arredonda a posição', () => {
  const out = sanitizeObjects([{ id: 'p1', type: 'plant', x: 1.4, y: 2.6 }]);
  assert.deepEqual(out, [{ id: 'p1', type: 'plant', x: 1, y: 3 }]);
});

test('sanitizeObjects rejeita tipo desconhecido, fora do mapa e mais de 100', () => {
  assert.equal(sanitizeObjects([{ type: 'nave-espacial', x: 0, y: 2 }]), null);
  assert.equal(sanitizeObjects([{ type: 'plant', x: 99, y: 2 }]), null);
  assert.equal(sanitizeObjects([{ type: 'plant', x: 1, y: 1 }]), null); // y < 2
  assert.equal(sanitizeObjects(Array.from({ length: 101 }, () => ({ type: 'plant', x: 1, y: 2 }))), null);
});

// ---- applyEvent ------------------------------------------------------------
test('applyEvent cria agente no sessionStart e ignora evento desconhecido', () => {
  assert.equal(applyEvent({ provider: 'claude', sessionId: 's1', kind: 'sessionStart', label: 'Claude' }), true);
  assert.equal(applyEvent({ provider: 'claude', sessionId: 's1', kind: 'toolStart', tool: 'Write', category: 'write' }), true);
  assert.equal(applyEvent({ provider: 'claude', sessionId: 's1', kind: 'nao-existe' }), false);
  assert.equal(applyEvent({ provider: 'claude', sessionId: 'fantasma', kind: 'toolStart' }), false);
  assert.equal(applyEvent({ provider: 'claude', sessionId: 's1', kind: 'sessionEnd' }), true);
});

test('applyEvent limita o balão say a 120 caracteres', async () => {
  applyEvent({ provider: 'claude', sessionId: 's2', kind: 'sessionStart' });
  applyEvent({ provider: 'claude', sessionId: 's2', kind: 'say', message: 'x'.repeat(500) });
  const state = await (await fetch(`${base}/api/state?token=test-token`)).json();
  const a = state.agents.find((x) => x.id === 'claude:s2');
  assert.equal(a.say.length, 120);
  applyEvent({ provider: 'claude', sessionId: 's2', kind: 'sessionEnd' });
});

// ---- authed ----------------------------------------------------------------
test('authed aceita Bearer, ?token= e cookie de sessão; rejeita o resto', () => {
  assert.equal(authed(req({ authorization: 'Bearer test-token' })), true);
  assert.equal(authed(req({ authorization: 'Bearer errado' })), false);
  assert.equal(authed(req({}, '/api/state?token=test-token')), true);
  assert.equal(authed(req({}, '/api/state?token=errado')), false);
  assert.equal(authed(req({})), false);
  const sid = createSession();
  assert.equal(authed(req({ cookie: `po_session=${sid}` })), true);
  assert.equal(authed(req({ cookie: 'po_session=inexistente' })), false);
});

// ---- HTTP: sessão e robustez -----------------------------------------------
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

test('URL malformada responde 400 e o servidor continua vivo', async () => {
  const code = await new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port: server.address().port, path: '/%zz', method: 'GET' }, (res) => resolve(res.statusCode));
    r.on('error', reject);
    r.end();
  });
  assert.equal(code, 400);
  const alive = await fetch(`${base}/api/state?token=test-token`);
  assert.equal(alive.status, 200);
});

// ---- boot com layout inválido ----------------------------------------------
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
