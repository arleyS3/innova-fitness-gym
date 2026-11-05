import assert from 'node:assert/strict';
import test from 'node:test';

import {
  fechasDeRepeticion,
  validarSesion,
} from '../src/features/administracion/domain/agenda.ts';

const LUNES = new Date(2026, 10, 2, 18, 30);

test('sin días elegidos crea una sola sesión', () => {
  const fechas = fechasDeRepeticion(LUNES, [], new Date(2026, 11, 31));
  assert.equal(fechas.length, 1);
  assert.equal(fechas[0].getTime(), LUNES.getTime());
});

test('repite en los días elegidos hasta el corte, inclusive', () => {
  // Lunes 2, miércoles 4 y lunes 9 de noviembre de 2026.
  const fechas = fechasDeRepeticion(LUNES, [1, 3], new Date(2026, 10, 9));

  assert.deepEqual(
    fechas.map((fecha) => fecha.getDate()),
    [2, 4, 9]
  );
});

test('un corte anterior al inicio no genera nada', () => {
  const fechas = fechasDeRepeticion(LUNES, [1, 3], new Date(2026, 9, 1));
  assert.deepEqual(fechas, []);
});

test('la serie se corta en sesenta sesiones', () => {
  const fechas = fechasDeRepeticion(LUNES, [1, 2, 3, 4, 5, 6, 0], new Date(2027, 11, 31));
  assert.equal(fechas.length, 60);
});

test('valida los campos obligatorios de una sesión', () => {
  const resultado = validarSesion({
    claseId: '',
    instructorId: '',
    sala: '',
    cupo: '0',
    fecha: '',
    hora: '',
    duracionMinutos: '0',
    dias: [],
    hasta: '',
  });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.claseId);
  assert.ok(resultado.errores.instructorId);
  assert.ok(resultado.errores.cupo);
  assert.ok(resultado.errores.fecha);
  assert.ok(resultado.errores.hora);
  assert.ok(resultado.errores.duracionMinutos);
});

test('acepta una sesión completa con repetición', () => {
  const resultado = validarSesion({
    claseId: 'clase-1',
    instructorId: 'coach-1',
    sala: ' Sala A ',
    cupo: '18',
    fecha: '2099-01-05',
    hora: '18:30',
    duracionMinutos: '60',
    dias: [1, 3],
    hasta: '2099-01-31',
  });

  assert.equal(resultado.valido, true);
  assert.deepEqual(resultado.errores, {});
  assert.equal(resultado.valor.sala, 'Sala A');
  assert.equal(resultado.valor.cupo, 18);
  assert.deepEqual(resultado.valor.dias, [1, 3]);
});

test('rechaza un corte anterior a la fecha inicial', () => {
  const resultado = validarSesion({
    claseId: 'clase-1',
    instructorId: 'coach-1',
    sala: '',
    cupo: '18',
    fecha: '2099-01-10',
    hora: '18:30',
    duracionMinutos: '60',
    dias: [1],
    hasta: '2099-01-01',
  });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.hasta);
});
