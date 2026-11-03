import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabasePaseAccesoRepository } from '../src/features/acceso-qr/data/SupabasePaseAccesoRepository.ts';
import { PaseAccesoRechazado } from '../src/features/acceso-qr/domain/PaseAccesoRechazado.ts';

/** Cliente Supabase falso que solo responde a la RPC de emisión del pase. */
function crearCliente(respuesta) {
  return {
    rpc: (nombre) => {
      assert.equal(nombre, 'emitir_pase_acceso');
      return Promise.resolve(respuesta);
    },
  };
}

test('emitir devuelve el token y el vencimiento informados por la RPC', async () => {
  const repositorio = new SupabasePaseAccesoRepository(
    crearCliente({
      data: [{ token: 'token-1', expira_en: '2026-11-03T05:30:00+00:00' }],
      error: null,
    }),
  );

  await assert.doesNotReject(async () => {
    assert.deepEqual(await repositorio.emitir(), {
      token: 'token-1',
      expiraEn: '2026-11-03T05:30:00+00:00',
    });
  });
});

test('emitir conserva el mensaje exacto del servidor cuando rechaza el pase', async () => {
  const repositorio = new SupabasePaseAccesoRepository(
    crearCliente({ data: null, error: { message: 'Se requiere membresía pagada y vigente' } }),
  );

  await assert.rejects(repositorio.emitir(), (error) => {
    assert.ok(error instanceof PaseAccesoRechazado);
    assert.equal(error.message, 'Se requiere membresía pagada y vigente');
    return true;
  });
});

test('emitir rechaza con un mensaje propio cuando la RPC no devuelve pase', async () => {
  const repositorio = new SupabasePaseAccesoRepository(crearCliente({ data: [], error: null }));

  await assert.rejects(repositorio.emitir(), (error) => {
    assert.ok(error instanceof PaseAccesoRechazado);
    assert.equal(error.message, 'No se pudo emitir el pase de acceso');
    return true;
  });
});
