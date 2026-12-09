// characters.js: poses novas dos bonecos (comemorar, suor, espreguiçar).
// Usa o stub de canvas que grava pixels de verdade num buffer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./query-loader.mjs', import.meta.url);

const { makeCtx, W, H } = await import('./canvas-stub.js');
const { drawSeated } = await import('../docs/office/characters.js');

// paleta sem acessório (boné/fone mudam a contagem de pixels)
const pal = { style: 0, acc: null, h: '#333333', s: '#ffdbac', e: '#111111', m: '#cc4444', w: '#ffffff', c: '#3388ff', a: '#3388ff', d: '#2266cc', p: '#333333', o: '#000000' };

function painted(status, frame = 0) {
  const ctx = makeCtx();
  drawSeated(ctx, 100, 100, pal, { status, frame });
  let n = 0;
  for (let i = 3; i < ctx.buf.length; i += 4) if (ctx.buf[i] > 0) n++;
  return { n, buf: ctx.buf };
}

test('comemorar (done) adiciona faíscas em volta da cabeça', () => {
  assert.ok(painted('cheer').n > painted('idle').n, 'cheer pinta mais pixels que idle');
});

test('erro adiciona a gota de suor', () => {
  assert.ok(painted('error').n > painted('idle').n, 'error pinta mais pixels que idle');
});

test('espreguiçar levanta os braços (desenho diferente do idle)', () => {
  const a = painted('stretch'), b = painted('idle');
  assert.ok(a.buf.some((v, i) => v !== b.buf[i]), 'stretch difere de idle');
});

test('faíscas da comemoração se movem com o frame', () => {
  const a = painted('cheer', 0), b = painted('cheer', 1);
  assert.ok(a.buf.some((v, i) => v !== b.buf[i]), 'frames diferentes animam');
});

test('poses antigas continuam pintando o corpo inteiro', () => {
  const base = painted('idle').n;
  assert.ok(base > 50 * 9, 'corpo pintado'); // ~50px de grade * SCALE^2
  assert.ok(Math.abs(painted('typing').n - base) <= 40, 'typing ~= idle');
  assert.ok(Math.abs(painted('reading').n - base) <= 40, 'reading ~= idle');
});
