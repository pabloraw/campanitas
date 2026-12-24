import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESCENA, posicionPastor } from './escena.ts';
import { motivoVigente } from './textos.ts';

test('el motivo del resumen deja de valer si la corrección lo deshace', () => {
  assert.equal(motivoVigente('meta', 31, 31, 3), 'meta');
  assert.equal(motivoVigente('meta', 30, 31, 3), null);
  assert.equal(motivoVigente('mazo', 8, 31, 0), 'mazo');
  assert.equal(motivoVigente('mazo', 7, 31, 1), null);
  assert.equal(motivoVigente('tiempo', 0, 31, 5), 'tiempo');
});

test('solo quien llega a la meta recorre el último tramo', () => {
  for (const e of ['estrella', 'hoguera'] as const) {
    const fin = ESCENA.caminos[e].at(-1)!;
    const salida = ESCENA.caminos[e][0]!;
    const casi = posicionPastor(e, 90, 91);
    assert.ok(Math.abs(casi.x - salida.x) < Math.abs(fin.x - salida.x) * 0.75, 'con uno de menos aún le falta');
    assert.deepEqual(posicionPastor(e, 91, 91), ESCENA.llegada[e]);
  }
});
