import assert from 'node:assert/strict';
import test from 'node:test';

import {
  kcalPorIntensidad,
  validarClase,
} from '../src/features/administracion/domain/validacionClase.ts';

test('deriva el código del nombre cuando no se escribe', () => {
  const resultado = validarClase({ nombre: 'Cross funcional', intensidad: 'alta' });

  assert.equal(resultado.valido, true);
  assert.equal(resultado.valor.codigo, 'CROSS-FUNCIONAL');
});

test('conserva el código existente al editar aunque el nombre cambie', () => {
  const resultado = validarClase({
    codigo: 'CROSS',
    nombre: 'Cross funcional avanzado',
    intensidad: 'alta',
  });

  assert.equal(resultado.valor.codigo, 'CROSS');
});

test('el nombre tiene que generar un código válido', () => {
  const resultado = validarClase({ nombre: '!!', intensidad: 'alta' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.nombre);
});

test('las calorías salen de la intensidad cuando no se escriben', () => {
  assert.equal(kcalPorIntensidad('baja'), 250);
  assert.equal(kcalPorIntensidad('media'), 350);
  assert.equal(kcalPorIntensidad('alta'), 450);
  assert.equal(kcalPorIntensidad(''), null);

  const resultado = validarClase({ nombre: 'HIIT', intensidad: 'alta' });

  assert.equal(resultado.valor.kcalEstimadas, 450);
});

test('respeta las calorías escritas a mano', () => {
  const resultado = validarClase({
    nombre: 'Spinning',
    intensidad: 'media',
    kcalEstimadas: '600',
  });

  assert.equal(resultado.valor.kcalEstimadas, 600);
});

test('sin intensidad no inventa calorías', () => {
  const resultado = validarClase({ nombre: 'Movilidad' });

  assert.equal(resultado.valor.kcalEstimadas, null);
});
