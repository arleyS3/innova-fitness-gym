import assert from 'node:assert/strict';
import test from 'node:test';

import {
  filtrarSesionesPorFecha,
  formatearSesionEnLima,
} from '../src/features/clases/domain/filtrarSesionesPorFecha.ts';

function crearSesion(id, inicio, fin = new Date(Date.parse(inicio) + 50 * 60_000).toISOString()) {
  return {
    id,
    claseId: 'clase-1',
    inicio,
    fin,
    cupo: 12,
    clase: {
      id: 'clase-1',
      codigo: 'HIIT',
      nombre: 'HIIT',
      descripcion: null,
    },
  };
}

test('el filtro Hoy usa la fecha de Lima y no la fecha UTC', () => {
  const sesiones = [
    crearSesion('hoy', '2026-11-03T14:30:00.000Z'),
    crearSesion('manana', '2026-11-04T05:30:00.000Z'),
  ];

  assert.deepEqual(
    filtrarSesionesPorFecha(sesiones, 'hoy', new Date('2026-11-03T14:00:00.000Z')).map(
      (sesion) => sesion.id,
    ),
    ['hoy'],
  );
});

test('el filtro Mañana respeta el cambio de día de Lima', () => {
  const sesiones = [
    crearSesion('hoy', '2026-11-03T14:30:00.000Z'),
    crearSesion('manana', '2026-11-04T05:30:00.000Z'),
  ];

  assert.deepEqual(
    filtrarSesionesPorFecha(sesiones, 'manana', new Date('2026-11-03T14:00:00.000Z')).map(
      (sesion) => sesion.id,
    ),
    ['manana'],
  );
});

test('el filtro Mañana cruza correctamente el cambio de mes', () => {
  const sesiones = [
    crearSesion('hoy', '2026-04-30T14:30:00.000Z'),
    crearSesion('manana', '2026-05-01T05:30:00.000Z'),
  ];

  assert.deepEqual(
    filtrarSesionesPorFecha(sesiones, 'manana', new Date('2026-04-30T14:00:00.000Z')).map(
      (sesion) => sesion.id,
    ),
    ['manana'],
  );
});

test('el filtro Mañana cruza correctamente el cambio de año', () => {
  const sesiones = [
    crearSesion('hoy', '2026-12-31T14:30:00.000Z'),
    crearSesion('manana', '2027-01-01T05:30:00.000Z'),
  ];

  assert.deepEqual(
    filtrarSesionesPorFecha(sesiones, 'manana', new Date('2026-12-31T14:00:00.000Z')).map(
      (sesion) => sesion.id,
    ),
    ['manana'],
  );
});

test('el filtro Semana incluye lunes y domingo, y excluye el lunes siguiente', () => {
  const sesiones = [
    crearSesion('lunes', '2026-11-02T15:00:00.000Z'),
    crearSesion('domingo', '2026-11-09T04:59:00.000Z'),
    crearSesion('lunes-siguiente', '2026-11-09T05:01:00.000Z'),
  ];

  assert.deepEqual(
    filtrarSesionesPorFecha(sesiones, 'semana', new Date('2026-11-03T14:00:00.000Z')).map(
      (sesion) => sesion.id,
    ),
    ['lunes', 'domingo'],
  );
});

test('el filtro Semana cruza el cambio de año manteniendo el límite del lunes', () => {
  const sesiones = [
    crearSesion('lunes', '2026-12-28T15:00:00.000Z'),
    crearSesion('domingo', '2027-01-04T04:30:00.000Z'),
    crearSesion('lunes-siguiente', '2027-01-04T05:00:00.000Z'),
  ];

  assert.deepEqual(
    filtrarSesionesPorFecha(sesiones, 'semana', new Date('2026-12-31T14:00:00.000Z')).map(
      (sesion) => sesion.id,
    ),
    ['lunes', 'domingo'],
  );
});

test('el formato de sesión usa hora Lima y deriva la duración de inicio y fin', () => {
  assert.deepEqual(formatearSesionEnLima('2026-11-03T14:00:00.000Z', '2026-11-03T14:50:00.000Z'), {
    fecha: 'Martes, 3 de noviembre',
    horario: '09:00 – 09:50',
    duracionMinutos: 50,
  });
});
