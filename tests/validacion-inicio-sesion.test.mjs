import assert from 'node:assert/strict';
import test from 'node:test';

import { esquemaCredencialesInicioSesion } from '../src/features/autenticacion/domain/credencialesInicioSesion.ts';
import {
  esquemaDatosRegistro,
  obtenerEstadosCamposRegistro,
} from '../src/features/autenticacion/domain/credencialesRegistro.ts';

test('solo indica nombre requerido tras tocarlo o intentar el envío cuando está vacío', () => {
  const base = {
    nombreCompleto: '',
    correo: '',
    contrasena: '',
    confirmarContrasena: '',
  };

  assert.deepEqual(obtenerEstadosCamposRegistro({ ...base }), {
    nombre: null,
    correo: null,
    contrasena: null,
    confirmarContrasena: null,
  });
  assert.equal(obtenerEstadosCamposRegistro({ ...base, nombreTocado: true }).nombre, 'Requerido');
  assert.equal(obtenerEstadosCamposRegistro({ ...base, intentoEnvio: true }).nombre, 'Requerido');
  assert.equal(
    obtenerEstadosCamposRegistro({ ...base, nombreCompleto: 'Valeria', nombreTocado: true }).nombre,
    null,
  );
});

test('solo indica correo válido con una dirección de correo válida', () => {
  const base = { nombreCompleto: '', nombreTocado: false, contrasena: '', confirmarContrasena: '' };

  assert.equal(obtenerEstadosCamposRegistro({ ...base, correo: 'inválido' }).correo, null);
  assert.equal(
    obtenerEstadosCamposRegistro({ ...base, correo: ' persona@example.com ' }).correo,
    'Válido',
  );
});

test('solo indica el mínimo de caracteres cuando la contraseña llega a ocho', () => {
  const base = { nombreCompleto: '', correo: '', nombreTocado: false, confirmarContrasena: '' };

  assert.equal(obtenerEstadosCamposRegistro({ ...base, contrasena: '1234567' }).contrasena, null);
  assert.equal(
    obtenerEstadosCamposRegistro({ ...base, contrasena: '12345678' }).contrasena,
    '8+ caracteres',
  );
});

test('solo indica coincidencia cuando la confirmación no vacía coincide', () => {
  const base = { nombreCompleto: '', correo: '', nombreTocado: false, contrasena: '12345678' };

  assert.equal(
    obtenerEstadosCamposRegistro({ ...base, confirmarContrasena: '' }).confirmarContrasena,
    null,
  );
  assert.equal(
    obtenerEstadosCamposRegistro({ ...base, confirmarContrasena: 'diferente' }).confirmarContrasena,
    null,
  );
  assert.equal(
    obtenerEstadosCamposRegistro({ ...base, confirmarContrasena: '12345678' }).confirmarContrasena,
    'Coincidencia',
  );
});

test('valida los campos de registro y normaliza nombre y correo', () => {
  const resultado = esquemaDatosRegistro.safeParse({
    nombreCompleto: ' Valeria Morales ',
    correo: ' ejemplo@correo.com ',
    contrasena: '12345678',
    confirmarContrasena: '12345678',
    objetivoPeso: 'bajar',
  });
  assert.equal(resultado.success, true);
  assert.deepEqual(resultado.data, {
    nombreCompleto: 'Valeria Morales',
    correo: 'ejemplo@correo.com',
    contrasena: '12345678',
    confirmarContrasena: '12345678',
    objetivoPeso: 'bajar',
  });
});

test('rechaza nombre requerido, contraseña corta y confirmación distinta', () => {
  for (const datos of [
    {
      nombreCompleto: '',
      correo: 'a@b.com',
      contrasena: '12345678',
      confirmarContrasena: '12345678',
      objetivoPeso: 'bajar',
    },
    {
      nombreCompleto: 'A B',
      correo: 'a@b.com',
      contrasena: '1234567',
      confirmarContrasena: '1234567',
      objetivoPeso: 'subir',
    },
    {
      nombreCompleto: 'A B',
      correo: 'a@b.com',
      contrasena: '12345678',
      confirmarContrasena: '87654321',
      objetivoPeso: 'mantener',
    },
  ])
    assert.equal(esquemaDatosRegistro.safeParse(datos).success, false);
});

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
