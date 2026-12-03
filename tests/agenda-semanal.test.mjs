import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';

import {
  admiteAcciones,
  agruparPorDia,
  desplazarSemana,
  estadoSesion,
  horaLima,
  semanaDeLima,
  sumaCupos,
  textoCupos,
} from '../src/features/administracion/domain/agendaSemanal.ts';

/**
 * La agenda semanal es una rejilla de una semana de Lima, de lunes a domingo.
 *
 * El panel lee la semana completa con dos instantes —lunes 00:00 y el lunes siguiente 00:00—, así
 * que el rango es semiabierto y no depende de la zona del dispositivo. La agrupación, el estado de
 * cada sesión y la suma de cupos viven en el dominio para poder probarlos sin montar la pantalla;
 * la lectura y las claves de caché se ejercitan con dobles que registran lo que se pide al
 * servidor y a la caché de consultas.
 */
const MIERCOLES_10_30_LIMA = new Date('2026-11-25T15:30:00Z');

/** Sesión programada de prueba, con la forma que devuelve el repositorio. */
function sesion(id, inicio, fin, extra = {}) {
  return {
    id,
    inicio,
    fin,
    cupo: 18,
    sala: 'Sala A',
    instructorId: 'coach-1',
    claseNombre: 'Spinning',
    claseCodigo: 'SPIN',
    ...extra,
  };
}

test('la semana de Lima empieza el lunes y termina el lunes siguiente', () => {
  const semana = semanaDeLima(MIERCOLES_10_30_LIMA);

  assert.equal(semana.desde.toISOString(), '2026-11-23T05:00:00.000Z');
  assert.equal(semana.hasta.toISOString(), '2026-11-30T05:00:00.000Z');
  assert.equal(semana.etiqueta, '23 – 29 de noviembre');
  assert.equal(semana.esSemanaActual, true);

  assert.deepEqual(
    semana.dias.map((dia) => dia.clave),
    [
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
    ],
  );
  assert.deepEqual(
    semana.dias.map((dia) => dia.etiqueta),
    ['Lun 23', 'Mar 24', 'Mié 25', 'Jue 26', 'Vie 27', 'Sáb 28', 'Dom 29'],
  );
  assert.deepEqual(
    semana.dias.filter((dia) => dia.esHoy).map((dia) => dia.clave),
    ['2026-11-25'],
  );
});

test('la medianoche de Lima decide a qué semana pertenece un instante', () => {
  // Domingo 23:59 en Lima: todavía es la semana que empieza el lunes 23.
  const antes = semanaDeLima(new Date('2026-11-30T04:59:00Z'));

  assert.equal(antes.desde.toISOString(), '2026-11-23T05:00:00.000Z');
  assert.equal(antes.dias.find((dia) => dia.esHoy)?.clave, '2026-11-29');

  // Lunes 00:00 en Lima: la semana nueva empieza en ese instante.
  const despues = semanaDeLima(new Date('2026-11-30T05:00:00Z'));

  assert.equal(despues.desde.toISOString(), '2026-11-30T05:00:00.000Z');
  assert.equal(despues.dias.find((dia) => dia.esHoy)?.clave, '2026-11-30');
});

test('las flechas mueven la semana y «Hoy» la vuelve a la actual', () => {
  const actual = semanaDeLima(MIERCOLES_10_30_LIMA);
  const siguiente = desplazarSemana(actual, 1, MIERCOLES_10_30_LIMA);
  const anterior = desplazarSemana(actual, -1, MIERCOLES_10_30_LIMA);

  assert.equal(siguiente.desde.toISOString(), '2026-11-30T05:00:00.000Z');
  assert.equal(siguiente.etiqueta, '30 nov – 6 dic');
  assert.equal(siguiente.esSemanaActual, false);

  assert.equal(anterior.desde.toISOString(), '2026-11-16T05:00:00.000Z');
  assert.equal(anterior.etiqueta, '16 – 22 de noviembre');
  assert.equal(anterior.esSemanaActual, false);

  // Dos semanas después se vuelve a la actual, con «Hoy» como regreso.
  const vuelta = desplazarSemana(
    desplazarSemana(siguiente, 1, MIERCOLES_10_30_LIMA),
    -2,
    MIERCOLES_10_30_LIMA,
  );

  assert.equal(vuelta.desde.toISOString(), actual.desde.toISOString());
  assert.equal(vuelta.esSemanaActual, true);

  // Una semana que cruza el año nombra los dos años.
  const finDeAnio = semanaDeLima(new Date('2025-12-31T15:00:00Z'));

  assert.equal(finDeAnio.etiqueta, '29 dic 2025 – 4 ene 2026');
});

test('agrupa por día de Lima en orden y omite los días vacíos', () => {
  const semana = semanaDeLima(MIERCOLES_10_30_LIMA);
  const grupos = agruparPorDia(
    [
      // Lunes 18:30 en Lima.
      sesion('a', '2026-11-23T23:30:00Z', '2026-11-24T00:30:00Z'),
      // Lunes 21:00 en Lima, aunque el ISO ya diga martes.
      sesion('b', '2026-11-24T02:00:00Z', '2026-11-24T03:00:00Z'),
      // Miércoles 07:00 en Lima.
      sesion('c', '2026-11-25T12:00:00Z', '2026-11-25T13:00:00Z'),
    ],
    semana,
  );

  assert.deepEqual(
    grupos.map((grupo) => grupo.dia.clave),
    ['2026-11-23', '2026-11-25'],
  );
  assert.deepEqual(
    grupos.map((grupo) => grupo.sesiones.map((una) => una.id)),
    [['a', 'b'], ['c']],
  );
});

test('la semana actual marca el día de hoy aunque no tenga sesiones', () => {
  const grupos = agruparPorDia([], semanaDeLima(MIERCOLES_10_30_LIMA));

  assert.equal(grupos.length, 1, 'la semana actual dibuja el grupo de hoy');
  assert.equal(grupos[0].dia.clave, '2026-11-25');
  assert.equal(grupos[0].dia.esHoy, true);
  assert.deepEqual(grupos[0].sesiones, []);

  // Una semana futura sin sesiones no dibuja ningún grupo: los días vacíos se omiten.
  const futura = desplazarSemana(semanaDeLima(MIERCOLES_10_30_LIMA), 1, MIERCOLES_10_30_LIMA);

  assert.deepEqual(agruparPorDia([], futura), []);
});

test('el estado de la sesión se lee con texto y solo lo pasado queda sin acciones', () => {
  const proxima = sesion('a', '2026-11-25T23:30:00Z', '2026-11-26T00:30:00Z');
  const enCurso = sesion('b', '2026-11-25T15:00:00Z', '2026-11-25T16:00:00Z');
  const finalizada = sesion('c', '2026-11-25T12:00:00Z', '2026-11-25T13:00:00Z');

  assert.equal(estadoSesion(proxima, MIERCOLES_10_30_LIMA), 'Próxima');
  assert.equal(estadoSesion(enCurso, MIERCOLES_10_30_LIMA), 'En curso');
  assert.equal(estadoSesion(finalizada, MIERCOLES_10_30_LIMA), 'Finalizada');

  assert.equal(admiteAcciones(proxima, MIERCOLES_10_30_LIMA), true);
  assert.equal(admiteAcciones(enCurso, MIERCOLES_10_30_LIMA), true);
  assert.equal(
    admiteAcciones(finalizada, MIERCOLES_10_30_LIMA),
    false,
    'una sesión que ya terminó no ofrece mutaciones',
  );
});

test('la capacidad se muestra como total y la suma extra se calcula en vivo', () => {
  assert.equal(textoCupos(1), '1 cupo');
  assert.equal(textoCupos(18), '18 cupos');

  assert.equal(sumaCupos(18, '5'), 23);
  assert.equal(sumaCupos(60, '1'), 61);

  // Lo que no se puede enviar no se suma: el formulario muestra el error y la cuenta queda sin total.
  assert.equal(sumaCupos(18, ''), null);
  assert.equal(sumaCupos(18, '0'), null);
  assert.equal(sumaCupos(18, '61'), null);
  assert.equal(sumaCupos(18, 'dos'), null);
});

test('la hora de la sesión se lee en el reloj de Lima', () => {
  assert.equal(horaLima('2026-11-25T23:30:00Z'), '18:30');
  assert.equal(horaLima('2026-11-26T02:05:00Z'), '21:05');
});

/** Raíz del repositorio fuente, para resolver los alias del proyecto. */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/** Doble de `@tanstack/react-query`: registra lo que cada hook pide a la caché. */
const fuenteReactQuery = `
export const registro = { consultas: [], mutaciones: [], invalidaciones: [] };

export function useQuery(opciones) {
  registro.consultas.push(opciones);

  return { data: undefined, error: null, isPending: true, refetch() {} };
}

export function useMutation(opciones) {
  registro.mutaciones.push(opciones);

  return { ...opciones, mutate() {}, reset() {} };
}

export function useQueryClient() {
  return {
    invalidateQueries(filtro) {
      registro.invalidaciones.push(filtro);

      return Promise.resolve();
    },
  };
}
`;

/** Doble del cliente de Supabase: cada prueba prepara el suyo en `globalThis`. */
const fuenteSupabase = `
export function obtenerClienteSupabase() {
  if (!globalThis.__clienteSupabaseDePrueba) {
    throw new Error('la prueba no preparó un cliente de Supabase');
  }

  return globalThis.__clienteSupabaseDePrueba;
}
`;

const urlReactQuery = `data:text/javascript,${encodeURIComponent(fuenteReactQuery)}`;
const urlSupabase = `data:text/javascript,${encodeURIComponent(fuenteSupabase)}`;

/** Módulos que se sustituyen por un doble en las pruebas de la lectura y las claves. */
const dobles = new Map([
  ['@tanstack/react-query', urlReactQuery],
  ['@/services/supabaseClient', urlSupabase],
]);

/**
 * Busca el archivo real de un especificador, probando las extensiones del proyecto.
 *
 * @param base - Ruta absoluta sin extensión.
 * @returns La ruta del archivo, o `null` si no existe.
 */
function archivoDeModulo(base) {
  const candidatos = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ];

  return (
    candidatos.find((candidato) => existsSync(candidato) && statSync(candidato).isFile()) ?? null
  );
}

registerHooks({
  resolve(especificador, contexto, siguiente) {
    const doble = dobles.get(especificador);

    if (doble) {
      return { shortCircuit: true, url: doble };
    }

    const base = especificador.startsWith('@/')
      ? path.join(raizFuentes, especificador.slice(2))
      : especificador.startsWith('.') && contexto.parentURL?.startsWith('file:')
        ? path.resolve(path.dirname(fileURLToPath(contexto.parentURL)), especificador)
        : null;
    const archivo = base ? archivoDeModulo(base) : null;

    return archivo
      ? siguiente(pathToFileURL(archivo).href, contexto)
      : siguiente(especificador, contexto);
  },
  load(url, contexto, siguiente) {
    if (!url.endsWith('.ts') && !url.endsWith('.tsx')) {
      return siguiente(url, contexto);
    }

    const fuente = readFileSync(fileURLToPath(url), 'utf8');
    const { code } = transformSync(fuente, {
      format: 'esm',
      jsx: 'automatic',
      loader: url.endsWith('.tsx') ? 'tsx' : 'ts',
    });

    return { format: 'module', shortCircuit: true, source: code };
  },
});

const { SupabaseAgendaRepository } =
  await import('../src/features/administracion/data/SupabaseAgendaRepository.ts');
const {
  claveAgendaAdministracion,
  claveAgendaSemanal,
  useAbrirCupos,
  useActualizarSesion,
  useCancelarSesion,
  useCrearSesiones,
  useSesionesAgendaSemanal,
} = await import('../src/features/administracion/hooks/useAgendaAdministracion.ts');
const { registro } = await import(urlReactQuery);

/** Fila de la agenda tal como la devuelve PostgREST, con el join de la clase en objeto o arreglo. */
const FILA_AGENDA = {
  id: 'sesion-1',
  inicio: '2026-11-25T23:30:00+00:00',
  fin: '2026-11-26T00:30:00+00:00',
  cupo: 18,
  sala: 'Sala A',
  instructor_id: 'coach-1',
  clases: { nombre: 'Spinning', codigo: 'SPIN' },
};

/**
 * Filas de una semana cargada, con grupos de siete sesiones que comparten el mismo inicio.
 *
 * El grupo de siete no divide el tamaño del lote: el corte de la lectura por lotes cae dentro de
 * un grupo de inicios iguales, que es el caso que la llave `(inicio, id)` tiene que resolver.
 *
 * @param cantidad - Cuántas filas devuelve la semana.
 * @returns Filas con ids ordenables y el inicio agrupado de a siete.
 */
function filasDeSemana(cantidad) {
  const inicio = Date.parse('2026-11-23T12:00:00Z');

  return Array.from({ length: cantidad }, (_, indice) => {
    const grupo = Math.floor(indice / 7);
    const arranque = new Date(inicio + grupo * 15 * 60_000).toISOString();

    return {
      id: `sesion-${String(indice + 1).padStart(3, '0')}`,
      inicio: arranque,
      fin: new Date(Date.parse(arranque) + 60 * 60_000).toISOString(),
      cupo: 18,
      sala: 'Sala A',
      instructor_id: 'coach-1',
      clases: { nombre: 'Spinning', codigo: 'SPIN' },
    };
  });
}

/**
 * Cliente de prueba que responde como PostgREST sobre un arreglo de filas.
 *
 * Simula `gte`, `lt`, `gt` y la llave `or(inicio.gt…,and(inicio.eq…,id.gt…))` sobre las filas, y
 * respeta el orden y el tope de cada consulta. Así las pruebas comprueban que la lectura por lotes
 * no pierde sesiones con el mismo inicio, y no sólo qué cadena de consulta se armó.
 *
 * @param filas - Filas que devolvería la tabla.
 * @param opciones - Cómo fallar: `fallarEn` es el número de consulta (desde 1) que responde error.
 * @returns El cliente y las consultas registradas, en orden.
 */
function clienteDeAgenda(filas, { fallarEn = null } = {}) {
  const consultas = [];

  function resolver(consulta) {
    let resultado = [...filas];

    for (const [paso, campo, valor] of consulta.filtros) {
      const limite = Date.parse(valor);

      if (paso === 'gte') {
        resultado = resultado.filter((fila) => Date.parse(fila[campo]) >= limite);
      }

      if (paso === 'lt') {
        resultado = resultado.filter((fila) => Date.parse(fila[campo]) < limite);
      }

      if (paso === 'gt') {
        resultado = resultado.filter((fila) => Date.parse(fila[campo]) > limite);
      }
    }

    if (consulta.llave) {
      const coincidencia = consulta.llave.match(
        /^inicio\.gt\.(.+),and\(inicio\.eq\.(.+),id\.gt\.(.+)\)$/,
      );

      assert.ok(coincidencia, `filtro de llave inesperado: ${consulta.llave}`);

      const [, mayor, igual, idMayor] = coincidencia;
      const instanteMayor = Date.parse(mayor);
      const instanteIgual = Date.parse(igual);

      resultado = resultado.filter(
        (fila) =>
          Date.parse(fila.inicio) > instanteMayor ||
          (Date.parse(fila.inicio) === instanteIgual && fila.id > idMayor),
      );
    }

    resultado = [...resultado].sort((una, otra) => {
      for (const [campo, opciones] of consulta.ordenes) {
        const izquierda = campo === 'inicio' ? Date.parse(una.inicio) : una[campo];
        const derecha = campo === 'inicio' ? Date.parse(otra.inicio) : otra[campo];

        if (izquierda === derecha) {
          continue;
        }

        return (izquierda < derecha ? -1 : 1) * (opciones.ascending ? 1 : -1);
      }

      return 0;
    });

    return consulta.limite === null ? resultado : resultado.slice(0, consulta.limite);
  }

  const cliente = {
    from(tabla) {
      assert.equal(tabla, 'sesiones_clase');

      const consulta = {
        columnas: null,
        filtros: [],
        llave: null,
        ordenes: [],
        limite: null,
      };

      const builder = {
        select(columnas) {
          consulta.columnas = columnas;

          return builder;
        },
        gte(campo, valor) {
          consulta.filtros.push(['gte', campo, valor]);

          return builder;
        },
        lt(campo, valor) {
          consulta.filtros.push(['lt', campo, valor]);

          return builder;
        },
        gt(campo, valor) {
          consulta.filtros.push(['gt', campo, valor]);

          return builder;
        },
        or(expresion) {
          consulta.llave = expresion;

          return builder;
        },
        order(campo, opciones) {
          consulta.ordenes.push([campo, opciones]);

          return builder;
        },
        limit(cantidad) {
          consulta.limite = cantidad;
          consultas.push(consulta);

          if (fallarEn !== null && consultas.length === fallarEn) {
            return Promise.resolve({ data: null, error: { message: 'Sin permiso en el lote' } });
          }

          return Promise.resolve({ data: resolver(consulta), error: null });
        },
      };

      return builder;
    },
  };

  return { cliente, consultas };
}

test('la lectura semanal pide el rango de Lima con el límite superior exclusivo y orden estable', async () => {
  const semana = semanaDeLima(MIERCOLES_10_30_LIMA);
  const { cliente, consultas } = clienteDeAgenda([FILA_AGENDA]);

  const sesiones = await new SupabaseAgendaRepository(cliente).listarEnRango(
    semana.desde,
    semana.hasta,
  );

  assert.equal(consultas.length, 1, 'una semana que entra en un lote se lee de una vez');

  const [consulta] = consultas;

  assert.deepEqual(
    consulta.filtros,
    [
      ['gte', 'inicio', '2026-11-23T05:00:00.000Z'],
      ['lt', 'inicio', '2026-11-30T05:00:00.000Z'],
    ],
    'el domingo completo entra y el lunes siguiente queda fuera: el tope es exclusivo',
  );
  assert.deepEqual(
    consulta.ordenes,
    [
      ['inicio', { ascending: true }],
      ['id', { ascending: true }],
    ],
    'el orden agrega el id para que los inicios repetidos no se pisen entre lotes',
  );
  assert.equal(consulta.llave, null, 'el primer lote no lleva llave');

  assert.deepEqual(sesiones, [
    {
      id: 'sesion-1',
      inicio: '2026-11-25T23:30:00+00:00',
      fin: '2026-11-26T00:30:00+00:00',
      cupo: 18,
      sala: 'Sala A',
      instructorId: 'coach-1',
      claseNombre: 'Spinning',
      claseCodigo: 'SPIN',
    },
  ]);
});

test('la lectura semanal trae la semana completa aunque supere el tamaño de un lote', async () => {
  const semana = semanaDeLima(MIERCOLES_10_30_LIMA);
  const filas = filasDeSemana(250);
  const { cliente, consultas } = clienteDeAgenda(filas);

  const sesiones = await new SupabaseAgendaRepository(cliente).listarEnRango(
    semana.desde,
    semana.hasta,
  );

  assert.equal(sesiones.length, 250, 'no se pierde ninguna sesión de una semana cargada');
  assert.equal(new Set(sesiones.map((sesion) => sesion.id)).size, 250, 'no se repite ninguna fila');
  assert.deepEqual(
    sesiones.map((sesion) => sesion.id),
    filas.map((fila) => fila.id),
    'el resultado conserva el orden inicio y después id',
  );
  assert.equal(consultas.length, 3, 'lee 120 + 120 + el resto');

  // El corte del primer lote cae dentro de un grupo de inicios iguales.
  assert.equal(filas[119].inicio, filas[120].inicio);
  assert.equal(consultas[0].llave, null);
  assert.equal(
    consultas[1].llave,
    `inicio.gt.${new Date(filas[119].inicio).toISOString()},and(inicio.eq.${new Date(filas[119].inicio).toISOString()},id.gt.${filas[119].id})`,
    'el lote siguiente arranca en la llave (inicio, id) del último leído',
  );
});

test('la lectura semanal termina cuando el lote viene incompleto', async () => {
  const semana = semanaDeLima(MIERCOLES_10_30_LIMA);
  const { cliente, consultas } = clienteDeAgenda(filasDeSemana(240));

  const sesiones = await new SupabaseAgendaRepository(cliente).listarEnRango(
    semana.desde,
    semana.hasta,
  );

  assert.equal(sesiones.length, 240, 'dos lotes completos no se pierden ni se duplican');
  assert.equal(consultas.length, 3, 'pide un lote más y el vacío cierra la lectura');
});

test('la lectura semanal propaga el mensaje del servidor', async () => {
  const semana = semanaDeLima(MIERCOLES_10_30_LIMA);
  const { cliente } = clienteDeAgenda([], { fallarEn: 1 });

  await assert.rejects(
    () => new SupabaseAgendaRepository(cliente).listarEnRango(semana.desde, semana.hasta),
    /^Error: Sin permiso en el lote$/,
  );
});

test('la lectura semanal propaga el error de un lote posterior', async () => {
  const semana = semanaDeLima(MIERCOLES_10_30_LIMA);
  const { cliente } = clienteDeAgenda(filasDeSemana(250), { fallarEn: 2 });

  await assert.rejects(
    () => new SupabaseAgendaRepository(cliente).listarEnRango(semana.desde, semana.hasta),
    /^Error: Sin permiso en el lote$/,
    'un lote que falla no devuelve una semana incompleta como si estuviera completa',
  );
});

test('PRESERVE: listarProximas sigue leyendo con gt, un orden y su tope de Hoy', async () => {
  const desde = new Date('2026-11-23T11:00:00Z');
  const filas = filasDeSemana(250);
  filas[0] = { ...filas[0], clases: [{ nombre: 'Cross', codigo: 'CROSS' }] };

  const { cliente, consultas } = clienteDeAgenda(filas);
  const sesiones = await new SupabaseAgendaRepository(cliente).listarProximas(desde);

  assert.equal(consultas.length, 1, 'Hoy sigue leyendo una sola vez');
  assert.deepEqual(consultas[0].filtros, [['gt', 'inicio', '2026-11-23T11:00:00.000Z']]);
  assert.deepEqual(
    consultas[0].ordenes,
    [['inicio', { ascending: true }]],
    'la lista corta de Hoy no gana el desempate por id',
  );
  assert.equal(consultas[0].llave, null, 'Hoy no pagina por lotes');
  assert.equal(sesiones.length, 120, 'el tope de la lista corta de Hoy no cambia');
  assert.equal(sesiones[0].claseNombre, 'Cross');
  assert.equal(sesiones[0].claseCodigo, 'CROSS');
});

test('la clave semanal lleva la fecha y conserva el prefijo que invalidan las mutaciones', () => {
  const actual = semanaDeLima(MIERCOLES_10_30_LIMA);
  const siguiente = desplazarSemana(actual, 1, MIERCOLES_10_30_LIMA);

  assert.deepEqual(claveAgendaSemanal(actual), [
    ...claveAgendaAdministracion,
    'semana',
    '2026-11-23T05:00:00.000Z',
    '2026-11-30T05:00:00.000Z',
  ]);
  assert.notDeepEqual(claveAgendaSemanal(actual), claveAgendaSemanal(siguiente));
  assert.deepEqual(
    claveAgendaSemanal(siguiente).slice(0, claveAgendaAdministracion.length),
    [...claveAgendaAdministracion],
    'invalidar la agenda invalida cualquier semana ya leída',
  );
});

test('la lectura semanal consulta el rango de la semana elegida', async () => {
  const semana = desplazarSemana(semanaDeLima(MIERCOLES_10_30_LIMA), 1, MIERCOLES_10_30_LIMA);
  const { cliente, consultas } = clienteDeAgenda([]);

  globalThis.__clienteSupabaseDePrueba = cliente;
  registro.consultas.length = 0;

  const consulta = useSesionesAgendaSemanal(semana);

  assert.equal(registro.consultas.length, 1, 'la pantalla monta una sola lectura de la semana');
  assert.deepEqual(registro.consultas[0].queryKey, claveAgendaSemanal(semana));
  assert.equal(typeof consulta.refetch, 'function');

  await registro.consultas[0].queryFn();

  assert.deepEqual(consultas[0].filtros, [
    ['gte', 'inicio', '2026-11-30T05:00:00.000Z'],
    ['lt', 'inicio', '2026-12-07T05:00:00.000Z'],
  ]);
});

test('PRESERVE: las cuatro mutaciones siguen invalidando la agenda por su clave base', () => {
  const mutaciones = [
    ['crear', useCrearSesiones],
    ['cancelar', useCancelarSesion],
    ['actualizar', useActualizarSesion],
    ['cupos', useAbrirCupos],
  ];

  for (const [nombre, hook] of mutaciones) {
    registro.invalidaciones.length = 0;

    const mutacion = hook();

    assert.equal(mutacion.retry, false, `«${nombre}» no reintenta la escritura`);

    mutacion.onSuccess();

    assert.deepEqual(
      registro.invalidaciones,
      [{ queryKey: claveAgendaAdministracion }],
      `«${nombre}» invalida la agenda —y con ella las semanas ya leídas—`,
    );
  }
});
