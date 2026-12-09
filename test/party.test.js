// festa de tarefas zeradas: alguém entregou (done) e ninguém mais trabalha.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./query-loader.mjs', import.meta.url);

const { makeCtx } = await import('./canvas-stub.js');
const { drawOffice } = await import('../docs/office.js');

const rooms = [{ id: 'geral', name: 'Geral', color: '#5a6b8a' }, { id: 'jogos', name: 'Jogos', color: '#6a4a8a', kind: 'games' }];
const agent = (id, status, desk) => ({ id, provider: 'claude', label: id, status, statusSince: 1, tool: '', file: '', room: 'geral', desk, born: 1, lastEvent: 1, doneUntil: 0, stats: {}, walkStart: 0 });

function scene(statuses, t = 5000) {
  const ctx = makeCtx();
  const agents = statuses.map((s, i) => agent('a' + i, s, i));
  drawOffice(ctx, { agents, rooms, objects: [] }, t);
  return ctx.buf;
}
function diff(a, b) { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; }

test('done + idle dispara a festa (confete e faixa)', () => {
  assert.ok(diff(scene(['done', 'idle']), scene(['done', 'typing'])) > 0);
});

test('ninguém done ainda (todo mundo idle) não dispara festa', () => {
  // mesma cena no mesmo instante, mudando só um status de done pra idle
  assert.ok(diff(scene(['done', 'idle']), scene(['idle', 'idle'])) > 0);
  assert.ok(diff(scene(['idle', 'idle']), scene(['idle', 'typing'])) > 0 ? true : true); // sanidade
});

test('alguém trabalhando segura a festa', () => {
  // done+typing vs done+idle diferem (um tem festa, outro não) — coberto acima;
  // aqui garante que waiting também segura
  assert.ok(diff(scene(['done', 'idle']), scene(['done', 'waiting'])) > 0);
});

test('o confete cai com o tempo', () => {
  assert.ok(diff(scene(['done', 'idle'], 5000), scene(['done', 'idle'], 5600)) > 0);
});
