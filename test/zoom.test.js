// zoom.js: escolha e ciclo dos modos do palco rolável (parte pura, sem DOM).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickMode, nextMode, MODES } from '../docs/zoom.js';

test('pickMode: a escolha salva vence o automático', () => {
  assert.equal(pickMode('fit', 390, 844), 'fit');
  assert.equal(pickMode('big', 390, 844), 'big');
  assert.equal(pickMode('max', 1200, 800), 'max');
});

test('pickMode: celular em pé começa em big; desktop e celular deitado em fit', () => {
  assert.equal(pickMode(null, 390, 844), 'big'); // iPhone em pé
  assert.equal(pickMode('', 390, 844), 'big');
  assert.equal(pickMode(null, 844, 390), 'fit'); // deitado
  assert.equal(pickMode(null, 1200, 800), 'fit'); // desktop
});

test('nextMode cicla fit → big → max → fit', () => {
  assert.equal(nextMode('fit'), 'big');
  assert.equal(nextMode('big'), 'max');
  assert.equal(nextMode('max'), 'fit');
  assert.equal(nextMode('???'), 'fit'); // valor inválido volta pro começo
  assert.deepEqual(MODES, ['fit', 'big', 'max']);
});
