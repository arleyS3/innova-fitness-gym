import assert from 'node:assert/strict';
import test from 'node:test';

import { calcularDestinoInicial } from '../src/features/administracion/domain/destinoInicial.ts';

test('la administración entra al panel desde web', () => {
  assert.equal(calcularDestinoInicial('web', ['admin']), '/administracion/clases');
});

test('recepción entra a las pestañas desde web', () => {
  assert.equal(calcularDestinoInicial('web', ['staff']), '/(socio)/(tabs)');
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
