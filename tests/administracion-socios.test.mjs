import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { QueryClient } from '@tanstack/react-query';

import { SupabaseSocioRepository } from '../src/features/administracion/data/SupabaseSocioRepository.ts';

const FILA_SOCIO = {
  user_id: 'socio-1',
  nombre: 'Lucía Ramírez',
  plan: 'Pro',
  estado: 'vigente',
  vigente_hasta: '2026-11-12',
};

test('lista los socios traducidos al dominio', async () => {
  let llamado = null;
  const cliente = {
    rpc(nombre) {
      llamado = nombre;
      return Promise.resolve({ data: [FILA_SOCIO], error: null });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);
  const socios = await repositorio.listar();

  assert.equal(llamado, 'listar_socios_membresia');
  assert.deepEqual(socios, [
    {
      userId: 'socio-1',
      nombre: 'Lucía Ramírez',
      plan: 'Pro',
      estado: 'vigente',
      vigenteHasta: '2026-11-12',
    },
  ]);
});

test('un socio sin plan conserva el estado y no inventa un plan', async () => {
  const cliente = {
    rpc() {
      return Promise.resolve({
        data: [{ ...FILA_SOCIO, plan: null, estado: 'sin membresía', vigente_hasta: null }],
        error: null,
      });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);
  const [socio] = await repositorio.listar();

  assert.equal(socio.plan, null);
  assert.equal(socio.estado, 'sin membresía');
  assert.equal(socio.vigenteHasta, null);
});

test('registra el cobro con el monto del plan y el método elegido', async () => {
  let llamada = null;
  const cliente = {
    rpc(nombre, argumentos) {
      llamada = [nombre, argumentos];
      return Promise.resolve({ data: 'membresia-1', error: null });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);
  await repositorio.cobrar({
    socioId: 'socio-1',
    planId: 'plan-1',
    precio: 149,
    metodo: 'efectivo',
    referencia: null,
  });

  assert.deepEqual(llamada, [
    'registrar_membresia_y_pago',
    {
      p_user_id: 'socio-1',
      p_plan_id: 'plan-1',
      p_monto: 149,
      p_metodo: 'efectivo',
      p_referencia: null,
    },
  ]);
});

test('propaga el mensaje del servidor cuando el cobro falla', async () => {
  const cliente = {
    rpc() {
      return Promise.resolve({
        data: null,
        error: { message: 'El pago debe cubrir el precio total' },
      });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);

  await assert.rejects(
    () =>
      repositorio.cobrar({
        socioId: 'socio-1',
        planId: 'plan-1',
        precio: 1,
        metodo: 'efectivo',
        referencia: 'caja-01',
      }),
    /precio total/,
  );
});

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

const PANTALLA_SOCIOS = leer(
  'src/features/administracion/screens/PantallaMembresiasAdministracion.tsx',
);

/** Bloque de una función de la pantalla, desde su declaración hasta la llave que la cierra. */
const bloque = (codigo, nombre) =>
  codigo.match(
    new RegExp(`const ${nombre} = (?:async )?\\(\\) => \\{([\\s\\S]*?)\\n {2}\\};`),
  )?.[1] ?? '';

/** Llamada a `avisar` que menciona el texto dado, ya sin espacios repetidos. */
const avisoCon = (codigo, texto) =>
  [...codigo.matchAll(/avisar\(\{[\s\S]*?\}\)/g)]
    .map((llamada) => sinEspacios(llamada[0]))
    .find((llamada) => llamada.includes(texto)) ?? '';

const ENVIAR_COBRO = bloque(PANTALLA_SOCIOS, 'enviarCobro');

test('registrar un cobro avisa el resultado con el nombre del socio', () => {
  const aviso = avisoCon(ENVIAR_COBRO, 'Cobro registrado');
  const codigo = sinEspacios(ENVIAR_COBRO);
  const exito = codigo.slice(codigo.indexOf('onSuccess'), codigo.indexOf('onError'));

  assert.ok(aviso, 'registrar un cobro no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado del cobro es un éxito');
  assert.match(aviso, /detalle: cobro\.socio\.nombre/, 'el aviso nombra al socio cobrado');
  assert.ok(
    !codigo.includes('`Cobro registrado a '),
    'el nombre del socio va en el detalle, no pegado al mensaje',
  );
  assert.ok(exito.includes('cerrarPaneles()'), 'el éxito del cobro cierra el panel');
});

test('S13: el rechazo del cobro se queda inline y no cierra el panel', () => {
  const codigo = sinEspacios(ENVIAR_COBRO);
  const exito = codigo.slice(codigo.indexOf('onSuccess'), codigo.indexOf('onError'));
  const fallo = codigo.slice(codigo.indexOf('onError'));

  assert.match(
    fallo,
    /setErrorCobro\(error\.message\)/,
    'el rechazo del cobro se muestra inline junto al total',
  );
  assert.ok(
    !avisoCon(ENVIAR_COBRO, 'No se pudo registrar el cobro'),
    'el mismo rechazo no se repite en el aviso flotante',
  );
  assert.ok(!fallo.includes('cerrarPaneles()'), 'el panel sigue abierto con lo elegido');
  assert.ok(exito.includes('cerrarPaneles()'), 'el éxito sí cierra el panel');
});

test('el panel de cobro limpia el rechazo al abrir, cerrar y enviar', () => {
  const cerrar = sinEspacios(bloque(PANTALLA_SOCIOS, 'cerrarPaneles'));
  const enviar = sinEspacios(ENVIAR_COBRO);

  assert.match(cerrar, /setErrorCobro\(null\)/, 'al cerrar, el rechazo se descarta');
  assert.match(
    sinEspacios(PANTALLA_SOCIOS),
    /const abrirCobro = \(socio: SocioMembresia\) => \{ cerrarPaneles\(\);/,
    'al abrir otro cobro, el rechazo anterior no sigue',
  );
  assert.match(
    enviar.slice(0, enviar.indexOf('cobrar.mutate(')),
    /setErrorCobro\(null\)/,
    'al enviar de nuevo, el rechazo anterior se limpia antes de llamar al servidor',
  );
  assert.match(
    sinEspacios(PANTALLA_SOCIOS),
    /\{errorCobro \? <Text style=\{estilos\.errorGeneral\}>\{errorCobro\}<\/Text> : null\}/,
    'el panel de cobro muestra su rechazo inline, antes de las acciones',
  );
});

test('la validación del cobro se queda inline y no sube al aviso', () => {
  const envio = sinEspacios(ENVIAR_COBRO);

  assert.match(envio, /setErrorCobro\('Elegí un plan para cobrar'\)/);
  assert.ok(
    !avisoCon(ENVIAR_COBRO, 'Elegí un plan para cobrar'),
    'el error de validación no se muestra como aviso flotante',
  );
});

test('la fila de socio cobra con el botón de icono y conserva el nombre accesible', () => {
  const accion = sinEspacios(PANTALLA_SOCIOS).match(/<BotonIcono ([\s\S]*?)\/>/);

  assert.ok(accion, 'la fila de socio no dibuja un BotonIcono');
  assert.match(accion[1], /icono="cobrar"/, 'la acción de la fila es cobrar');
  assert.match(
    accion[1],
    /etiqueta=\{`Cobrar membresía a \$\{socio\.nombre\}`\}/,
    'el nombre accesible nombra al socio de la fila',
  );
  assert.match(accion[1], /alPresionar=\{\(\) => abrirCobro\(socio\)\}/, 'abre el cobro del socio');
  assert.match(
    accion[1],
    /pista="Cobrar"/,
    'el tooltip tiene que decir la acción en una palabra, no el nombre del socio',
  );
});

test('la fila de socio ya no repite «Cobrar» como texto y conserva su estado', () => {
  const texto = sinEspacios(PANTALLA_SOCIOS);

  assert.ok(!texto.includes('>Cobrar</Text>'), 'la acción de la fila ya no es texto');
  assert.ok(!texto.includes('textoCobrar'), 'estilos.textoCobrar ya no se usa');
  assert.ok(!texto.includes('estilos.cobrar,'), 'estilos.cobrar ya no se usa');
  assert.match(texto, /\{socio\.estado\}/, 'el estado de la membresía sigue junto a la acción');
});

/**
 * La pantalla de membresías lee la lista paginada, así que el cobro tiene que invalidar esa clave
 * y no todo `administracion`. Los ganchos resuelven `@/` como el empaquetador y cambian React
 * Query por un doble que anota cada invalidación: la prueba ejecuta el hook real y mira qué pidió
 * refrescar, y después comprueba con el cliente de consultas real qué consultas alcanzan esas
 * claves.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/** Cliente de Supabase falso: la prueba no habla con la red. */
const urlClienteSupabase = `data:text/javascript,${encodeURIComponent(`
export function obtenerClienteSupabase() {
  return { rpc: async () => ({ data: [], error: null }) };
}
`)}`;

/** Doble de React Query: no monta componentes y anota las claves que se invalidan. */
const urlReactQuery = `data:text/javascript,${encodeURIComponent(`
const estado = { invalidaciones: [] };

export function invalidacionesDePrueba() {
  return estado.invalidaciones;
}

export function reiniciarInvalidaciones() {
  estado.invalidaciones.length = 0;
}

export function useQueryClient() {
  return {
    invalidateQueries: async ({ queryKey }) => {
      estado.invalidaciones.push(queryKey);
    },
  };
}

export function useQuery(opciones) {
  return opciones;
}

export function useInfiniteQuery(opciones) {
  return opciones;
}

export function useMutation(opciones) {
  return opciones;
}
`)}`;

const dobles = new Map([
  ['@/services/supabaseClient', urlClienteSupabase],
  ['@tanstack/react-query', urlReactQuery],
]);

/**
 * Busca el archivo real de un especificador, probando las extensiones del proyecto.
 *
 * @param {string} base - Ruta absoluta sin extensión.
 * @returns {string | null} La ruta del archivo, o `null` si no existe.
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

const { useCobrarMembresia, claveSociosMembresia } =
  await import('../src/features/administracion/hooks/useSociosMembresia.ts');
const { claveSociosPaginados } =
  await import('../src/features/administracion/hooks/useSociosPaginados.ts');
const { clavePlanesAdministracion } =
  await import('../src/features/administracion/hooks/usePlanesAdministracion.ts');
const { invalidacionesDePrueba, reiniciarInvalidaciones } = await import(urlReactQuery);

/**
 * Corre las claves que el hook pidió invalidar sobre un cliente de consultas real y devuelve, por
 * consulta sembrada, si la invalidación la alcanzó.
 *
 * @param {unknown[][]} invalidaciones - Claves que el hook pidió invalidar.
 * @param {unknown[][]} consultas - Claves de las consultas sembradas en la caché.
 * @returns {Promise<Map<string, boolean>>} Si cada consulta sembrada quedó invalidada.
 */
async function consultasAlcanzadas(invalidaciones, consultas) {
  const cliente = new QueryClient();

  for (const clave of consultas) {
    cliente.setQueryData(clave, []);
  }

  for (const queryKey of invalidaciones) {
    await cliente.invalidateQueries({ queryKey });
  }

  return new Map(
    cliente
      .getQueryCache()
      .getAll()
      .map((consulta) => [JSON.stringify(consulta.queryKey), consulta.state.isInvalidated]),
  );
}

test('un cobro refresca la lista de socios que lee la pantalla y no los planes', async () => {
  reiniciarInvalidaciones();

  await useCobrarMembresia().onSuccess();

  const alcanzadas = await consultasAlcanzadas(invalidacionesDePrueba(), [
    [...claveSociosPaginados, ''],
    [...claveSociosPaginados, 'ramírez'],
    claveSociosMembresia,
    clavePlanesAdministracion,
    ['administracion', 'roles'],
  ]);
  const alcanzada = (clave) => alcanzadas.get(JSON.stringify(clave));

  assert.equal(
    alcanzada([...claveSociosPaginados, '']),
    true,
    'después de un cobro, la primera página de socios se vuelve a pedir',
  );
  assert.equal(
    alcanzada([...claveSociosPaginados, 'ramírez']),
    true,
    'la lista paginada con una búsqueda escrita también se vuelve a pedir',
  );
  assert.equal(
    alcanzada(claveSociosMembresia),
    true,
    'la lista sin paginar que ya usaba el panel sigue refrescándose',
  );
  assert.equal(
    alcanzada(clavePlanesAdministracion),
    false,
    'un cobro no vuelve a pedir los planes',
  );
  assert.equal(
    alcanzada(['administracion', 'roles']),
    false,
    'un cobro no vuelve a pedir los roles ni el resto del panel',
  );
});
