import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ESPERA_MAXIMA_MS,
  demoraReevaluacion,
  resolverEscaner,
} from '../src/features/mi-clase/domain/horarioEscaner.ts';

/**
 * Horario del escáner del coach.
 *
 * El coach no puede marcar asistencia antes de que empiece su clase, y el escáner se habilita
 * solo cuando llega la hora: no hay corte superior, una clase ya terminada se sigue escaneando
 * mientras la pantalla esté abierta. La decisión es pura para poder probarla sin cámara ni reloj
 * real; el servidor la vuelve a decidir con su propio reloj.
 */

/** Sesión del coach que empieza a las 18:00 de Lima (23:00 UTC) y dura una hora. */
const SESION = {
  id: 'sesion-1',
  inicio: '2026-12-03T23:00:00.000Z',
  fin: '2026-12-04T00:00:00.000Z',
  cupo: 18,
  sala: 'Sala A',
  claseNombre: 'Spinning',
};

test('antes del inicio la pantalla no habilita el escáner y sabe cuánto falta', () => {
  assert.deepEqual(resolverEscaner(SESION, new Date('2026-12-03T22:50:00.000Z')), {
    tipo: 'por_comenzar',
    esperaMs: 10 * 60_000,
  });
});

test('a la hora exacta de inicio el escáner queda habilitado', () => {
  assert.deepEqual(resolverEscaner(SESION, new Date('2026-12-03T23:00:00.000Z')), {
    tipo: 'abierto',
  });
});

test('en el medio de la clase el escáner sigue habilitado', () => {
  assert.deepEqual(resolverEscaner(SESION, new Date('2026-12-03T23:25:00.000Z')), {
    tipo: 'abierto',
  });
});

test('después de que termina la clase el escáner sigue habilitado: no hay corte superior', () => {
  assert.deepEqual(resolverEscaner(SESION, new Date('2026-12-04T03:00:00.000Z')), {
    tipo: 'abierto',
  });
  assert.deepEqual(resolverEscaner(SESION, new Date('2026-12-10T23:00:00.000Z')), {
    tipo: 'abierto',
  });
});

test('sin sesión elegida no hay escáner', () => {
  assert.deepEqual(resolverEscaner(null, new Date('2026-12-03T23:25:00.000Z')), {
    tipo: 'sin_sesion',
  });
});

test('la reevaluación espera justo hasta el inicio y respeta el máximo de un temporizador', () => {
  assert.equal(demoraReevaluacion(10 * 60_000), 10 * 60_000 + 1);
  assert.equal(demoraReevaluacion(0), 1);
  // Una clase a 40 días queda fuera del máximo de `setTimeout`: se reevalúa al volver a la app.
  assert.equal(demoraReevaluacion(40 * 24 * 60 * 60_000), ESPERA_MAXIMA_MS);
  assert.equal(ESPERA_MAXIMA_MS, 2_147_483_647);
});
