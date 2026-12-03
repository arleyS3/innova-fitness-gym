import assert from 'node:assert/strict';
import test from 'node:test';

import { sesionesPrevistas } from '../src/features/administracion/domain/agenda.ts';

/**
 * El corte de la serie en la vista previa.
 *
 * El control de fecha entrega el día elegido como ISO corto (`AAAA-MM-DD`), que `Date` lee como
 * la medianoche UTC de ese día: en Lima —UTC-5— ese instante todavía es el día anterior, así que
 * la vista previa cortaba la serie un día antes de lo que guarda el alta. Guardar interpreta el
 * corte con la hora de la sesión, es decir, como el día del calendario. Estas pruebas fijan que
 * la vista previa lea el corte igual que el guardado.
 */

/** Lunes 6 de enero de 2031, 18:30: la primera sesión de la serie. */
const INICIO = '2031-01-06T18:30:00';

/** El corte cae lunes: el mismo día de la semana que la serie, dos semanas después. */
const CORTE = '2031-01-13';

/**
 * Día del mes local de un inicio previsto.
 *
 * @param inicio - Inicio en ISO tal como lo devuelve la vista previa.
 * @returns El día del mes en la zona del equipo.
 */
const diaLocal = (inicio) => new Date(inicio).getDate();

test('el día del corte se guarda y la vista previa lo cuenta', () => {
  // Guardar interpreta el corte con la hora de la sesión (`2031-01-13T18:30:00`, hora local), así
  // que el lunes 13 entra en la serie: son el 6 y el 13.
  const previstas = sesionesPrevistas(INICIO, [1], CORTE);

  assert.equal(
    previstas.length,
    2,
    `la vista previa cortó la serie antes del día del corte: ${previstas.join(' | ')}`,
  );
  assert.deepEqual(previstas.map(diaLocal), [6, 13]);
});

test('un corte lunes en la previa se lee como el mismo lunes que se guarda', () => {
  // La medianoche UTC del 13 en Lima es el 12 a las 19:00: leer el corte corto con `Date` a secas
  // adelanta un día y deja la última sesión fuera de la cuenta.
  assert.equal(new Date(CORTE).getDate(), 12, 'la prueba necesita la trampa de la medianoche UTC');

  const [inicial, ultima] = sesionesPrevistas(INICIO, [1], CORTE);

  assert.equal(diaLocal(inicial), 6, 'la vista previa movió la sesión inicial');
  assert.equal(diaLocal(ultima), 13, 'la vista previa se quedó con el día anterior al corte');
  assert.equal(new Date(ultima).getHours(), 18, 'la última sesión perdió la hora del alta');
  assert.equal(new Date(ultima).getMinutes(), 30, 'la última sesión perdió los minutos del alta');
});

test('el corte con hora se sigue leyendo como antes', () => {
  // El corte completo (`AAAA-MM-DDTHH:MM:SS`) ya viene en hora local: no cambia con la lectura
  // del día corto.
  const previstas = sesionesPrevistas('2026-11-25T07:00:00', [3, 4], '2026-12-02T07:00:00');

  assert.deepEqual(previstas.map(diaLocal), [25, 26, 2]);
});

test('un día que no existe no inventa sesiones', () => {
  assert.deepEqual(sesionesPrevistas(INICIO, [1], '2031-02-30'), []);
});

test('un corte anterior al inicio no ofrece sesiones', () => {
  assert.deepEqual(sesionesPrevistas(INICIO, [1], '2030-12-30'), []);
});
