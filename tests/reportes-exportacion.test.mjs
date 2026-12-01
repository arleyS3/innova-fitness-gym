import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

/**
 * La exportación de reportes vive en `.ts` con alias `@/`. Los ganchos resuelven las rutas como el
 * empaquetador y cambian el cliente de Supabase por un doble sin red, así la prueba ejecuta el
 * repositorio y el hook reales: lo que se mira es el mensaje que termina viendo quien exporta.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/** Cliente de Supabase falso: responde por nombre de RPC y anota cada llamada. */
const urlClienteSupabase = `data:text/javascript,${encodeURIComponent(`
const estado = { respuestas: new Map(), llamadas: [] };

export function definirRespuestaRpc(nombre, respuesta) {
  estado.respuestas.set(nombre, respuesta);
}

export function llamadasRpc() {
  return estado.llamadas;
}

export function reiniciarClienteFalso() {
  estado.respuestas.clear();
  estado.llamadas.length = 0;
}

export function obtenerClienteSupabase() {
  return {
    rpc: async (nombre, parametros) => {
      estado.llamadas.push({ nombre, parametros });

      return estado.respuestas.get(nombre) ?? { data: [], error: null };
    },
  };
}
`)}`;

/** Doble mínimo de `@tanstack/react-query`: la prueba no monta componentes. */
const urlReactQuery = `data:text/javascript,${encodeURIComponent(`
export function useMutation(opciones) {
  return opciones;
}
`)}`;

const dobles = new Map([
  ['@/services/supabaseClient', urlClienteSupabase],
  // El hook sólo se importa para leer su traducción de errores: la mutación no se ejecuta.
  ['@tanstack/react-query', urlReactQuery],
]);

/**
 * Busca el archivo real de un especificador, probando las extensiones del proyecto.
 *
 * @param {string} base - Ruta absoluta sin extensión.
 * @returns La ruta del archivo, o `null` si no existe.
 */
function archivoDeModulo(base) {
  const candidatos = [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')];

  return candidatos.find((candidato) => existsSync(candidato)) ?? null;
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
});

const clienteFalso = await import(urlClienteSupabase);
const { detalleCobrosMes, ingresosPorPlan, resumenIngresos } =
  await import('../src/features/administracion/data/reportesRepositorio.ts');
const { MENSAJE_MIGRACION_EXPORTACION, mensajeErrorExportacion } =
  await import('../src/features/administracion/hooks/useExportarCobros.ts');

/** Texto exacto que se muestra cuando la migración no está aplicada en el proyecto. */
const MENSAJE_MIGRACION =
  'La exportación todavía no está habilitada en este proyecto: falta aplicar la migración de la base.';

/** Texto crudo que responde PostgREST cuando la función no existe en el proyecto. */
const CRUDO_POSTGREST =
  'Could not find the function public.detalle_cobros_mes(p_mes) in the schema cache';

/** Pantalla con los espacios normalizados para poder mirar su estructura. */
const FUENTE_PANTALLA = readFileSync(
  'src/features/administracion/screens/PantallaReportes.tsx',
  'utf8',
).replace(/\s+/g, ' ');

/**
 * Recorta la fuente entre dos marcas, para leer por separado cada bloque de la pantalla.
 *
 * @param {string} inicio - Marca donde arranca el bloque.
 * @param {string} fin - Marca donde termina el bloque.
 * @returns El fragmento de fuente entre ambas marcas.
 */
function entre(inicio, fin) {
  const desde = FUENTE_PANTALLA.indexOf(inicio);

  assert.ok(desde >= 0, `la pantalla no tiene ${inicio}`);

  const hasta = FUENTE_PANTALLA.indexOf(fin, desde + inicio.length);

  assert.ok(hasta > desde, `la pantalla no tiene ${fin} después de ${inicio}`);

  return FUENTE_PANTALLA.slice(desde, hasta);
}

/** Error con la forma que entrega PostgREST: mensaje y código. */
function falloPostgrest(mensaje, codigo) {
  const fallo = new Error(mensaje);

  fallo.code = codigo;

  return fallo;
}

test('la falta de la función de detalle se traduce al mensaje de migración pendiente', () => {
  assert.equal(MENSAJE_MIGRACION_EXPORTACION, MENSAJE_MIGRACION);
  assert.equal(
    mensajeErrorExportacion(falloPostgrest(CRUDO_POSTGREST, 'PGRST202')),
    MENSAJE_MIGRACION,
  );
});

test('el texto de PostgREST se reconoce aunque el error llegue sin código', () => {
  assert.equal(mensajeErrorExportacion(new Error(CRUDO_POSTGREST)), MENSAJE_MIGRACION);
  assert.equal(
    mensajeErrorExportacion(
      new Error('Could not find the function public.detalle_cobros_mes(p_mes)'),
    ),
    MENSAJE_MIGRACION,
  );
});

test('ningún camino de exportación muestra el texto crudo en inglés de PostgREST', () => {
  const crudos = [
    falloPostgrest(CRUDO_POSTGREST, 'PGRST202'),
    new Error(CRUDO_POSTGREST),
    falloPostgrest(CRUDO_POSTGREST, undefined),
    { code: 'PGRST202', message: CRUDO_POSTGREST },
  ];

  for (const crudo of crudos) {
    const mensaje = mensajeErrorExportacion(crudo);

    assert.equal(mensaje, MENSAJE_MIGRACION);
    assert.doesNotMatch(mensaje, /schema cache/i);
    assert.doesNotMatch(mensaje, /could not find the function/i);
    assert.doesNotMatch(mensaje, /PGRST/);
  }
});

test('otro error de exportación conserva el mensaje del servidor', () => {
  assert.equal(
    mensajeErrorExportacion(new Error('Permiso para exportar reportes requerido')),
    'Permiso para exportar reportes requerido',
  );
  assert.equal(
    mensajeErrorExportacion('sin forma de error'),
    'No se pudo exportar el detalle de cobros.',
  );
});

test('el repositorio del detalle conserva el código de PostgREST que permite traducirlo', async () => {
  clienteFalso.reiniciarClienteFalso();
  clienteFalso.definirRespuestaRpc('detalle_cobros_mes', {
    data: null,
    error: { code: 'PGRST202', message: CRUDO_POSTGREST },
  });

  const fallo = await detalleCobrosMes('2026-11-01').then(
    () => assert.fail('la lectura del detalle tenía que fallar'),
    (error) => error,
  );

  assert.deepEqual(clienteFalso.llamadasRpc(), [
    { nombre: 'detalle_cobros_mes', parametros: { p_mes: '2026-11-01' } },
  ]);
  assert.equal(mensajeErrorExportacion(fallo), MENSAJE_MIGRACION);
});

test('el resumen y las cifras del mes siguen leyéndose igual', async () => {
  clienteFalso.reiniciarClienteFalso();
  clienteFalso.definirRespuestaRpc('resumen_ingresos', {
    data: [{ cobros: 3, monto: '539.34', ticket_promedio: '179.78', socios_vigentes: 12 }],
    error: null,
  });
  clienteFalso.definirRespuestaRpc('ingresos_por_plan', {
    data: [
      { plan: 'Plan Full', cobros: 2, monto: '359.34' },
      { plan: 'Plan Básico', cobros: 1, monto: '180.00' },
    ],
    error: null,
  });

  assert.deepEqual(await resumenIngresos('2026-11-01'), {
    cobros: 3,
    monto: 539.34,
    ticketPromedio: 179.78,
    sociosVigentes: 12,
  });
  assert.deepEqual(await ingresosPorPlan('2026-11-01'), [
    { plan: 'Plan Full', cobros: 2, monto: 359.34 },
    { plan: 'Plan Básico', cobros: 1, monto: 180 },
  ]);
  assert.deepEqual(clienteFalso.llamadasRpc(), [
    { nombre: 'resumen_ingresos', parametros: { p_mes: '2026-11-01' } },
    { nombre: 'ingresos_por_plan', parametros: { p_mes: '2026-11-01' } },
  ]);
});

test('el bloque de página muestra solo el error del resumen y ofrece reintentar', () => {
  const bloquePagina = entre('{error ? (', '{cargando ?');

  assert.match(bloquePagina, /\{error\.message\}/);
  assert.match(bloquePagina, /onPress=\{\(\) => void recargar\(\)\}/);
  assert.match(bloquePagina, />Reintentar</);
  assert.doesNotMatch(
    bloquePagina,
    /errorExportacion/,
    'el error de la exportación no puede ocupar el bloque de página del resumen',
  );
});

test('el error de exportación se pinta junto al botón Exportar, no como banner de página', () => {
  const zonaExportacion = entre('<View style={estilos.filaMes}>', '{aviso ?');

  assert.match(zonaExportacion, /titulo="Exportar"/);
  assert.match(zonaExportacion, /\{errorExportacion \? \(/);
  assert.ok(
    zonaExportacion.indexOf('titulo="Exportar"') < zonaExportacion.indexOf('{errorExportacion ? ('),
    'el aviso de la exportación va después del botón que lo provoca',
  );
  assert.doesNotMatch(
    zonaExportacion,
    /estilos\.bloqueError/,
    'la exportación usa su propio aviso, no el bloque rojo de la lectura del resumen',
  );
  assert.equal(
    FUENTE_PANTALLA.match(/\{errorExportacion \? \(/g)?.length,
    1,
    'el error de exportación se pinta una sola vez',
  );
});

test('la pantalla traduce el fallo de la exportación antes de mostrarlo', () => {
  assert.match(FUENTE_PANTALLA, /setErrorExportacion\(\s*mensajeErrorExportacion\(fallo\)/);
  assert.match(
    FUENTE_PANTALLA,
    /import \{ mensajeErrorExportacion, useExportarCobros \} from '\.\.\/hooks\/useExportarCobros';/,
  );
});

test('el resumen, las cifras y el estado del botón no cambian', () => {
  assert.match(FUENTE_PANTALLA, /cargando=\{exportando\}/);
  assert.match(FUENTE_PANTALLA, /currency: 'PEN'/);
  assert.match(FUENTE_PANTALLA, /maximumFractionDigits: 2/);
  assert.match(FUENTE_PANTALLA, /\{resumen\.cobros\}/);
  assert.match(FUENTE_PANTALLA, /MONEDA\.format\(resumen\.monto\)/);
  assert.match(FUENTE_PANTALLA, /MONEDA\.format\(resumen\.ticketPromedio\)/);
  assert.match(FUENTE_PANTALLA, /\{resumen\.sociosVigentes\}/);
  assert.match(FUENTE_PANTALLA, /\{cargando \? <Esqueleto/);
  assert.match(FUENTE_PANTALLA, /porPlan\.map\(/);
});
