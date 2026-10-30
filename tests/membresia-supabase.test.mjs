import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabaseMembresiaRepository } from '../src/features/membresia/data/SupabaseMembresiaRepository.ts';

test('obtenerPlanes devuelve los planes de Supabase mapeados correctamente', async () => {
  const cliente = {
    from: (tabla) => {
      assert.ok(tabla === 'planes' || tabla === 'planes_membresia');
      return {
        select: () => ({
          eq: (campo, valor) => {
            assert.equal(campo, 'activo');
            assert.equal(valor, true);
            return {
              order: () =>
                Promise.resolve({
                  data: [
                    {
                      id: 'plan-1',
                      codigo: 'PLAN-PRO',
                      nombre: 'Plan Pro',
                      precio: '99.00',
                      moneda: 'PEN',
                      periodo_meses: 1,
                      beneficios: ['Musculación', 'Cardio'],
                      activo: true,
                    },
                  ],
                  error: null,
                }),
            };
          },
          order: () =>
            Promise.resolve({
              data: [
                {
                  id: 'plan-1',
                  codigo: 'PLAN-PRO',
                  nombre: 'Plan Pro',
                  precio: '99.00',
                  moneda: 'PEN',
                  periodo_meses: 1,
                  beneficios: ['Musculación', 'Cardio'],
                  activo: true,
                },
              ],
              error: null,
            }),
        }),
      };
    },
  };

  const repositorio = new SupabaseMembresiaRepository(cliente);
  const planes = await repositorio.obtenerPlanes();

  assert.equal(planes.length, 1);
  assert.equal(planes[0].nombre, 'Plan Pro');
  assert.equal(planes[0].precio, 99.0);
  assert.equal(planes[0].moneda, 'PEN');
  assert.equal(planes[0].destacado, true);
});

test('obtenerPlanes recurre al catálogo por defecto si Supabase está vacío o falla', async () => {
  const cliente = {
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => Promise.resolve({ data: [], error: null }),
        }),
      }),
    }),
  };

  const repositorio = new SupabaseMembresiaRepository(cliente);
  const planes = await repositorio.obtenerPlanes();

  assert.equal(planes.length, 3);
  assert.equal(planes[0].nombre, 'Plan Básico');
});

test('obtenerMembresiaActual devuelve null si el usuario no tiene sesión', async () => {
  const cliente = {
    auth: {
      getUser: async () => ({ data: { user: null }, error: null }),
    },
  };

  const repositorio = new SupabaseMembresiaRepository(cliente);
  const membresia = await repositorio.obtenerMembresiaActual();

  assert.equal(membresia, null);
});

test('obtenerMembresiaActual mapea vigencia, estado y días restantes', async () => {
  const hoy = new Date();
  const fechaFin = new Date(hoy.getTime() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const fechaInicio = new Date(hoy.getTime() - 15 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];

  const cliente = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'user-123' } }, error: null }),
    },
    from: (tabla) => {
      assert.equal(tabla, 'membresias');
      return {
        select: () => ({
          eq: (campo, valor) => {
            assert.equal(campo, 'user_id');
            assert.equal(valor, 'user-123');
            return {
              order: () => ({
                limit: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: 'mem-1',
                      user_id: 'user-123',
                      plan_id: 'plan-pro',
                      fecha_inicio: fechaInicio,
                      fecha_fin: fechaFin,
                      precio: 129.0,
                      moneda: 'PEN',
                      condiciones: {
                        nombre: 'Plan Smart Pro',
                        beneficios: ['Multisede', 'Pase QR'],
                        periodoMeses: 1,
                      },
                    },
                    error: null,
                  }),
                }),
              }),
            };
          },
        }),
      };
    },
  };

  const repositorio = new SupabaseMembresiaRepository(cliente);
  const membresia = await repositorio.obtenerMembresiaActual();

  assert.ok(membresia);
  assert.equal(membresia.id, 'mem-1');
  assert.equal(membresia.estado, 'activa');
  assert.ok(membresia.diasRestantes > 0);
  assert.equal(membresia.condiciones.nombre, 'Plan Smart Pro');
});
