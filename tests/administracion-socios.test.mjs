import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseSocioRepository } from '../src/features/administracion/data/SupabaseSocioRepository.ts';

const FILA_SOCIO = {
  user_id: 'socio-1',
  nombre: 'Lucía Ramírez',
  plan: 'Pro',
  estado: 'vigente',
  vigente_hasta: '2026-11-12',
};

test('lista los socios traducidos al dominio', async () => {
  let llamado = null;
  const cliente = {
    rpc(nombre) {
      llamado = nombre;
      return Promise.resolve({ data: [FILA_SOCIO], error: null });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);
  const socios = await repositorio.listar();

  assert.equal(llamado, 'listar_socios_membresia');
  assert.deepEqual(socios, [
    {
      userId: 'socio-1',
      nombre: 'Lucía Ramírez',
      plan: 'Pro',
      estado: 'vigente',
      vigenteHasta: '2026-11-12',
    },
  ]);
});

test('un socio sin plan conserva el estado y no inventa un plan', async () => {
  const cliente = {
    rpc() {
      return Promise.resolve({
        data: [{ ...FILA_SOCIO, plan: null, estado: 'sin membresía', vigente_hasta: null }],
        error: null,
      });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);
  const [socio] = await repositorio.listar();

  assert.equal(socio.plan, null);
  assert.equal(socio.estado, 'sin membresía');
  assert.equal(socio.vigenteHasta, null);
});

test('registra el cobro con el monto del plan y el método elegido', async () => {
  let llamada = null;
  const cliente = {
    rpc(nombre, argumentos) {
      llamada = [nombre, argumentos];
      return Promise.resolve({ data: 'membresia-1', error: null });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);
  await repositorio.cobrar({
    socioId: 'socio-1',
    planId: 'plan-1',
    precio: 149,
    metodo: 'efectivo',
    referencia: 'caja-01',
  });

  assert.deepEqual(llamada, [
    'registrar_membresia_y_pago',
    {
      p_user_id: 'socio-1',
      p_plan_id: 'plan-1',
      p_monto: 149,
      p_metodo: 'efectivo',
      p_referencia: 'caja-01',
    },
  ]);
});

test('propaga el mensaje del servidor cuando el cobro falla', async () => {
  const cliente = {
    rpc() {
      return Promise.resolve({
        data: null,
        error: { message: 'El pago debe cubrir el precio total' },
      });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);

  await assert.rejects(
    () =>
      repositorio.cobrar({
        socioId: 'socio-1',
        planId: 'plan-1',
        precio: 1,
        metodo: 'efectivo',
        referencia: 'caja-01',
      }),
    /precio total/,
  );
});
