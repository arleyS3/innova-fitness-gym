import assert from 'node:assert/strict';
import test from 'node:test';

import {
  calcularRachaSemanas,
  contarAsistenciasDelMes,
  contarReservasDeLaSemana,
  formatearDiaYHora,
  seleccionarProximaClase,
} from '../src/features/inicio/domain/resumenInicio.ts';

/** Miércoles 4 de noviembre de 2026, 10:36 en America/Lima. */
const AHORA = new Date('2026-11-04T15:36:00.000Z');

function asistencia(inicio) {
  return { inicio, registradaEn: inicio };
}

function reserva({ inicio, estado = 'reservada' }) {
  return { sesionId: `sesion-${inicio}`, estado, inicio, nombreClase: 'Cross Training' };
}

test('cuenta solo las asistencias del mes en curso en America/Lima', () => {
  const asistencias = [
    asistencia('2026-11-03T23:00:00.000Z'),
    asistencia('2026-11-01T19:00:00.000Z'),
    asistencia('2026-10-31T18:00:00.000Z'),
    asistencia('2026-10-28T23:30:00.000Z'),
  ];

  assert.equal(contarAsistenciasDelMes(asistencias, AHORA), 2);
  assert.equal(contarAsistenciasDelMes([], AHORA), 0);
});

test('cuenta el 1 de noviembre a las 00:00 de Lima y descarta el 31 de octubre a las 23:59', () => {
  const asistencias = [
    asistencia('2026-11-01T05:00:00.000Z'),
    asistencia('2026-11-01T04:59:00.000Z'),
  ];

  assert.equal(contarAsistenciasDelMes(asistencias, AHORA), 1);
});

test('la racha cuenta semanas consecutivas y corta en el primer hueco', () => {
  const asistencias = [
    asistencia('2026-11-03T23:00:00.000Z'),
    asistencia('2026-10-28T23:30:00.000Z'),
    asistencia('2026-10-21T23:30:00.000Z'),
    asistencia('2026-10-07T23:30:00.000Z'),
  ];

  assert.equal(calcularRachaSemanas(asistencias, AHORA), 3);
});

test('sin asistencias en la semana en curso la racha se sostiene desde la anterior', () => {
  const asistencias = [
    asistencia('2026-10-28T23:30:00.000Z'),
    asistencia('2026-10-21T23:30:00.000Z'),
  ];

  assert.equal(calcularRachaSemanas(asistencias, AHORA), 2);
  assert.equal(calcularRachaSemanas([], AHORA), 0);
});

test('la racha se corta cuando falta la semana anterior completa', () => {
  const asistencias = [
    asistencia('2026-11-03T23:00:00.000Z'),
    asistencia('2026-10-14T23:30:00.000Z'),
  ];

  assert.equal(calcularRachaSemanas(asistencias, AHORA), 1);
});

test('cuenta solo las reservas vigentes dentro de la semana en curso', () => {
  const reservas = [
    reserva({ inicio: '2026-11-05T23:30:00.000Z' }),
    reserva({ inicio: '2026-11-06T23:30:00.000Z' }),
    reserva({ inicio: '2026-11-06T23:30:00.000Z', estado: 'cancelada_temprana' }),
    reserva({ inicio: '2026-10-30T23:30:00.000Z' }),
    reserva({ inicio: '2026-11-10T23:30:00.000Z' }),
  ];

  assert.equal(contarReservasDeLaSemana(reservas, AHORA), 2);
});

test('elige la reserva futura más cercana y descarta canceladas y sesiones ya iniciadas', () => {
  const reservas = [
    reserva({ inicio: '2026-11-06T23:30:00.000Z' }),
    reserva({ inicio: '2026-11-04T14:00:00.000Z' }),
    reserva({ inicio: '2026-11-05T23:30:00.000Z' }),
    reserva({ inicio: '2026-11-05T22:00:00.000Z', estado: 'cancelada_tardia' }),
  ];

  assert.equal(seleccionarProximaClase(reservas, AHORA)?.inicio, '2026-11-05T23:30:00.000Z');
  assert.equal(seleccionarProximaClase([], AHORA), null);
});

test('formatea día y hora de la sesión en America/Lima', () => {
  assert.deepEqual(formatearDiaYHora('2026-11-05T23:30:00.000Z'), { dia: 'JUE', hora: '18:30' });
  assert.throws(() => formatearDiaYHora('no-es-fecha'), RangeError);
});
