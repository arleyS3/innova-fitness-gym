import assert from 'node:assert/strict';
import test from 'node:test';

import { calcularDestinoInicial } from '../src/features/administracion/domain/destinoInicial.ts';

test('la administración entra a Hoy desde web', () => {
  assert.equal(calcularDestinoInicial('web', ['admin']), '/administracion/hoy');
});

test('recepción entra a Hoy desde web', () => {
  assert.equal(calcularDestinoInicial('web', ['staff']), '/administracion/hoy');
});

test('una cuenta con los dos roles de personal entra a Hoy desde web', () => {
  assert.equal(calcularDestinoInicial('web', ['admin', 'staff']), '/administracion/hoy');
});

test('un coach entra a su clase desde web', () => {
  assert.equal(calcularDestinoInicial('web', ['coach']), '/mi-clase');
});

test('recepción entra al escaneo desde el teléfono', () => {
  assert.equal(calcularDestinoInicial('ios', ['staff']), '/recepcion');
  assert.equal(calcularDestinoInicial('android', ['admin']), '/recepcion');
});

test('un coach entra a su clase desde el teléfono', () => {
  assert.equal(calcularDestinoInicial('ios', ['coach']), '/mi-clase');
  assert.equal(calcularDestinoInicial('android', ['coach']), '/mi-clase');
});

test('una cuenta sin roles entra a la app del socio', () => {
  assert.equal(calcularDestinoInicial('web', []), '/(socio)/(tabs)');
  assert.equal(calcularDestinoInicial('android', []), '/(socio)/(tabs)');
});
