import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';

import { sesionesPrevistas } from '../src/features/administracion/domain/agenda.ts';

/**
 * La vista previa del alta contra lo que el alta guarda de verdad.
 *
 * Las pruebas de contrato leen la fuente y las de la pantalla montan el componente; ésta guarda
 * con el repositorio real —cliente de Supabase falso, sin red— y compara, caso por caso, la
 * cuenta que anuncia la vista previa con las filas que se insertan. Lo que se cubre es la
 * promesa del formulario: «se van a crear N sesiones» tiene que ser N.
 *
 * El repositorio importa el dominio sin extensión, así que los ganchos resuelven esos
 * especificadores como el empaquetador y compilan el TypeScript con esbuild.
 */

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
    const base =
      especificador.startsWith('.') && contexto.parentURL?.startsWith('file:')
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

/** Lunes 6 de enero de 2031: la fecha inicial de los casos. */
const FECHA = '2031-01-06';

/** Hora de la sesión, la misma que trae el alta por defecto. */
const HORA = '18:30';

/** Instructor y clase de los casos: el repositorio no los valida. */
const ENTRADA_BASE = {
  claseId: 'clase-1',
  instructorId: 'coach-1',
  sala: null,
  cupo: 18,
  duracionMinutos: 60,
};

/**
 * Cliente de Supabase falso que registra las filas insertadas en `sesiones_clase`.
 *
 * @param filas - Lista donde el cliente acumula lo que el alta manda guardar.
 * @returns El cliente con la cadena `from().insert().select()` que usa el repositorio.
 */
function clienteQueGuarda(filas) {
  return {
    from: (tabla) => ({
      insert: (entrantes) => {
        assert.equal(tabla, 'sesiones_clase');

        return {
          select: () => {
            filas.push(...entrantes);

            return {
              data: entrantes.map((_, indice) => ({ id: `sesion-${filas.length + indice}` })),
              error: null,
            };
          },
        };
      },
    }),
  };
}

/**
 * Guarda un borrador del alta y devuelve lo que la vista previa habría anunciado.
 *
 * El borrador se arma como lo entrega la pantalla: la fecha y la hora por separado, los días
 * elegidos y el corte tal como lo deja el control de fecha, vacío si todavía no se eligió.
 *
 * @param borrador - Días elegidos y corte del formulario.
 * @returns La cuenta guardada, las filas insertadas y los inicios previstos.
 */
async function guardarYPrever({ dias = [], hasta = '' } = {}) {
  const filas = [];
  const entrada = {
    ...ENTRADA_BASE,
    fecha: FECHA,
    hora: HORA,
    dias,
    hasta: hasta === '' ? null : hasta,
  };
  const guardadas = await new SupabaseAgendaRepository(clienteQueGuarda(filas)).crear(entrada);

  return {
    guardadas,
    filas,
    previstas: sesionesPrevistas(`${FECHA}T${HORA}:00`, dias, hasta),
  };
}

test('una sola sesión sin días se guarda como una y la vista previa anuncia una', async () => {
  // El formulario dice «Sin días elegidos se crea una sola sesión»: la vista previa no puede
  // anunciar «0 sesiones» y guardar una.
  const { guardadas, filas, previstas } = await guardarYPrever({ dias: [], hasta: '' });

  assert.equal(guardadas, 1, 'el alta no guardó la sesión única');
  assert.equal(
    previstas.length,
    1,
    `la vista previa anunció ${previstas.length} sesiones para una sola sesión`,
  );
  assert.deepEqual(
    filas.map((fila) => fila.inicio),
    previstas,
    'la vista previa no muestra el inicio que se guarda',
  );
});

test('la vista previa cuenta las mismas sesiones que se guardan', async () => {
  // Estados que el formulario puede guardar: la validación exige el corte solo cuando hay días
  // elegidos, así que la serie sin corte —que guardar rechaza— no entra en la matriz.
  const casos = [
    { nombre: 'una sola sesión', dias: [], hasta: '' },
    { nombre: 'serie con el corte en el último lunes elegido', dias: [1], hasta: '2031-01-13' },
    { nombre: 'serie con el corte en el primer domingo elegido', dias: [0], hasta: '2031-01-12' },
    { nombre: 'serie con el corte entre dos días elegidos', dias: [3, 5], hasta: '2031-01-10' },
    { nombre: 'serie con el corte después del último día elegido', dias: [1], hasta: '2031-01-08' },
    {
      nombre: 'serie que se corta en el tope de sesenta',
      dias: [0, 1, 2, 3, 4, 5, 6],
      hasta: '2032-12-31',
    },
  ];

  for (const caso of casos) {
    const { guardadas, filas, previstas } = await guardarYPrever(caso);

    assert.ok(guardadas > 0, `${caso.nombre}: el alta no guardó la serie`);
    assert.equal(
      previstas.length,
      filas.length,
      `${caso.nombre}: la vista previa anunció ${previstas.length} y se guardaron ${filas.length}`,
    );
    assert.deepEqual(
      filas.map((fila) => fila.inicio),
      previstas,
      `${caso.nombre}: la vista previa no muestra los inicios que se guardan`,
    );
  }
});
