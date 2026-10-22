import assert from 'node:assert/strict';
import test from 'node:test';

import { esquemaCredencialesInicioSesion } from '../src/features/autenticacion/domain/credencialesInicioSesion.ts';

test('acepta correo y contraseña válidos', () => {
  const resultado = esquemaCredencialesInicioSesion.safeParse({
    correo: 'persona@example.com',
    contrasena: 'Clave segura',
  });

  assert.equal(resultado.success, true);
});

test('normaliza espacios al inicio y al final del correo', () => {
  const resultado = esquemaCredencialesInicioSesion.safeParse({
    correo: '  persona@example.com  ',
    contrasena: 'Clave segura',
  });

  assert.equal(resultado.success, true);
  assert.equal(resultado.data.correo, 'persona@example.com');
});

test('rechaza un correo con formato inválido', () => {
  const resultado = esquemaCredencialesInicioSesion.safeParse({
    correo: 'no-es-correo',
    contrasena: 'Clave segura',
  });

  assert.equal(resultado.success, false);
  assert.equal(resultado.error.issues[0]?.message, 'Ingresá un correo electrónico válido.');
});

test('rechaza una contraseña vacía', () => {
  const resultado = esquemaCredencialesInicioSesion.safeParse({
    correo: 'persona@example.com',
    contrasena: '',
  });

  assert.equal(resultado.success, false);
  assert.equal(resultado.error.issues[0]?.message, 'Ingresá tu contraseña.');
});
