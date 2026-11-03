import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseProgresoRepository } from '../src/features/progreso/data/SupabaseProgresoRepository.ts';

const VENTANAS = {
  inicioSemana: '2026-11-02T05:00:00.000Z',
  inicioVentana: '2026-05-04T05:00:00.000Z',
};

const RESUMEN = {
  data: [
    {
      peso_actual_kg: null,
      meta_peso_kg: null,
      clases_objetivo_semanal: null,
      meta_semanal_desde: null,
      asistencia_porcentaje: 0,
    },
  ],
  error: null,
};

/** Cliente Supabase falso que registra los `select` y responde por tabla. */
function crearCliente(reservaSemana = []) {
  const selecciones = [];
  const respuestas = {
    mediciones_peso: { data: [], error: null },
    profiles: { data: [{ created_at: '2026-10-01T00:00:00.000Z' }], error: null },
    reservas_clase: { data: reservaSemana, error: null },
  };

  const crearConsulta = (tabla) => {
    const consulta = {};
    const encadenar = (metodo) => (argumento) => {
      if (metodo === 'select') selecciones.push({ tabla, seleccion: argumento });
      return consulta;
    };
    for (const metodo of ['select', 'eq', 'neq', 'gte', 'lt', 'order', 'limit']) {
      consulta[metodo] = encadenar(metodo);
    }
    consulta.then = (resolver, rechazar) =>
      Promise.resolve(respuestas[tabla]).then(resolver, rechazar);
    return consulta;
  };

  return {
    selecciones,
    auth: { getUser: async () => ({ data: { user: { id: 'usuario-1' } } }) },
    from: crearConsulta,
    rpc: async () => RESUMEN,
  };
}

test('pide las asistencias por reserva_id, que es la clave real de la tabla', async () => {
  const cliente = crearCliente();
  const repositorio = new SupabaseProgresoRepository(cliente);

  await repositorio.obtenerProgresoPersonal(VENTANAS);

  const reservas = cliente.selecciones.find((seleccion) => seleccion.tabla === 'reservas_clase');
  assert.ok(
    reservas.seleccion.includes('asistencias_clase(reserva_id)'),
    `la consulta pedía: ${reservas.seleccion}`,
  );
  assert.ok(!reservas.seleccion.includes('asistencias_clase(id)'));
});

test('marca la sesión como asistida cuando la reserva tiene asistencia', async () => {
  const cliente = crearCliente([
    {
      id: 'reserva-1',
      estado: 'reservada',
      sesiones_clase: { inicio: '2026-11-03T23:00:00.000Z', fin: '2026-11-04T00:30:00.000Z' },
      asistencias_clase: [{ reserva_id: 'reserva-1' }],
    },
  ]);
  const repositorio = new SupabaseProgresoRepository(cliente);

  const progreso = await repositorio.obtenerProgresoPersonal(VENTANAS);

  assert.equal(progreso.sesionesSemana.length, 1);
  assert.equal(progreso.sesionesSemana[0].asistio, true);
});
