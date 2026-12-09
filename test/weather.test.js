// weather na janela: o clima muda o que se vê pelas janelas (stub de canvas).
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./query-loader.mjs', import.meta.url);

const { makeCtx } = await import('./canvas-stub.js');
const { drawWall } = await import('../docs/office/environment.js');

function wall(weather, t = 0, night = 0) {
  const ctx = makeCtx();
  drawWall(ctx, night, null, t, weather);
  return ctx.buf;
}
function diff(a, b) { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; }

test('sem clima a parede fica exatamente como antes', () => {
  assert.equal(diff(wall(null, 1000), wall(undefined, 1000)), 0);
});

test('chuva desenha e as gotas caem com o tempo', () => {
  assert.ok(diff(wall('chuva', 0), wall(null, 0)) > 0, 'chuva muda a janela');
  assert.ok(diff(wall('chuva', 0), wall('chuva', 400)) > 0, 'gotas se movem');
});

test('nublado, neve e tempestade mudam a janela', () => {
  for (const w of ['nublado', 'neve', 'tempestade']) {
    assert.ok(diff(wall(w, 500), wall(null, 500)) > 0, w);
  }
});

test('relâmpago pisca ao longo do ciclo', () => {
  assert.ok(diff(wall('tempestade', 0), wall('tempestade', 3000)) > 0);
});
