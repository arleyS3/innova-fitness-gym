import assert from 'node:assert/strict';
import test from 'node:test';

import { presentarSesionCatalogo } from '../src/features/clases/domain/presentacionCatalogo.ts';

/** Jueves 5 de noviembre de 2026, 18:30 a 19:20 en America/Lima. */
const SESION = {
  id: 'sesion-1',
  claseId: 'clase-1',
  inicio: '2026-11-05T23:30:00.000Z',
  fin: '2026-11-06T00:20:00.000Z',
  cupo: 12,
  clase: {
    id: 'clase-1',
    codigo: 'CROSS',
    nombre: 'Cross Training',
    descripcion: null,
    intensidad: 'alta',
    kcalEstimadas: 450,
  },
};

const DETALLE = { instructor: 'Diego Salazar', sala: 'Sala Funcional' };

test('presenta nombre, horario con duración, coach, sala y calorías', () => {
  const presentacion = presentarSesionCatalogo({
    sesion: SESION,
    detalle: DETALLE,
    reservada: false,
  });

  assert.equal(presentacion.nombre, 'CROSS TRAINING');
  assert.equal(presentacion.horario, '18:30 - 19:20 (50 min)');
  assert.equal(presentacion.coach, 'Coach Diego Salazar');
  assert.equal(presentacion.sala, 'Sala Funcional');
  assert.equal(presentacion.kcal, '450 kcal');
  assert.equal(presentacion.etiquetaIntensidad, 'ALTA INTENSIDAD');
  assert.equal(presentacion.cupos, '12 cupos');
});

test('sin detalle deja coach y sala en null', () => {
  const presentacion = presentarSesionCatalogo({
    sesion: SESION,
    detalle: null,
    reservada: false,
  });

  assert.equal(presentacion.coach, null);
  assert.equal(presentacion.sala, null);
});

test('una clase sin intensidad ni calorías no inventa etiquetas', () => {
  const presentacion = presentarSesionCatalogo({
    sesion: {
      ...SESION,
      clase: { ...SESION.clase, intensidad: null, kcalEstimadas: null },
    },
    detalle: DETALLE,
    reservada: false,
  });

  assert.equal(presentacion.etiquetaIntensidad, null);
  assert.equal(presentacion.kcal, null);
});

test('un cupo se escribe en singular', () => {
  const presentacion = presentarSesionCatalogo({
    sesion: { ...SESION, cupo: 1 },
    detalle: null,
    reservada: false,
  });

  assert.equal(presentacion.cupos, '1 cupo');
});

test('una sesión ya reservada no ofrece reservar de nuevo', () => {
  const presentacion = presentarSesionCatalogo({
    sesion: SESION,
    detalle: DETALLE,
    reservada: true,
  });

  assert.equal(presentacion.reservada, true);
  assert.equal(presentacion.puedeReservar, false);
});
