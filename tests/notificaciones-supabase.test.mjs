import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseNotificacionRepository } from '../src/features/notificaciones/data/SupabaseNotificacionRepository.ts';

test('obtenerNotificaciones devuelve avisos demo si la tabla remota no tiene datos', async () => {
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

  assert.ok(notificaciones.length > 0);
  assert.equal(notificaciones[0].titulo, '¡Bienvenido a Innova Fitness Gym!');
});

test('marcarComoLeida actualiza el estado de la notificación', async () => {
  let llamadaUpdate = null;
  const cliente = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'usuario-test' } }, error: null }),
    },
    from: (tabla) => {
      assert.equal(tabla, 'notificaciones');
      return {
        update: (valores) => {
          llamadaUpdate = valores;
          return {
            eq: () => Promise.resolve({ error: null }),
          };
        },
      };
    },
  };

  const repositorio = new SupabaseNotificacionRepository(cliente);
  await repositorio.marcarComoLeida('notif-123');

  assert.deepEqual(llamadaUpdate, { leida: true });
});
