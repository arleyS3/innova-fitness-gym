import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseDetalleSesionRepository } from '../src/features/inicio/data/SupabaseDetalleSesionRepository.ts';

function crearCliente({ data = [], error = null } = {}) {
  const llamadas = { funcion: null, parametros: null };

  return {
    llamadas,
    cliente: {
      rpc(funcion, parametros) {
        llamadas.funcion = funcion;
        llamadas.parametros = parametros;

        return Promise.resolve({ data, error });
      },
    },
  };
}

test('consulta el detalle por la función acotada y devuelve instructor y sala', async () => {
  const { cliente, llamadas } = crearCliente({
    data: [{ instructor: 'Diego Salazar', sala: 'Sala Funcional' }],
  });
  const repositorio = new SupabaseDetalleSesionRepository(cliente);

  const detalle = await repositorio.obtenerDetalleSesion('sesion-1');

  assert.deepEqual(detalle, { instructor: 'Diego Salazar', sala: 'Sala Funcional' });
  assert.equal(llamadas.funcion, 'detalle_sesion_clase');
  assert.deepEqual(llamadas.parametros, { p_sesion_id: 'sesion-1' });
});

test('devuelve null cuando la sesión no está disponible para el socio', async () => {
  const { cliente } = crearCliente({ data: [] });
  const repositorio = new SupabaseDetalleSesionRepository(cliente);

  assert.equal(await repositorio.obtenerDetalleSesion('sesion-2'), null);
});

test('propaga el error de Supabase sin mostrar su mensaje crudo en pantalla', async () => {
  const { cliente } = crearCliente({ error: { message: 'permission denied' } });
  const repositorio = new SupabaseDetalleSesionRepository(cliente);

  await assert.rejects(() => repositorio.obtenerDetalleSesion('sesion-3'), /permission denied/);
});
