import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseAutenticacionRepository } from '../src/features/autenticacion/data/SupabaseAutenticacionRepository.ts';

test('inicia sesión con correo normalizado y devuelve el usuario del dominio', async () => {
  const llamadas = [];
  const cliente = {
    auth: {
      signInWithPassword: async (credenciales) => {
        llamadas.push(credenciales);
        return {
          data: {
            user: {
              id: 'usuario-1',
              email: 'persona@example.com',
              user_metadata: { full_name: 'Persona Ejemplo' },
            },
          },
          error: null,
        };
      },
    },
  };
  const repositorio = new SupabaseAutenticacionRepository(cliente);

  const usuario = await repositorio.iniciarSesionConCorreo(
    '  persona@example.com  ',
    'clave-segura',
  );

  assert.deepEqual(llamadas, [{ email: 'persona@example.com', password: 'clave-segura' }]);
  assert.deepEqual(usuario, {
    identificador: 'usuario-1',
    correoElectronico: 'persona@example.com',
    nombreVisible: 'Persona Ejemplo',
  });
});

test('propaga el error de autenticación sin fabricar una sesión', async () => {
  const errorAutenticacion = new Error('Invalid login credentials');
  const cliente = {
    auth: {
      signInWithPassword: async () => ({ data: { user: null }, error: errorAutenticacion }),
    },
  };
  const repositorio = new SupabaseAutenticacionRepository(cliente);

  await assert.rejects(
    repositorio.iniciarSesionConCorreo('persona@example.com', 'incorrecta'),
    errorAutenticacion,
  );
});
