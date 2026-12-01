import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  documentoCsv,
  escaparCampoCsv,
  numeroCsv,
  SEPARADOR_CSV,
} from '../src/features/administracion/domain/csv.ts';
import {
  cobrosACsv,
  COLUMNAS_COBROS,
  fechaCobroCsv,
  nombreArchivoCobros,
} from '../src/features/administracion/domain/cobrosExportables.ts';

const COBRO = {
  socio: 'Ana Pérez',
  plan: 'Plan Full',
  monto: 150,
  metodo: 'efectivo',
  fecha: '2026-11-03T14:30:00.000Z',
  estado: 'confirmado',
};

test('el CSV abre con el encabezado de las seis columnas del detalle', () => {
  assert.equal(SEPARADOR_CSV, ';');
  assert.deepEqual([...COLUMNAS_COBROS], ['Socio', 'Plan', 'Monto', 'Método', 'Fecha', 'Estado']);
  assert.equal(cobrosACsv([COBRO]).split('\r\n')[0], 'Socio;Plan;Monto;Método;Fecha;Estado');
});

test('el CSV escribe una fila por cobro con la fecha de Lima y el monto con coma decimal', () => {
  const filas = cobrosACsv([COBRO]).split('\r\n');

  assert.equal(filas[1], 'Ana Pérez;Plan Full;150,00;Efectivo;03/11/2026 09:30;Confirmado');
});

test('el monto usa coma decimal y dos decimales', () => {
  assert.equal(numeroCsv(150), '150,00');
  assert.equal(numeroCsv(120.5), '120,50');
  assert.equal(numeroCsv(0), '0,00');
});

test('el campo se escapa cuando trae punto y coma, comillas o saltos de línea', () => {
  assert.equal(escaparCampoCsv('Pérez; Ana'), '"Pérez; Ana"');
  assert.equal(escaparCampoCsv('Plan "Full"'), '"Plan ""Full"""');
  assert.equal(escaparCampoCsv('dos\nlíneas'), '"dos\nlíneas"');
  assert.equal(escaparCampoCsv('Ana Pérez'), 'Ana Pérez');
});

test('un socio con punto y coma en el nombre no corre las columnas', () => {
  const fila = cobrosACsv([{ ...COBRO, socio: 'Pérez; Ana' }]).split('\r\n')[1];

  assert.equal(fila, '"Pérez; Ana";Plan Full;150,00;Efectivo;03/11/2026 09:30;Confirmado');
});

test('cada fila termina en salto de línea y sin cobros queda solo el encabezado', () => {
  assert.equal(documentoCsv([['a', 'b']]), 'a;b\r\n');
  assert.ok(cobrosACsv([COBRO]).endsWith('\r\n'));
  assert.equal(cobrosACsv([]), 'Socio;Plan;Monto;Método;Fecha;Estado\r\n');
});

test('el nombre del archivo lleva el mes elegido', () => {
  assert.equal(nombreArchivoCobros('2026-11-01'), 'cobros-2026-11.csv');
  assert.equal(nombreArchivoCobros('2027-01-01'), 'cobros-2027-01.csv');
});

test('la fecha del cobro se lee en la zona horaria del gimnasio', () => {
  assert.equal(fechaCobroCsv('2026-11-03T14:30:00.000Z'), '03/11/2026 09:30');
  assert.equal(fechaCobroCsv('2026-12-31T03:05:00.000Z'), '30/12/2026 22:05');
});

const SQL = readFileSync('supabase/migrations/20261201000002_exportar_cobros.sql', 'utf8');

test('la lectura del detalle exige exportar_reportes con su mensaje', () => {
  assert.match(SQL, /if not public\.tiene_permiso\('exportar_reportes'\) then/);
  assert.match(
    SQL,
    /raise insufficient_privilege using message = 'Permiso para exportar reportes requerido'/,
  );
});

test('la función es de solo lectura y queda reservada a las cuentas autenticadas', () => {
  assert.match(SQL, /security definer/);
  assert.match(SQL, /stable/);
  assert.match(SQL, /set search_path = ''/);
  assert.match(SQL, /revoke all on function public\.detalle_cobros_mes\(date\) from public, anon/);
  assert.match(
    SQL,
    /grant execute on function public\.detalle_cobros_mes\(date\) to authenticated/,
  );
});
