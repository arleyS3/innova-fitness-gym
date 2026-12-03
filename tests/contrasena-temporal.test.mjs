import assert from 'node:assert/strict';
import test from 'node:test';

import { generarContrasenaTemporal } from '../src/features/administracion/domain/contrasenaTemporal.ts';

test('la contraseña temporal tiene dieciséis caracteres', () => {
  assert.equal(generarContrasenaTemporal().length, 16);
});

test('siempre trae al menos una letra y un dígito', () => {
  for (let intento = 0; intento < 50; intento += 1) {
    const clave = generarContrasenaTemporal();

    assert.match(clave, /[A-Za-z]/, `sin letra: ${clave}`);
    assert.match(clave, /\d/, `sin dígito: ${clave}`);
  }
});

test('dos llamadas no repiten la misma contraseña', () => {
  assert.notEqual(generarContrasenaTemporal(), generarContrasenaTemporal());
});

test('no incluye espacios', () => {
  assert.doesNotMatch(generarContrasenaTemporal(), /\s/);
});

test('evita los caracteres que se confunden al dictarlos', () => {
  for (let intento = 0; intento < 50; intento += 1) {
    assert.doesNotMatch(generarContrasenaTemporal(), /[0O1lI]/);
  }
});
