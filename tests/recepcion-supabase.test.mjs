import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MENSAJE_ACCESO_NO_REGISTRADO,
  RechazoAcceso,
} from '../src/features/recepcion/domain/RechazoAcceso.ts';
import { SupabaseRegistroAccesoRepository } from '../src/features/recepcion/data/SupabaseRegistroAccesoRepository.ts';

const SOCIO_ID = '8f14e45f-ceea-467a-9d1b-2f0f35d3a1c9';

function crearCliente({ data = null, error = null } = {}) {
  const llamadas = [];
  return {
    llamadas,
    cliente: {
      rpc(nombre, argumentos) {
        llamadas.push([nombre, argumentos]);
        return Promise.resolve({ data, error });
      },
    },
  };
}

test('registra el ingreso enviando el token escaneado a validar_pase_acceso', async () => {
  const { cliente, llamadas } = crearCliente({ data: SOCIO_ID });
  const repositorio = new SupabaseRegistroAccesoRepository(cliente);

  const resultado = await repositorio.registrar('token-escaneado');

  assert.deepEqual(llamadas, [['validar_pase_acceso', { p_token: 'token-escaneado' }]]);
  assert.deepEqual(resultado, { socioId: SOCIO_ID });
});

test('traduce el rechazo del servidor conservando su mensaje', async () => {
  const { cliente } = crearCliente({ error: { message: 'Pase vencido' } });
  const repositorio = new SupabaseRegistroAccesoRepository(cliente);

  await assert.rejects(
    () => repositorio.registrar('token-vencido'),
    (error) => {
      assert.ok(error instanceof RechazoAcceso);
      assert.equal(error.message, 'Pase vencido');
      return true;
    },
  );
});

test('rechaza una respuesta sin identificador de socio', async () => {
  const { cliente } = crearCliente({ data: null });
  const repositorio = new SupabaseRegistroAccesoRepository(cliente);

  await assert.rejects(
    () => repositorio.registrar('token-raro'),
    (error) => {
      assert.ok(error instanceof RechazoAcceso);
      assert.equal(error.message, MENSAJE_ACCESO_NO_REGISTRADO);
      return true;
    },
  );
});

test('usa el mensaje por defecto cuando el servidor no detalla el error', async () => {
  const { cliente } = crearCliente({ error: { message: '   ' } });
  const repositorio = new SupabaseRegistroAccesoRepository(cliente);

  await assert.rejects(
    () => repositorio.registrar('token-sin-detalle'),
    (error) => {
      assert.ok(error instanceof RechazoAcceso);
      assert.equal(error.message, MENSAJE_ACCESO_NO_REGISTRADO);
      return true;
    },
  );
});
