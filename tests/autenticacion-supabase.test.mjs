import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseAutenticacionRepository } from '../src/features/autenticacion/data/SupabaseAutenticacionRepository.ts';
import { mensajeErrorRegistro } from '../src/features/autenticacion/domain/mensajeErrorRegistro.ts';

test('clasifica fallos conocidos de Supabase sin mostrar su mensaje crudo', () => {
  const casos = [
    [
      'email_exists',
      'No se pudo completar el registro con ese correo. Si ya tenés cuenta, iniciá sesión o recuperá la contraseña.',
    ],
    [
      'weak_password',
      'La contraseña no cumple los requisitos de seguridad. Elegí otra e intentá de nuevo.',
    ],
    [
      'signup_disabled',
      'El registro por correo no está habilitado en este momento. Probá más tarde.',
    ],
    [
      'email_address_invalid',
      'Ese correo no puede usarse. Revisá la dirección e intentá de nuevo.',
    ],
  ];

  for (const [code, expected] of casos) {
    assert.equal(
      mensajeErrorRegistro({ code, message: 'raw server details', status: 422 }),
      expected,
    );
  }
});

test('muestra una espera para límites de solicitudes', () => {
  assert.equal(
    mensajeErrorRegistro({ code: 'over_email_send_rate_limit', status: 429 }),
    'Se hicieron demasiados intentos. Esperá unos minutos e intentá de nuevo.',
  );
  assert.equal(
    mensajeErrorRegistro({ code: 'other_code', status: 429 }),
    'Se hicieron demasiados intentos. Esperá unos minutos e intentá de nuevo.',
  );
});

test('distingue configuración ausente de conectividad sin exponer detalles', () => {
  assert.equal(
    mensajeErrorRegistro(
      new Error('Faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_ANON_KEY.'),
    ),
    'La conexión de registro no está configurada. Contactá al equipo de soporte.',
  );
  assert.equal(
    mensajeErrorRegistro(new TypeError('Network request failed')),
    'No pudimos conectar con el servicio. Revisá tu conexión e intentá de nuevo.',
  );
});

test('usa un mensaje neutral para errores desconocidos sin filtrar el servidor', () => {
  assert.equal(
    mensajeErrorRegistro({
      code: 'unexpected_failure',
      message: 'secret database detail',
      status: 500,
    }),
    'No pudimos completar el registro ahora. Probá de nuevo más tarde.',
  );
});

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

test('registra con correo normalizado y nombre completo, sin autenticar cuentas no confirmadas', async () => {
  const llamadas = [];
  const cliente = {
    auth: {
      signUp: async (opciones) => {
        llamadas.push(opciones);
        return {
          data: {
            user: { id: 'pendiente', email: opciones.email, user_metadata: opciones.options.data },
            session: null,
          },
          error: null,
        };
      },
    },
  };
  const repositorio = new SupabaseAutenticacionRepository(cliente);

  const urlRedireccion = 'innovafitnessgym://auth/email-confirmation';
  const resultado = await repositorio.registrarConCorreo(
    ' Valeria Morales ',
    ' V@example.com ',
    'clave1234',
    urlRedireccion,
  );

  assert.deepEqual(llamadas, [
    {
      email: 'v@example.com',
      password: 'clave1234',
      options: {
        data: { full_name: 'Valeria Morales' },
        emailRedirectTo: urlRedireccion,
      },
    },
  ]);
  assert.deepEqual(resultado, {
    usuario: {
      identificador: 'pendiente',
      correoElectronico: 'v@example.com',
      nombreVisible: 'Valeria Morales',
    },
    requiereConfirmacion: true,
  });
});

test('devuelve usuario y marca como confirmada la cuenta cuando signup devuelve sesión', async () => {
  const cliente = {
    auth: {
      signUp: async (opciones) => ({
        data: {
          user: {
            id: 'usuario-confirmado',
            email: opciones.email,
            user_metadata: opciones.options.data,
          },
          session: { access_token: 'token-de-prueba' },
        },
        error: null,
      }),
    },
  };
  const repositorio = new SupabaseAutenticacionRepository(cliente);

  const resultado = await repositorio.registrarConCorreo(
    'Valeria Morales',
    'V@example.com',
    'clave-segura',
    'innovafitnessgym://auth/email-confirmation',
  );

  assert.deepEqual(resultado, {
    usuario: {
      identificador: 'usuario-confirmado',
      correoElectronico: 'v@example.com',
      nombreVisible: 'Valeria Morales',
    },
    requiereConfirmacion: false,
  });
});

test('propaga el error de registro sin fabricar usuario', async () => {
  const error = new Error('signup failed');
  const repositorio = new SupabaseAutenticacionRepository({
    auth: { signUp: async () => ({ data: { user: null }, error }) },
  });
  await assert.rejects(
    repositorio.registrarConCorreo(
      'Valeria',
      'v@example.com',
      'clave1234',
      'innovafitnessgym://auth/email-confirmation',
    ),
    error,
  );
});

test('canjea el código PKCE y flowId de confirmación por el usuario', async () => {
  const llamadas = [];
  const cliente = {
    auth: {
      exchangeCodeForSession: async (...argumentos) => {
        llamadas.push(argumentos);
        return {
          data: {
            user: {
              id: 'confirmado',
              email: 'persona@example.com',
              user_metadata: { full_name: 'Persona Confirmada' },
            },
          },
          error: null,
        };
      },
    },
  };
  const repositorio = new SupabaseAutenticacionRepository(cliente);

  const usuario = await repositorio.confirmarCorreoConCodigo('codigo-pkce', 'flujo-1');

  assert.deepEqual(llamadas, [['codigo-pkce', { flowId: 'flujo-1' }]]);
  assert.deepEqual(usuario, {
    identificador: 'confirmado',
    correoElectronico: 'persona@example.com',
    nombreVisible: 'Persona Confirmada',
  });
});

test('propaga errores del intercambio de confirmación', async () => {
  const error = new Error('code exchange failed');
  const repositorio = new SupabaseAutenticacionRepository({
    auth: { exchangeCodeForSession: async () => ({ data: { user: null }, error }) },
  });

  await assert.rejects(repositorio.confirmarCorreoConCodigo('codigo-pkce', 'flujo-1'), error);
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
