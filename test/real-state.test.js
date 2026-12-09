// Regressão: no uso real (servidor) o estado NÃO traz leisureMs, como a demo traz.
// Um import faltando em office.js derrubava o desenho de todos os bonecos assim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawOffice, agentPositions } from '../docs/office.js';
import { makeCtx } from './canvas-stub.js';

const rooms = [{ id: 'geral', name: 'Geral', color: '#5a6b8a' }, { id: 'jogos', name: 'Jogos', color: '#6a4a8a', kind: 'games' }];
const agent = (id, status) => ({ id, provider: 'claude', label: id, status, statusSince: 1, tool: '', file: '', room: 'geral', desk: 0, born: 1, lastEvent: 1, doneUntil: 0, stats: {} });

for (const status of ['walk', 'typing', 'reading', 'running', 'waiting', 'done', 'idle']) {
  test(`estado real (sem leisureMs) desenha agente em "${status}"`, () => {
    const state = { agents: [{ ...agent('a1', status), walkStart: 0 }], rooms, objects: [] };
    const pos = agentPositions(state, 5000);
    assert.equal(pos.size, 1);
    assert.doesNotThrow(() => drawOffice(makeCtx(), state, 5000));
  });
}
