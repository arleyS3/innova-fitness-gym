import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseReservaRepository } from '../src/features/reservas/data/SupabaseReservaRepository.ts';
import { mensajeErrorReserva } from '../src/features/reservas/domain/mensajeErrorReserva.ts';

function crearCliente({
  rpcData = null,
  rpcError = null,
  reservas = [],
  consultaError = null,
} = {}) {
  const llamadas = { rpc: [], filtros: [], ordenes: [], tabla: null, seleccion: null };
  const consulta = {
    select(seleccion) {
      llamadas.seleccion = seleccion;
      return this;
    },
    eq(campo, valor) {
      llamadas.filtros.push([campo, valor]);
      return this;
    },
    order(campo, opciones) {
      llamadas.ordenes.push([campo, opciones]);
      return Promise.resolve({ data: reservas, error: consultaError });
    },
  };

  return {
    llamadas,
    cliente: {
      from(tabla) {
        llamadas.tabla = tabla;
        return consulta;
      },
      rpc: async (funcion, argumentos) => {
        llamadas.rpc.push([funcion, argumentos]);
        return { data: rpcData, error: rpcError };
      },
    },
  };
}

test('reserva exclusivamente mediante reservar_clase con la sesión seleccionada', async () => {
  const { cliente, llamadas } = crearCliente({ rpcData: 'reserva-1' });
  const repositorio = new SupabaseReservaRepository(cliente);

  assert.equal(await repositorio.reservarSesion('sesion-1'), 'reserva-1');
  assert.deepEqual(llamadas.rpc, [['reservar_clase', { p_sesion_id: 'sesion-1' }]]);
});

test('propaga el error de la RPC de reserva', async () => {
  const { cliente, llamadas } = crearCliente({ rpcError: { message: 'Cupo completo' } });
  const repositorio = new SupabaseReservaRepository(cliente);

  await assert.rejects(repositorio.reservarSesion('sesion-1'), { message: 'Cupo completo' });
  assert.deepEqual(llamadas.rpc[0], ['reservar_clase', { p_sesion_id: 'sesion-1' }]);
});

test('rechaza una respuesta de reserva que no contiene el identificador esperado', async () => {
  const { cliente } = crearCliente({ rpcData: null });
  const repositorio = new SupabaseReservaRepository(cliente);

  await assert.rejects(repositorio.reservarSesion('sesion-1'), {
    message: 'Supabase no devolvió el identificador de la reserva.',
  });
});

test('carga solo reservas del usuario y no consulta datos de cupos de otros socios', async () => {
  const { cliente, llamadas } = crearCliente({
    reservas: [
      {
        id: 'reserva-1',
        sesion_id: 'sesion-1',
        estado: 'reservada',
        creada_en: '2026-11-02T10:00:00.000Z',
        cancelada_en: null,
        sesiones_clase: {
          inicio: '2026-11-04T15:00:00.000Z',
          fin: '2026-11-04T16:00:00.000Z',
          cupo: 8,
          clases: { nombre: 'Yoga' },
        },
      },
    ],
  });
  const repositorio = new SupabaseReservaRepository(cliente);

  assert.deepEqual(await repositorio.obtenerMisReservas('socio-1'), [
    {
      id: 'reserva-1',
      sesionId: 'sesion-1',
      estado: 'reservada',
      creadaEn: '2026-11-02T10:00:00.000Z',
      canceladaEn: null,
      inicio: '2026-11-04T15:00:00.000Z',
      fin: '2026-11-04T16:00:00.000Z',
      cupo: 8,
      nombreClase: 'Yoga',
    },
  ]);
  assert.equal(llamadas.tabla, 'reservas_clase');
  assert.deepEqual(llamadas.filtros, [['user_id', 'socio-1']]);
  assert.deepEqual(llamadas.ordenes, [['creada_en', { ascending: false }]]);
  assert.doesNotMatch(llamadas.seleccion, /reservas_clase\(/);
});

test('cancela mediante cancelar_reserva sin borrar registros', async () => {
  const { cliente, llamadas } = crearCliente();
  const repositorio = new SupabaseReservaRepository(cliente);

  await repositorio.cancelarReserva('reserva-1');
  assert.deepEqual(llamadas.rpc, [['cancelar_reserva', { p_reserva_id: 'reserva-1' }]]);
});

test('propaga los errores de cancelar_reserva para conservar la reserva visible', async () => {
  const { cliente, llamadas } = crearCliente({
    rpcError: { message: 'Reserva no disponible' },
  });
  const repositorio = new SupabaseReservaRepository(cliente);

  await assert.rejects(repositorio.cancelarReserva('reserva-1'), {
    message: 'Reserva no disponible',
  });
  assert.deepEqual(llamadas.rpc, [['cancelar_reserva', { p_reserva_id: 'reserva-1' }]]);
});

test('traduce errores de negocio devueltos por el backend', () => {
  assert.equal(mensajeErrorReserva('Cupo completo'), 'Esta sesión ya no tiene cupos disponibles.');
  assert.equal(
    mensajeErrorReserva('Ya existe una reserva activa para esta sesión'),
    'Ya tienes una reserva activa para esta sesión.',
  );
  assert.equal(
    mensajeErrorReserva('Se requiere membresía pagada y vigente'),
    'Necesitas una membresía pagada y vigente para reservar.',
  );
  assert.equal(
    mensajeErrorReserva('Autenticación requerida'),
    'Inicia sesión para gestionar tus reservas.',
  );
  assert.equal(
    mensajeErrorReserva('permission denied for function reservar_clase'),
    'Inicia sesión para gestionar tus reservas.',
  );
  assert.equal(
    mensajeErrorReserva('Sesión no disponible'),
    'Esta sesión ya no está disponible para reservar.',
  );
});
