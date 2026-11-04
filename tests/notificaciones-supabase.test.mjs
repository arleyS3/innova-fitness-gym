import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseNotificacionRepository } from '../src/features/notificaciones/data/SupabaseNotificacionRepository.ts';

test('obtenerNotificaciones devuelve lista vacía cuando el usuario no tiene avisos registrados', async () => {
  const cliente = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'usuario-test' } }, error: null }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => Promise.resolve({ data: [], error: null }),
        }),
      }),
    }),
  };

  const repositorio = new SupabaseNotificacionRepository(cliente);
  const notificaciones = await repositorio.obtenerNotificaciones();

  assert.deepEqual(notificaciones, []);
});

test('obtenerNotificaciones devuelve únicamente las notificaciones reales del socio', async () => {
  const cliente = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'usuario-test' } }, error: null }),
    },
    from: (tabla) => {
      assert.equal(tabla, 'notificaciones');
      return {
        select: () => ({
          eq: (campo, valor) => {
            assert.equal(campo, 'user_id');
            assert.equal(valor, 'usuario-test');
            return {
              order: () =>
                Promise.resolve({
                  data: [
                    {
                      id: 'notif-real-1',
                      user_id: 'usuario-test',
                      titulo: 'Pago confirmado',
                      mensaje: 'Tu membresía mensual ha sido activada.',
                      tipo: 'pago',
                      leida: false,
                      created_at: '2026-10-30T12:00:00Z',
                    },
                  ],
                  error: null,
                }),
            };
          },
        }),
      };
    },
  };

  const repositorio = new SupabaseNotificacionRepository(cliente);
  const notificaciones = await repositorio.obtenerNotificaciones();

  assert.equal(notificaciones.length, 1);
  assert.equal(notificaciones[0].id, 'notif-real-1');
  assert.equal(notificaciones[0].titulo, 'Pago confirmado');
  assert.equal(notificaciones[0].leida, false);
});

test('obtenerNotificaciones propaga el error de Supabase sin sustituirlo por avisos demo', async () => {
  const errorRemoto = { code: '42501', message: 'permission denied for table notificaciones' };
  const cliente = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'usuario-test' } }, error: null }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => Promise.resolve({ data: null, error: errorRemoto }),
        }),
      }),
    }),
  };

  const repositorio = new SupabaseNotificacionRepository(cliente);
  await assert.rejects(() => repositorio.obtenerNotificaciones(), errorRemoto);
});

test('marcarComoLeida actualiza el estado en Supabase y propaga errores cuando no persiste', async () => {
  let llamadaUpdate = null;
  let idActualizado = null;
  const clienteExitoso = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'usuario-test' } }, error: null }),
    },
    from: (tabla) => {
      assert.equal(tabla, 'notificaciones');
      return {
        update: (valores) => {
          llamadaUpdate = valores;
          return {
            eq: (campo, valor) => {
              assert.equal(campo, 'id');
              idActualizado = valor;
              return Promise.resolve({ data: [{ id: valor }], error: null });
            },
          };
        },
      };
    },
  };

  const repositorioExitoso = new SupabaseNotificacionRepository(clienteExitoso);
  await repositorioExitoso.marcarComoLeida('notif-123');

  assert.deepEqual(llamadaUpdate, { leida: true });
  assert.equal(idActualizado, 'notif-123');

  const errorEscritura = { code: '42501', message: 'new row violates row-level security policy' };
  const clienteConError = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'usuario-test' } }, error: null }),
    },
    from: () => ({
      update: () => ({
        eq: () => Promise.resolve({ data: null, error: errorEscritura }),
      }),
    }),
  };

  const repositorioConError = new SupabaseNotificacionRepository(clienteConError);
  await assert.rejects(() => repositorioConError.marcarComoLeida('notif-123'), errorEscritura);
});

test('marcarTodasComoLeidas propaga el error cuando falla la actualización remota', async () => {
  const errorEscritura = { code: '500', message: 'connection error' };
  const cliente = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'usuario-test' } }, error: null }),
    },
    from: () => ({
      update: () => ({
        eq: () => ({
          eq: () => Promise.resolve({ error: errorEscritura }),
        }),
      }),
    }),
  };

  const repositorio = new SupabaseNotificacionRepository(cliente);
  await assert.rejects(() => repositorio.marcarTodasComoLeidas(), errorEscritura);
});
