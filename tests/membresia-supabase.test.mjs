import assert from 'node:assert/strict';
import test from 'node:test';

import {
  mapearMembresia,
  normalizarCondicionesMembresia,
  normalizarEstadoPago,
  normalizarFechaMembresia,
  seleccionarMembresiaPrioritaria,
  SupabaseMembresiaRepository,
} from '../src/features/membresia/data/SupabaseMembresiaRepository.ts';
import { obtenerPresentacionMembresia } from '../src/features/membresia/domain/Membresia.ts';
import { obtenerPresentacionEstadoPago } from '../src/features/membresia/domain/Pago.ts';

test('obtenerPlanes devuelve los planes de Supabase mapeados correctamente', async () => {
  const cliente = {
    from: (tabla) => {
      assert.equal(tabla, 'planes_membresia');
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

test('obtenerPlanes devuelve lista vacía sin inventar precios cuando el catálogo está vacío', async () => {
  const cliente = {
    from: (tabla) => ({
      select: () => {
        if (tabla === 'planes_membresia') {
          return {
            eq: () => ({
              order: () => Promise.resolve({ data: [], error: null }),
            }),
          };
        }
        return {
          order: () => Promise.resolve({ data: [], error: null }),
        };
      },
    }),
  };

  const repositorio = new SupabaseMembresiaRepository(cliente);
  const planes = await repositorio.obtenerPlanes();

  assert.deepEqual(planes, []);
});

test('obtenerPlanes propaga el error de consulta sin sustituirlo por planes ficticios', async () => {
  const errorPermisos = { code: '42501', message: 'permission denied for table planes_membresia' };
  const cliente = {
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => Promise.resolve({ data: null, error: errorPermisos }),
        }),
      }),
    }),
  };

  const repositorio = new SupabaseMembresiaRepository(cliente);
  await assert.rejects(() => repositorio.obtenerPlanes(), errorPermisos);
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

test('obtenerMembresiaActual propaga errores de consulta en lugar de ocultarlos como null', async () => {
  const errorBase = { code: '42501', message: 'permission denied for table membresias' };
  const cliente = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'user-123' } }, error: null }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => Promise.resolve({ data: null, error: errorBase }),
        }),
      }),
    }),
  };

  const repositorio = new SupabaseMembresiaRepository(cliente);
  await assert.rejects(() => repositorio.obtenerMembresiaActual(), errorBase);
});

test('obtenerMembresiaActual prioriza el período vigente frente a una renovación anticipada futura', async () => {
  const fechaReferencia = new Date('2026-10-15T15:00:00.000Z'); // 2026-10-15 en America/Lima

  const filasRemotas = [
    // Renovación anticipada con fecha_fin más lejana (comienza en noviembre)
    {
      id: 'mem-futura',
      user_id: 'user-123',
      plan_id: 'plan-1',
      fecha_inicio: '2026-11-01',
      fecha_fin: '2026-12-01',
      precio: 100,
      moneda: 'PEN',
      condiciones: {
        nombre: 'Plan Mensual Renovado',
        beneficios: ['Pesas'],
        periodo_meses: 1,
      },
    },
    // Período vigente actual
    {
      id: 'mem-vigente',
      user_id: 'user-123',
      plan_id: 'plan-1',
      fecha_inicio: '2026-10-01',
      fecha_fin: '2026-10-31',
      precio: 100,
      moneda: 'PEN',
      condiciones: {
        nombre: 'Plan Mensual Actual',
        beneficios: ['Pesas'],
        periodo_meses: 1,
      },
    },
  ];

  const cliente = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'user-123' } }, error: null }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => Promise.resolve({ data: filasRemotas, error: null }),
        }),
      }),
    }),
  };

  const repositorio = new SupabaseMembresiaRepository(cliente, () => fechaReferencia);
  const membresia = await repositorio.obtenerMembresiaActual();

  assert.ok(membresia);
  assert.equal(membresia.id, 'mem-vigente');
  assert.equal(membresia.estado, 'activa');
  assert.equal(membresia.diasRestantes, 16);
});

test('seleccionarMembresiaPrioritaria y obtenerPresentacionMembresia representan correctamente membresías futuras', () => {
  const fechaReferencia = new Date('2026-10-15T15:00:00.000Z');
  const futuraLejana = mapearMembresia(
    {
      id: 'mem-futura-2',
      user_id: 'user-123',
      plan_id: 'plan-1',
      fecha_inicio: '2026-12-01',
      fecha_fin: '2026-12-31',
      precio: 100,
      moneda: 'PEN',
      condiciones: { nombre: 'Plan Diciembre', beneficios: [], periodo_meses: 1 },
    },
    fechaReferencia,
  );
  const futuraProxima = mapearMembresia(
    {
      id: 'mem-futura-1',
      user_id: 'user-123',
      plan_id: 'plan-1',
      fecha_inicio: '2026-11-01',
      fecha_fin: '2026-11-30',
      precio: 100,
      moneda: 'PEN',
      condiciones: { nombre: 'Plan Noviembre', beneficios: [], periodo_meses: 1 },
    },
    fechaReferencia,
  );

  const seleccionada = seleccionarMembresiaPrioritaria([futuraLejana, futuraProxima]);
  assert.ok(seleccionada);
  assert.equal(seleccionada.id, 'mem-futura-1');
  assert.equal(seleccionada.estado, 'proxima');

  const presentacion = obtenerPresentacionMembresia(seleccionada);
  assert.equal(presentacion.etiquetaEstado, 'PRÓXIMA');
  assert.equal(presentacion.etiquetaFecha, 'INICIA EL');
  assert.equal(presentacion.fechaMostrada, '2026-11-01');
  assert.equal(presentacion.porcentajeRestante, 100);
});

test('normalizarCondicionesMembresia y obtenerPresentacionMembresia calculan progreso con periodo_meses de SQL', () => {
  const fechaReferencia = new Date('2026-10-15T15:00:00.000Z');
  const membresiaTrimestral = mapearMembresia(
    {
      id: 'mem-trimestral',
      user_id: 'user-123',
      plan_id: 'plan-3m',
      fecha_inicio: '2026-09-01',
      fecha_fin: '2026-11-29', // 45 días restantes desde 2026-10-15
      precio: 270,
      moneda: 'PEN',
      condiciones: {
        nombre: 'Plan Trimestral',
        beneficios: ['Acceso total'],
        periodo_meses: 3,
      },
    },
    fechaReferencia,
  );

  assert.equal(membresiaTrimestral.condiciones.periodoMeses, 3);
  assert.equal(membresiaTrimestral.diasRestantes, 45);

  const presentacion = obtenerPresentacionMembresia(membresiaTrimestral);
  assert.equal(presentacion.periodoMeses, 3);
  assert.equal(presentacion.diasTotales, 90);
  assert.equal(presentacion.porcentajeRestante, 50);

  const condicionesDesdeJson = normalizarCondicionesMembresia(
    JSON.stringify({ nombre: 'Semestral', beneficios: ['Sauna'], periodo_meses: 6 }),
  );
  assert.equal(condicionesDesdeJson.periodoMeses, 6);
});

test('normalizarFechaMembresia y mapearMembresia soportan timestamptz y zonas horarias sin invalidar la fecha', () => {
  assert.equal(normalizarFechaMembresia('2026-11-15'), '2026-11-15');
  assert.equal(normalizarFechaMembresia('2026-11-15T00:00:00+00:00'), '2026-11-15');
  assert.equal(normalizarFechaMembresia('2026-11-15 00:00:00+00'), '2026-11-15');
  assert.equal(normalizarFechaMembresia('2026-11-15T05:00:00.000Z'), '2026-11-15');
  // 2026-11-16T03:30:00Z equivale a 2026-11-15T22:30:00-05:00 en America/Lima
  assert.equal(normalizarFechaMembresia('2026-11-16T03:30:00.000Z'), '2026-11-15');

  const fechaReferencia = new Date('2026-11-01T15:00:00.000Z');
  const membresiaConTimestamptz = mapearMembresia(
    {
      id: 'mem-tz',
      user_id: 'user-123',
      plan_id: 'plan-1',
      fecha_inicio: '2026-10-15T00:00:00+00:00',
      fecha_fin: '2026-11-15T23:59:59-05:00',
      estado: 'activa',
      planes: {
        id: 'plan-1',
        nombre: 'Plan Smart',
        precio: 120,
        moneda: 'PEN',
        duracion_dias: 30,
        beneficios: ['Cardio'],
      },
    },
    fechaReferencia,
  );

  assert.equal(membresiaConTimestamptz.estado, 'activa');
  assert.equal(membresiaConTimestamptz.fechaInicio, '2026-10-15');
  assert.equal(membresiaConTimestamptz.fechaFin, '2026-11-15');
  assert.equal(membresiaConTimestamptz.diasRestantes, 14);

  assert.throws(() => normalizarFechaMembresia('fecha-invalida'));
});

test('obtenerHistorialPagos ordena cronológicamente descendente y conserva el estado real de cada pago', async () => {
  const cliente = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'user-123' } }, error: null }),
    },
    from: (tabla) => {
      if (tabla === 'membresias') {
        return {
          select: (columnas) => {
            assert.equal(columnas, '*');
            return {
              eq: () =>
                Promise.resolve({
                  data: [
                    {
                      id: 'mem-1',
                      user_id: 'user-123',
                      plan_id: 'plan-1',
                      fecha_inicio: '2026-09-01',
                      fecha_fin: '2026-10-01',
                      condiciones: { nombre: 'Plan Mensual', beneficios: [], periodo_meses: 1 },
                    },
                  ],
                  error: null,
                }),
            };
          },
        };
      }

      assert.equal(tabla, 'pagos');
      return {
        select: () => ({
          in: () => ({
            order: () =>
              Promise.resolve({
                data: [
                  {
                    id: 'pago-antiguo',
                    membresia_id: 'mem-1',
                    monto: '100.00',
                    moneda: 'PEN',
                    metodo: 'efectivo',
                    referencia: 'REC-001',
                    confirmado_en: '2026-09-01T10:00:00Z',
                  },
                  {
                    id: 'pago-reciente-pendiente',
                    membresia_id: 'mem-1',
                    monto: '100.00',
                    moneda: 'PEN',
                    metodo_pago: 'transferencia',
                    numero_factura: 'FAC-003',
                    fecha_pago: '2026-10-05T14:30:00Z',
                    estado: 'pendiente',
                  },
                  {
                    id: 'pago-intermedio-fallido',
                    membresia_id: 'mem-1',
                    monto: '100.00',
                    moneda: 'PEN',
                    metodo_pago: 'tarjeta',
                    numero_factura: 'FAC-002',
                    fecha_pago: '2026-10-01T08:00:00Z',
                    estado: 'fallido',
                  },
                  {
                    id: 'pago-reembolsado',
                    membresia_id: 'mem-1',
                    monto: '100.00',
                    moneda: 'PEN',
                    metodo: 'tarjeta',
                    referencia: 'REC-000',
                    confirmado_en: '2026-08-15T12:00:00Z',
                    estado: 'reembolsado',
                  },
                ],
                error: null,
              }),
          }),
        }),
      };
    },
  };

  const repositorio = new SupabaseMembresiaRepository(cliente);
  const pagos = await repositorio.obtenerHistorialPagos();

  assert.deepEqual(
    pagos.map((p) => p.id),
    ['pago-reciente-pendiente', 'pago-intermedio-fallido', 'pago-antiguo', 'pago-reembolsado'],
  );
  assert.deepEqual(
    pagos.map((p) => p.estado),
    ['pendiente', 'fallido', 'confirmado', 'reembolsado'],
  );

  assert.equal(obtenerPresentacionEstadoPago(pagos[0].estado).etiqueta, 'PENDIENTE');
  assert.equal(obtenerPresentacionEstadoPago(pagos[1].estado).etiqueta, 'FALLIDO');
  assert.equal(obtenerPresentacionEstadoPago(pagos[2].estado).etiqueta, 'CONFIRMADO');
  assert.equal(obtenerPresentacionEstadoPago(pagos[3].estado).etiqueta, 'REEMBOLSADO');
  assert.equal(normalizarEstadoPago('en_proceso'), 'pendiente');
  assert.equal(normalizarEstadoPago('rechazado'), 'fallido');
  assert.equal(normalizarEstadoPago('devuelto'), 'reembolsado');
});

test('obtenerHistorialPagos propaga el error si falla la consulta de membresías o pagos', async () => {
  const errorConsulta = { code: '42703', message: 'error en membresias' };
  const cliente = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'user-123' } }, error: null }),
    },
    from: () => ({
      select: () => ({
        eq: () => Promise.resolve({ data: null, error: errorConsulta }),
      }),
    }),
  };

  const repositorio = new SupabaseMembresiaRepository(cliente);
  await assert.rejects(() => repositorio.obtenerHistorialPagos(), errorConsulta);
});
