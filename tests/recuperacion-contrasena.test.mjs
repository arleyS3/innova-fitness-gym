import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseAutenticacionRepository } from '../src/features/autenticacion/data/SupabaseAutenticacionRepository.ts';
import {
  esquemaNuevaContrasena,
  esquemaSolicitudRecuperacion,
} from '../src/features/autenticacion/domain/recuperacionContrasena.ts';
import { mensajeErrorRecuperacion } from '../src/features/autenticacion/domain/mensajeErrorRecuperacion.ts';

const usuarioPrueba = {
  id: 'usuario-1',
  email: 'persona@example.com',
  user_metadata: { full_name: 'Persona Ejemplo' },
};

test('normaliza correo válido y rechaza correo inválido para recuperación', () => {
  assert.deepEqual(esquemaSolicitudRecuperacion.parse({ correo: ' Persona@Example.com ' }), {
    correo: 'persona@example.com',
  });
  assert.equal(
    esquemaSolicitudRecuperacion.safeParse({ correo: 'correo-inválido' }).success,
    false,
  );
  assert.equal(esquemaSolicitudRecuperacion.safeParse({ correo: ' ' }).success, false);
});

test('valida longitud y coincidencia de la nueva contraseña', () => {
  assert.equal(
    esquemaNuevaContrasena.safeParse({ contrasena: 'segura123', confirmarContrasena: 'segura123' })
      .success,
    true,
  );
  assert.equal(
    esquemaNuevaContrasena.safeParse({ contrasena: 'corta', confirmarContrasena: 'corta' }).success,
    false,
  );
  const noCoinciden = esquemaNuevaContrasena.safeParse({
    contrasena: 'segura123',
    confirmarContrasena: 'otra12345',
  });
  assert.equal(noCoinciden.success, false);
  assert.equal(noCoinciden.error.issues[0]?.message, 'Las contraseñas no coinciden.');
});

test('solicita recuperación con correo normalizado y redirect de deep link', async () => {
  const llamadas = [];
  const repositorio = new SupabaseAutenticacionRepository({
    auth: {
      resetPasswordForEmail: async (...args) => {
        llamadas.push(args);
        return { data: {}, error: null };
      },
    },
  });

  await repositorio.solicitarRecuperacionContrasena(
    ' Persona@Example.com ',
    'innovafitnessgym://auth/password-recovery',
  );

  assert.deepEqual(llamadas, [
    ['persona@example.com', { redirectTo: 'innovafitnessgym://auth/password-recovery' }],
  ]);
});

test('intercambia el código de recuperación por la sesión del usuario', async () => {
  const llamadas = [];
  const repositorio = new SupabaseAutenticacionRepository({
    auth: {
      exchangeCodeForSession: async (...args) => {
        llamadas.push(args);
        return { data: { user: usuarioPrueba }, error: null };
      },
    },
  });

  assert.deepEqual(await repositorio.confirmarRecuperacionConCodigo('pkce-code'), {
    identificador: 'usuario-1',
    correoElectronico: 'persona@example.com',
    nombreVisible: 'Persona Ejemplo',
  });
  assert.deepEqual(llamadas, [['pkce-code', undefined]]);
});

test('actualiza la contraseña usando la sesión recuperada', async () => {
  const llamadas = [];
  const repositorio = new SupabaseAutenticacionRepository({
    auth: {
      updateUser: async (...args) => {
        llamadas.push(args);
        return { data: { user: usuarioPrueba }, error: null };
      },
    },
  });

  assert.deepEqual(await repositorio.actualizarContrasena('nueva-clave-123'), {
    identificador: 'usuario-1',
    correoElectronico: 'persona@example.com',
    nombreVisible: 'Persona Ejemplo',
  });
  assert.deepEqual(llamadas, [[{ password: 'nueva-clave-123' }]]);
});

test('usa un mensaje genérico para fallas de envío sin filtrar detalles', () => {
  assert.equal(
    mensajeErrorRecuperacion(new Error('user not found: private@example.com')),
    'No pudimos enviar el enlace. Revisá tu conexión e intentá de nuevo.',
  );
});
