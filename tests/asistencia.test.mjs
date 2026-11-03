import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseAsistenciaRepository } from '../src/features/asistencia/data/SupabaseAsistenciaRepository.ts';

const FILA_ASISTENCIA = {
  reserva_id: 'reserva-1',
  registrada_en: '2026-11-02T15:05:00.000Z',
  reservas_clase: {
    user_id: 'socio-1',
    sesiones_clase: {
      inicio: '2026-11-02T15:00:00.000Z',
      fin: '2026-11-02T16:00:00.000Z',
      clases: { nombre: 'Yoga' },
    },
  },
};

function crearCliente({ data = [], error = null } = {}) {
  const llamadas = { tabla: null, seleccion: null, filtros: [], ordenes: [] };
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
      return Promise.resolve({ data, error });
    },
  };

  return {
    llamadas,
    cliente: {
      from(tabla) {
        llamadas.tabla = tabla;
        return consulta;
      },
    },
  };
}

test('obtiene asistencias propias con la información real de sesión y clase', async () => {
  const { cliente, llamadas } = crearCliente({ data: [FILA_ASISTENCIA] });
  const repositorio = new SupabaseAsistenciaRepository(cliente);

  assert.deepEqual(await repositorio.obtenerHistorialAsistencias('socio-1'), [
    {
      reservaId: 'reserva-1',
      nombreClase: 'Yoga',
      inicio: '2026-11-02T15:00:00.000Z',
      fin: '2026-11-02T16:00:00.000Z',
      registradaEn: '2026-11-02T15:05:00.000Z',
    },
  ]);
  assert.equal(llamadas.tabla, 'asistencias_clase');
  assert.deepEqual(llamadas.filtros, [['reservas_clase.user_id', 'socio-1']]);
  assert.deepEqual(llamadas.ordenes, [['registrada_en', { ascending: false }]]);
  assert.match(llamadas.seleccion, /reservas_clase!inner/);
});

test('conserva la asistencia cuando RLS oculta el detalle de la sesión', async () => {
  const { cliente, llamadas } = crearCliente({
    data: [
      {
        ...FILA_ASISTENCIA,
        reservas_clase: { user_id: 'socio-1', sesiones_clase: null },
      },
    ],
  });
  const repositorio = new SupabaseAsistenciaRepository(cliente);

  assert.deepEqual(await repositorio.obtenerHistorialAsistencias('socio-1'), [
    {
      reservaId: 'reserva-1',
      nombreClase: null,
      inicio: null,
      fin: null,
      registradaEn: '2026-11-02T15:05:00.000Z',
    },
  ]);
  assert.doesNotMatch(llamadas.seleccion, /sesiones_clase!inner|clases!inner/);
});

test('propaga errores de Supabase en lugar de devolver un historial vacío', async () => {
  const { cliente } = crearCliente({ error: { message: 'Error de lectura' } });
  const repositorio = new SupabaseAsistenciaRepository(cliente);

  await assert.rejects(repositorio.obtenerHistorialAsistencias('socio-1'), {
    message: 'Error de lectura',
  });
});
