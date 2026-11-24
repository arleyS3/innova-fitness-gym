import assert from 'node:assert/strict';
import test from 'node:test';

import { sesionesPrevistas } from '../src/features/administracion/domain/agenda.ts';

test('cuenta las sesiones que se van a crear con sus días', () => {
  const previstas = sesionesPrevistas('2026-11-25T07:00:00', [3, 4], '2026-12-02T07:00:00');

  assert.equal(previstas.length, 3);
  assert.equal(new Date(previstas[0]).getDate(), 25);
  assert.equal(new Date(previstas[1]).getDate(), 26);
  assert.equal(new Date(previstas[2]).getDate(), 2);
});

test('sin días elegidos se crea una sola sesión, como dice el formulario', () => {
  const previstas = sesionesPrevistas('2026-11-25T07:00:00', [], '2026-12-02T07:00:00');

  assert.equal(previstas.length, 1);
  assert.equal(new Date(previstas[0]).getDate(), 25);
});

test('con fechas inválidas no ofrece una vista previa', () => {
  assert.deepEqual(sesionesPrevistas('', [3], '2026-12-02T07:00:00'), []);
  assert.deepEqual(sesionesPrevistas('2026-11-25T07:00:00', [3], ''), []);
});
