import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseMiClaseRepository } from '../src/features/mi-clase/data/SupabaseMiClaseRepository.ts';

test('listarHoy devuelve las sesiones asignadas al coach desde hoy en adelante', async () => {
  const filtros = [];
  let orden = null;
  let limite = null;

  const cliente = {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: 'coach-1' } } },
        error: null,
      }),
    },
    from: (tabla) => {
      assert.equal(tabla, 'sesiones_clase');
      return {
        select: () => ({
          eq: (campo, valor) => {
            filtros.push([campo, valor]);
            return {
              gte: (campoFecha, valorFecha) => {
                filtros.push([campoFecha, typeof valorFecha]);
                return {
                  order: (campoOrden, opciones) => {
                    orden = [campoOrden, opciones];
                    return {
                      limit: (n) => {
                        limite = n;
                        return Promise.resolve({
                          data: [
                            {
                              id: 'sesion-1',
                              inicio: '2026-12-03T18:00:00.000Z',
                              fin: '2026-12-03T19:00:00.000Z',
                              cupo: 18,
                              sala: 'Sala A',
                              clases: { nombre: 'Spinning' },
                            },
                          ],
                          error: null,
                        });
                      },
                    };
                  },
                };
              },
            };
          },
        }),
      };
    },
  };

  const repositorio = new SupabaseMiClaseRepository(cliente);
  const sesiones = await repositorio.listarHoy();

  assert.equal(sesiones.length, 1);
  assert.equal(sesiones[0].claseNombre, 'Spinning');
  assert.equal(sesiones[0].sala, 'Sala A');
  assert.deepEqual(filtros[0], ['instructor_id', 'coach-1']);
  assert.deepEqual(filtros[1], ['inicio', 'string']);
  assert.deepEqual(orden, ['inicio', { ascending: true }]);
  assert.equal(limite, 20);
});

test('registrar invoca registrar_asistencia_por_pase con la sesión y el token escaneado', async () => {
  let llamadaRpc = null;
  const cliente = {
    rpc: async (nombre, params) => {
      llamadaRpc = { nombre, params };
      return {
        data: [{ socio_id: 'socio-123', estado: 'con_reserva' }],
        error: null,
      };
    },
  };

  const repositorio = new SupabaseMiClaseRepository(cliente);
  const resultado = await repositorio.registrar('sesion-1', 'token-qr-1');

  assert.deepEqual(llamadaRpc, {
    nombre: 'registrar_asistencia_por_pase',
    params: { p_sesion_id: 'sesion-1', p_token: 'token-qr-1' },
  });
  assert.deepEqual(resultado, {
    socioId: 'socio-123',
    estado: 'con_reserva',
  });
});

