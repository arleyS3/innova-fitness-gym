import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ProgresoSinSesionError,
  SupabaseProgresoRepository,
} from '../src/features/progreso/data/SupabaseProgresoRepository.ts';

/** Cliente falso encadenable: cualquier método de la cadena devuelve la misma promesa. */
function crearClienteFalso({ usuario = { id: 'usuario-1' }, rpc, tablas = {} }) {
  const registro = [];

  function construirCadena(tabla) {
    const resultado = tablas[tabla] ?? { data: [], error: null };
    const cadena = {};

    for (const metodo of ['select', 'eq', 'neq', 'gte', 'lt', 'lte', 'order', 'limit']) {
      cadena[metodo] = (...args) => {
        registro.push({ tabla, metodo, campo: args[0], valor: args[1] });
        return cadena;
      };
    }

    cadena.then = (resolver, rechazar) => Promise.resolve(resultado).then(resolver, rechazar);

    return cadena;
  }

  return {
    registro,
    auth: { getUser: async () => ({ data: { user: usuario } }) },
    rpc: async (nombre) => {
      registro.push({ tabla: 'rpc', metodo: nombre });
      return rpc ?? { data: [], error: null };
    },
    from: (tabla) => construirCadena(tabla),
  };
}

const RESUMEN_RPC = {
  data: [
    {
      peso_actual_kg: '72.40',
      meta_peso_kg: '69.00',
      clases_objetivo_semanal: 3,
      meta_semanal_desde: '2026-11-02',
      asistencia_porcentaje: '0.00',
    },
  ],
  error: null,
};

/** Lunes 00:00 de America/Lima que el dominio entrega a la consulta. */
const VENTANAS = {
  inicioSemana: '2026-11-02T05:00:00.000Z',
  inicioVentana: '2026-05-01T05:00:00.000Z',
};

test('mapea el resumen del titular, la antigüedad y las mediciones de la ventana', async () => {
  const cliente = crearClienteFalso({
    rpc: RESUMEN_RPC,
    tablas: {
      mediciones_peso: {
        data: [
          { id: 'medicion-1', peso_kg: '80.00', medido_en: '2026-05-02T13:00:00Z' },
          { id: 'medicion-2', peso_kg: '72.40', medido_en: '2026-11-05T13:00:00Z' },
        ],
        error: null,
      },
      profiles: { data: [{ created_at: '2026-03-01T13:00:00Z' }], error: null },
    },
  });

  const progreso = await new SupabaseProgresoRepository(cliente).obtenerProgresoPersonal(VENTANAS);

  assert.deepEqual(progreso.medicionesPeso, [
    { id: 'medicion-1', pesoKg: 80, medidoEn: '2026-05-02T13:00:00Z' },
    { id: 'medicion-2', pesoKg: 72.4, medidoEn: '2026-11-05T13:00:00Z' },
  ]);
  assert.equal(progreso.metaPesoKg, 69);
  assert.deepEqual(progreso.primeraMedicionPeso, {
    id: 'medicion-1',
    pesoKg: 80,
    medidoEn: '2026-05-02T13:00:00Z',
  });
  assert.equal(progreso.perfilCreadoEn, '2026-03-01T13:00:00Z');
  assert.equal(progreso.objetivoSemanal, 3);
  assert.equal(progreso.metaSemanalDesde, '2026-11-02');
});

test('la serie de peso se acota a la ventana semestral y no a una cantidad fija de registros', async () => {
  const cliente = crearClienteFalso({ rpc: RESUMEN_RPC });

  await new SupabaseProgresoRepository(cliente).obtenerProgresoPersonal(VENTANAS);

  const desdeVentana = cliente.registro.find(
    (llamada) => llamada.metodo === 'gte' && llamada.campo === 'medido_en',
  );
  const limites = cliente.registro.filter(
    (llamada) => llamada.tabla === 'mediciones_peso' && llamada.metodo === 'limit',
  );

  assert.equal(desdeVentana?.valor, VENTANAS.inicioVentana);
  assert.deepEqual(
    limites.map((llamada) => llamada.campo),
    [1],
    'sólo se limita la primera medición histórica, no la ventana',
  );
});

test('acota la semana consultada con el inicio de semana recibido y su límite superior', async () => {
  const cliente = crearClienteFalso({ rpc: RESUMEN_RPC });

  await new SupabaseProgresoRepository(cliente).obtenerProgresoPersonal(VENTANAS);

  const desde = cliente.registro.find(
    (llamada) => llamada.metodo === 'gte' && llamada.campo === 'sesiones_clase.inicio',
  );
  const hasta = cliente.registro.find(
    (llamada) => llamada.metodo === 'lt' && llamada.campo === 'sesiones_clase.inicio',
  );

  assert.equal(desde?.valor, VENTANAS.inicioSemana);
  assert.equal(hasta?.valor, '2026-11-09T05:00:00.000Z');
});

test('marca la asistencia de cada reserva de la semana y descarta reservas sin sesión', async () => {
  const cliente = crearClienteFalso({
    rpc: RESUMEN_RPC,
    tablas: {
      reservas_clase: {
        data: [
          {
            id: 'reserva-1',
            estado: 'confirmada',
            sesiones_clase: { inicio: '2026-11-02T22:00:00Z', fin: '2026-11-02T22:45:00Z' },
            asistencias_clase: [{ reserva_id: 'reserva-1' }],
          },
          {
            id: 'reserva-2',
            estado: 'confirmada',
            sesiones_clase: { inicio: '2026-11-04T22:00:00Z', fin: '2026-11-04T22:45:00Z' },
            asistencias_clase: [],
          },
          { id: 'reserva-3', estado: 'confirmada', sesiones_clase: null, asistencias_clase: [] },
        ],
        error: null,
      },
    },
  });

  const progreso = await new SupabaseProgresoRepository(cliente).obtenerProgresoPersonal(VENTANAS);

  assert.deepEqual(progreso.sesionesSemana, [
    { inicio: '2026-11-02T22:00:00Z', fin: '2026-11-02T22:45:00Z', asistio: true },
    { inicio: '2026-11-04T22:00:00Z', fin: '2026-11-04T22:45:00Z', asistio: false },
  ]);

  const seleccion = cliente.registro.find(
    (llamada) => llamada.tabla === 'reservas_clase' && llamada.metodo === 'select',
  );

  // La tabla de asistencias no tiene columna `id`: su clave es `reserva_id`.
  assert.match(
    seleccion.campo,
    /asistencias_clase\(reserva_id\)/,
    'la asistencia se referencia por reserva_id',
  );
});

test('sin perfil creado la antigüedad queda sin registro en lugar de inventarse', async () => {
  const cliente = crearClienteFalso({ rpc: RESUMEN_RPC });

  const progreso = await new SupabaseProgresoRepository(cliente).obtenerProgresoPersonal(VENTANAS);

  assert.equal(progreso.perfilCreadoEn, null);
});

test('sin sesión iniciada rechaza la consulta en lugar de devolver datos faltantes falsos', async () => {
  const cliente = crearClienteFalso({ usuario: null });

  await assert.rejects(
    () => new SupabaseProgresoRepository(cliente).obtenerProgresoPersonal(VENTANAS),
    (error) => error instanceof ProgresoSinSesionError,
  );
  assert.equal(
    cliente.registro.filter((llamada) => llamada.tabla === 'rpc').length,
    0,
    'sin sesión no se consulta el progreso del titular',
  );
});

test('propaga el error de Supabase en lugar de mostrar datos inventados', async () => {
  const cliente = crearClienteFalso({
    rpc: { data: null, error: { message: 'permiso denegado' } },
  });

  await assert.rejects(
    () => new SupabaseProgresoRepository(cliente).obtenerProgresoPersonal(VENTANAS),
    /permiso denegado/,
  );
});

test('lee el objetivo de peso declarado en el perfil', async () => {
  const cliente = crearClienteFalso({
    rpc: { data: [RESUMEN_RPC], error: null },
    tablas: {
      mediciones_peso: { data: [{ peso_kg: 74, medido_en: '2026-11-22T12:00:00Z' }], error: null },
      profiles: {
        data: [{ created_at: '2026-03-01T00:00:00Z', objetivo_peso: 'subir' }],
        error: null,
      },
      reservas_clase: { data: [], error: null },
    },
  });

  const progreso = await new SupabaseProgresoRepository(cliente).obtenerProgresoPersonal({
    inicioSemana: '2026-11-23T05:00:00Z',
    inicioVentana: '2026-05-23T05:00:00Z',
  });

  assert.equal(progreso.objetivoPeso, 'subir');
  assert.ok(
    cliente.registro.some(
      (llamada) =>
        llamada.tabla === 'profiles' && llamada.campo === 'created_at, objetivo_peso, talla_cm',
    ),
    'la consulta del perfil pide también el objetivo',
  );
});

test('descarta un objetivo desconocido en la base', async () => {
  const cliente = crearClienteFalso({
    rpc: { data: [RESUMEN_RPC], error: null },
    tablas: {
      mediciones_peso: { data: [{ peso_kg: 74, medido_en: '2026-11-22T12:00:00Z' }], error: null },
      profiles: {
        data: [{ created_at: '2026-03-01T00:00:00Z', objetivo_peso: 'adelgazar' }],
        error: null,
      },
      reservas_clase: { data: [], error: null },
    },
  });

  const progreso = await new SupabaseProgresoRepository(cliente).obtenerProgresoPersonal({
    inicioSemana: '2026-11-23T05:00:00Z',
    inicioVentana: '2026-05-23T05:00:00Z',
  });

  assert.equal(progreso.objetivoPeso, null);
});

test('registrar peso inserta la medición del titular sin fecha del cliente', async () => {
  const insertados = [];
  const cliente = {
    auth: { getUser: async () => ({ data: { user: { id: 'usuario-1' } } }) },
    from: (tabla) => ({
      insert: async (fila) => {
        insertados.push({ tabla, fila });
        return { error: null };
      },
    }),
  };

  await new SupabaseProgresoRepository(cliente).registrarPeso(72.46);

  assert.equal(insertados.length, 1);
  assert.equal(insertados[0].tabla, 'mediciones_peso');
  assert.equal(insertados[0].fila.user_id, 'usuario-1');
  assert.equal(insertados[0].fila.peso_kg, 72.5);
  assert.deepEqual(
    Object.keys(insertados[0].fila).sort(),
    ['peso_kg', 'user_id'],
    'la fecha la pone el default now() del servidor',
  );
});

test('registrar peso sin sesión no escribe nada', async () => {
  let escribio = false;
  const cliente = {
    auth: { getUser: async () => ({ data: { user: null } }) },
    from: () => ({ insert: async () => ((escribio = true), { error: null }) }),
  };

  await assert.rejects(
    () => new SupabaseProgresoRepository(cliente).registrarPeso(70),
    ProgresoSinSesionError,
  );
  assert.equal(escribio, false);
});

/** Cliente falso que sólo registra los upsert de la meta de peso. */
function crearClienteDeMetas({ usuario = { id: 'usuario-1' }, error = null } = {}) {
  const escrituras = [];

  return {
    escrituras,
    auth: { getUser: async () => ({ data: { user: usuario } }) },
    from: (tabla) => ({
      upsert: async (fila, opciones) => {
        escrituras.push({ tabla, fila, opciones });

        return { error };
      },
    }),
  };
}

test('guardar la meta reusa la fila del titular con upsert y sin fecha del cliente', async () => {
  const cliente = crearClienteDeMetas();

  await new SupabaseProgresoRepository(cliente).guardarMetaPeso(68.44);

  assert.equal(cliente.escrituras.length, 1);
  assert.equal(cliente.escrituras[0].tabla, 'metas_peso');
  assert.deepEqual(cliente.escrituras[0].fila, {
    user_id: 'usuario-1',
    peso_objetivo_kg: 68.4,
  });
  assert.equal(
    cliente.escrituras[0].opciones.onConflict,
    'user_id',
    'la meta es una sola fila por titular: se reusa en lugar de acumular',
  );
  assert.deepEqual(
    Object.keys(cliente.escrituras[0].fila).sort(),
    ['peso_objetivo_kg', 'user_id'],
    '`updated_at` lo pone el default del servidor, no el dispositivo',
  );
});

test('definir la meta sin sesión no escribe nada', async () => {
  const cliente = crearClienteDeMetas({ usuario: null });

  await assert.rejects(
    () => new SupabaseProgresoRepository(cliente).guardarMetaPeso(70),
    ProgresoSinSesionError,
  );
  assert.equal(cliente.escrituras.length, 0);
});

test('propaga el error de Supabase al guardar la meta', async () => {
  const cliente = crearClienteDeMetas({ error: { message: 'permiso denegado' } });

  await assert.rejects(
    () => new SupabaseProgresoRepository(cliente).guardarMetaPeso(70),
    /permiso denegado/,
  );
});

/**
 * Cliente falso para corregir y borrar pesajes.
 *
 * Registra la escritura y sus filtros, y devuelve las filas afectadas tal como las informa
 * PostgREST: `[]` cuando el `id` no coincide con ninguna fila, y sin error.
 */
function crearClienteDePesajes({
  usuario = { id: 'usuario-1' },
  filasAfectadas = [{ id: 'medicion-1' }],
  error = null,
} = {}) {
  const escrituras = [];

  function construirCadena(escritura) {
    const resultado = { data: filasAfectadas, error };
    const cadena = {};

    for (const metodo of ['eq', 'select']) {
      cadena[metodo] = (...args) => {
        escritura.filtros.push({ metodo, campo: args[0], valor: args[1] });
        return cadena;
      };
    }

    cadena.then = (resolver, rechazar) => Promise.resolve(resultado).then(resolver, rechazar);

    return cadena;
  }

  return {
    escrituras,
    auth: { getUser: async () => ({ data: { user: usuario } }) },
    from: (tabla) => ({
      update: (fila) => {
        const escritura = { tabla, metodo: 'update', fila, filtros: [] };
        escrituras.push(escritura);
        return construirCadena(escritura);
      },
      delete: () => {
        const escritura = { tabla, metodo: 'delete', fila: null, filtros: [] };
        escrituras.push(escritura);
        return construirCadena(escritura);
      },
    }),
  };
}

/** Aviso compartido por la corrección y el borrado cuando la fila ya no existe. */
const PESAJE_NO_ENCONTRADO =
  'No encontramos ese pesaje. Puede que lo hayas borrado desde otro dispositivo.';

test('corregir un pesaje que ya no existe rechaza en lugar de reportar éxito', async () => {
  const cliente = crearClienteDePesajes({ filasAfectadas: [] });

  await assert.rejects(
    () => new SupabaseProgresoRepository(cliente).corregirMedicionPeso('medicion-1', 71.5),
    (error) => error.message === PESAJE_NO_ENCONTRADO,
    'sin filas afectadas la corrección no puede resolverse como si hubiera guardado',
  );
});

test('borrar un pesaje que ya no existe rechaza con el mismo aviso', async () => {
  const cliente = crearClienteDePesajes({ filasAfectadas: [] });

  await assert.rejects(
    () => new SupabaseProgresoRepository(cliente).borrarMedicionPeso('medicion-1'),
    (error) => error.message === PESAJE_NO_ENCONTRADO,
    'sin filas afectadas el borrado no puede resolverse como si hubiera borrado',
  );
});

test('corregir un pesaje sólo envía el peso nuevo y direcciona la fila por su id', async () => {
  const cliente = crearClienteDePesajes();

  await new SupabaseProgresoRepository(cliente).corregirMedicionPeso('medicion-1', 71.46);

  assert.equal(cliente.escrituras.length, 1);
  const escritura = cliente.escrituras[0];

  assert.equal(escritura.tabla, 'mediciones_peso');
  assert.equal(escritura.metodo, 'update');
  assert.deepEqual(
    escritura.fila,
    { peso_kg: 71.5 },
    'la fecha del pesaje no se mueve al corregir el peso',
  );
  assert.deepEqual(
    escritura.filtros.map((filtro) => [filtro.metodo, filtro.campo, filtro.valor]),
    [
      ['eq', 'id', 'medicion-1'],
      ['select', 'id', undefined],
    ],
    'la fila se direcciona por su id y la respuesta devuelve las filas afectadas',
  );
});

test('borrar un pesaje direcciona la fila por su id y resuelve con la fila afectada', async () => {
  const cliente = crearClienteDePesajes();

  await new SupabaseProgresoRepository(cliente).borrarMedicionPeso('medicion-1');

  assert.equal(cliente.escrituras.length, 1);
  const escritura = cliente.escrituras[0];

  assert.equal(escritura.tabla, 'mediciones_peso');
  assert.equal(escritura.metodo, 'delete');
  assert.deepEqual(
    escritura.filtros.map((filtro) => [filtro.metodo, filtro.campo, filtro.valor]),
    [
      ['eq', 'id', 'medicion-1'],
      ['select', 'id', undefined],
    ],
    'la fila se direcciona por su id y la respuesta devuelve las filas afectadas',
  );
});

test('corregir o borrar un pesaje sin sesión no escribe nada', async () => {
  const cliente = crearClienteDePesajes({ usuario: null });
  const repositorio = new SupabaseProgresoRepository(cliente);

  await assert.rejects(
    () => repositorio.corregirMedicionPeso('medicion-1', 71.5),
    ProgresoSinSesionError,
  );
  await assert.rejects(() => repositorio.borrarMedicionPeso('medicion-1'), ProgresoSinSesionError);
  assert.equal(cliente.escrituras.length, 0);
});
