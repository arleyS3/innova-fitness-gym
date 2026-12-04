import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';
import { isValidElement } from 'react';

import { SupabaseProgresoRepository } from '../src/features/progreso/data/SupabaseProgresoRepository.ts';
import { interpretarPesoMedicion } from '../src/features/progreso/domain/medicionPeso.ts';

/**
 * Pesajes editables del socio: corregir un peso mal escrito y borrar una fila equivocada.
 *
 * El repositorio y el dominio se ejecutan de verdad. El historial es un componente con JSX, alias
 * `@/` e imports sin extensión, y depende de React Native, React Query y Supabase, que no se
 * pueden interpretar en Node: los ganchos resuelven las rutas como el empaquetador, cambian esos
 * paquetes por dobles y compilan el JSX con esbuild. Así la prueba dispara los toques reales del
 * componente y observa qué llega al cliente de Supabase.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));
const urlAyudasReact = new URL('./ayudas/reactDePrueba.mjs', import.meta.url).href;
const urlAyudasReactNative = new URL('./ayudas/reactNativeDePrueba.mjs', import.meta.url).href;
const urlAyudasSvg = new URL('./ayudas/reactNativeSvgDePrueba.mjs', import.meta.url).href;
const urlAyudasJsx = new URL('./ayudas/jsxRuntimeDePrueba.mjs', import.meta.url).href;
const urlComponente = new URL(
  '../src/features/progreso/components/HistorialPesajes.tsx',
  import.meta.url,
).href;

/** Carpeta temporal del proceso de prueba: los dobles se escriben ahí y se borran al terminar. */
const carpetaDobles = mkdtempSync(path.join(tmpdir(), 'progreso-pesajes-'));
const urlReactNative = pathToFileURL(path.join(carpetaDobles, 'react-native.mjs')).href;
const urlModulosFalsos = pathToFileURL(path.join(carpetaDobles, 'modulos-falsos.mjs')).href;

after(() => rmSync(carpetaDobles, { force: true, recursive: true }));

/**
 * Doble de `react-native`: los marcadores compartidos más el campo de texto.
 *
 * `TextInput` no está en el doble compartido y el historial lo necesita para corregir un peso.
 */
writeFileSync(
  path.join(carpetaDobles, 'react-native.mjs'),
  [
    `export * from ${JSON.stringify(urlAyudasReactNative)};`,
    '',
    '/** Marcador de `TextInput`: la corrección del pesaje se reconoce por este elemento. */',
    'export function TextInput() {',
    '  return null;',
    '}',
    '',
    '/** Marcador de `Modal`: el diálogo de confirmación del borrado se reconoce por su host. */',
    'export function Modal() {',
    '  return null;',
    '}',
    '',
  ].join('\n'),
);

/**
 * Dobles de `@tanstack/react-query` y del cliente de Supabase.
 *
 * Las mutaciones corren de verdad: `mutate` llama a `mutationFn` y después a `onSuccess`, así la
 * prueba observa la invalidación de caché y la escritura real del repositorio en el mismo toque.
 */
writeFileSync(
  path.join(carpetaDobles, 'modulos-falsos.mjs'),
  [
    '/** Registro de lo que las mutaciones piden a la caché y de lo que se escribe en Supabase. */',
    'export const registroReactQuery = { invalidaciones: [], mutaciones: [] };',
    '',
    '/** Escrituras y lecturas que el repositorio real hace contra el cliente falso. */',
    'export const registroSupabase = [];',
    '',
    '/** Estado del cliente falso: la cuenta con sesión, el error de la base y si la fila existe. */',
    'export const estadoSupabase = { error: null, sinFilas: false, usuario: { id: "usuario-1" } };',
    '',
    '/** Descarta el estado compartido antes de cada prueba. */',
    'export function reiniciarReactQuery() {',
    '  registroReactQuery.invalidaciones = [];',
    '  registroReactQuery.mutaciones = [];',
    '}',
    '',
    '/** Descarta las escrituras registradas y devuelve la sesión a la cuenta de prueba. */',
    'export function reiniciarSupabase() {',
    '  registroSupabase.length = 0;',
    '  estadoSupabase.error = null;',
    '  estadoSupabase.sinFilas = false;',
    '  estadoSupabase.usuario = { id: "usuario-1" };',
    '}',
    '',
    '/** Doble de `useMutation`: guarda la configuración y ejecuta la mutación al invocarla. */',
    'export function useMutation(opciones) {',
    '  const entrada = { llamadas: 0, opciones, variables: undefined };',
    '  registroReactQuery.mutaciones.push(entrada);',
    '',
    '  return {',
    '    error: null,',
    '    isPending: false,',
    '    mutate: (variables, devoluciones) => {',
    '      entrada.llamadas += 1;',
    '      entrada.variables = variables;',
    '',
    '      return Promise.resolve(opciones.mutationFn(variables)).then(',
    '        () => {',
    '          opciones.onSuccess?.();',
    '          devoluciones?.onSuccess?.();',
    '        },',
    '        (fallo) => devoluciones?.onError?.(fallo),',
    '      );',
    '    },',
    '  };',
    '}',
    '',
    '/** Doble de `useQuery`: ninguna prueba del historial depende de una consulta. */',
    'export function useQuery() {',
    '  return { data: undefined, error: null, isPending: true, refetch: async () => {} };',
    '}',
    '',
    '/** Doble de `useQueryClient`: sólo importa qué clave se invalida. */',
    'export function useQueryClient() {',
    '  return {',
    '    invalidateQueries: async (filtro) => {',
    '      registroReactQuery.invalidaciones.push(filtro);',
    '    },',
    '  };',
    '}',
    '',
    '/**',
    ' * Cadena encadenable del cliente falso: registra cada llamada y resuelve lo que responde PostgREST.',
    ' *',
    ' * Un `update` o un `delete` filtrado por `id` devuelve la fila afectada, que es lo que el',
    ' * repositorio cuenta para saber si el pesaje seguía existiendo; las lecturas, las inserciones y',
    ' * los upserts devuelven la lista vacía que esperan los demás dobles. Con `sinFilas` puesto la',
    ' * escritura tampoco alcanza ninguna fila: es el caso en que el pesaje ya no existe.',
    ' */',
    'function crearCadena(tabla) {',
    '  const cadena = {};',
    '  const escritura = { id: null, metodo: null };',
    '  const metodos = [',
    '    "select",',
    '    "eq",',
    '    "neq",',
    '    "gte",',
    '    "lt",',
    '    "order",',
    '    "limit",',
    '    "update",',
    '    "delete",',
    '    "insert",',
    '    "upsert",',
    '  ];',
    '',
    '  for (const metodo of metodos) {',
    '    cadena[metodo] = (...args) => {',
    '      registroSupabase.push({ campo: args[0], metodo, tabla, valor: args[1] });',
    '',
    '      if (metodo === "update" || metodo === "delete") {',
    '        escritura.metodo = metodo;',
    '      }',
    '',
    '      if (metodo === "eq" && args[0] === "id") {',
    '        escritura.id = args[1];',
    '      }',
    '',
    '      return cadena;',
    '    };',
    '  }',
    '',
    '  cadena.then = (resolver, rechazar) =>',
    '    Promise.resolve({',
    '      data: escritura.metodo && escritura.id && !estadoSupabase.sinFilas ? [{ id: escritura.id }] : [],',
    '      error: estadoSupabase.error,',
    '    }).then(resolver, rechazar);',
    '',
    '  return cadena;',
    '}',
    '',
    '/** Doble de `obtenerClienteSupabase`: la misma forma que usan los hooks y el repositorio. */',
    'export function obtenerClienteSupabase() {',
    '  return {',
    '    auth: { getUser: async () => ({ data: { user: estadoSupabase.usuario } }) },',
    '    from: (tabla) => crearCadena(tabla),',
    '    rpc: async (nombre) => {',
    '      registroSupabase.push({ metodo: nombre, tabla: "rpc" });',
    '      return { data: [], error: null };',
    '    },',
    '  };',
    '}',
    '',
  ].join('\n'),
);

/**
 * Doble de `@/components/organisms/AvisoFlotante`.
 *
 * El proveedor real vive en el árbol de la app y usa animaciones y medidas de pantalla que no se
 * montan acá. El doble sólo guarda la petición de `avisar`; la forma de esa petición se compara en
 * la prueba contra el tipo que declara el proveedor real.
 */
writeFileSync(
  path.join(carpetaDobles, 'avisos.mjs'),
  [
    '/** Avisos que el historial pide al proveedor flotante. */',
    'export const registroAvisos = [];',
    '',
    '/** Descarta los avisos registrados antes de cada prueba. */',
    'export function reiniciarAvisos() {',
    '  registroAvisos.length = 0;',
    '}',
    '',
    '/** Doble de `useAvisos`: guarda la petición tal como la recibe el proveedor. */',
    'export function useAvisos() {',
    '  return { avisar: (peticion) => { registroAvisos.push(peticion); } };',
    '}',
    '',
  ].join('\n'),
);

const urlAvisos = pathToFileURL(path.join(carpetaDobles, 'avisos.mjs')).href;

/**
 * Módulos que se sustituyen por un doble.
 *
 * React Native no se interpreta en Node y `react-native-svg` revienta al cargarse fuera de la
 * app (`processColor` no existe): el botón de icono de cada fila importa el paquete real.
 */
const dobles = new Map([
  ['react-native', urlReactNative],
  ['react-native-svg', urlAyudasSvg],
  ['react/jsx-runtime', urlAyudasJsx],
  ['@tanstack/react-query', urlModulosFalsos],
  ['@/services/supabaseClient', urlModulosFalsos],
  ['@/components/organisms/AvisoFlotante', urlAvisos],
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

    // El componente se invoca como función, sin renderizador: usa un `useState` doble.
    if (especificador === 'react' && contexto.parentURL === urlComponente) {
      return { shortCircuit: true, url: urlAyudasReact };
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

const { reiniciarEstadoDePrueba, renderizar } = await import(urlAyudasReact);

/** Pesajes del titular: dos filas con identidad propia. */
const PESAJES = [
  { id: 'medicion-1', medidoEn: '2026-01-08T13:00:00Z', pesoKg: 76.9 },
  { id: 'medicion-2', medidoEn: '2026-06-08T13:00:00Z', pesoKg: 72.4 },
];

/** Módulos dobles, cargados una sola vez. */
let cacheModulosFalsos = null;

/**
 * Carga los dobles de React Query y del cliente de Supabase.
 *
 * @returns El módulo con el registro de escrituras y las funciones de reinicio.
 */
async function modulosFalsos() {
  cacheModulosFalsos ??= await import(urlModulosFalsos);

  return cacheModulosFalsos;
}

/** Marcadores de React Native y el componente del historial, cargados una sola vez. */
const cacheComponente = {};

/**
 * Carga el componente real del historial con sus marcadores.
 *
 * @returns El componente y los marcadores de React Native.
 */
async function cargarHistorial() {
  cacheComponente.reactNative ??= await import(urlReactNative);
  cacheComponente.modulo ??= await import(urlComponente);
  cacheComponente.boton ??= await import('../src/components/atoms/Boton.tsx');
  cacheComponente.icono ??= await import('../src/components/atoms/BotonIcono.tsx');
  cacheComponente.modal ??= await import('../src/components/organisms/ModalDialogo.tsx');
  cacheComponente.avisos ??= await import(urlAvisos);

  return cacheComponente;
}

/** Deja correr las microtareas de `mutate` hasta que la invalidación ya ocurrió. */
async function asentar() {
  for (let vuelta = 0; vuelta < 3; vuelta += 1) {
    await new Promise((resolver) => setImmediate(resolver));
  }
}

/**
 * Junta los elementos del árbol que devuelve un componente.
 *
 * @param arbol - Elemento o lista de elementos devuelta por el componente.
 * @returns Los elementos, en orden de aparición.
 */
function elementosDelArbol(arbol) {
  const encontrados = [];

  /**
   * Recorre un nodo y sus hijos en el orden en que se dibujan.
   *
   * @param nodo - Elemento, lista o texto.
   */
  function visitar(nodo) {
    if (Array.isArray(nodo)) {
      nodo.forEach(visitar);
      return;
    }

    if (!isValidElement(nodo)) {
      return;
    }

    encontrados.push(nodo);
    visitar(nodo.props?.children);
  }

  visitar(arbol);

  return encontrados;
}

/**
 * Lee el texto que dibuja un nodo.
 *
 * @param nodo - Elemento, lista o texto.
 * @returns El texto concatenado del nodo.
 */
function textoDe(nodo) {
  if (typeof nodo === 'string') {
    return nodo;
  }

  if (Array.isArray(nodo)) {
    return nodo.map(textoDe).join('');
  }

  return isValidElement(nodo) ? textoDe(nodo.props?.children) : '';
}

/**
 * Devuelve los textos que dibujan los `Text` del árbol, en orden.
 *
 * Sólo se leen los nodos `Text`: un contenedor concatena el texto de sus hijos y contaría cada
 * rótulo dos veces.
 *
 * @param arbol - Árbol del componente.
 * @returns Los textos dibujados.
 */
function textosDelArbol(arbol) {
  const marcadorTexto = cacheComponente.reactNative?.Text;

  assert.ok(marcadorTexto, 'los marcadores de React Native ya están cargados');

  return elementosDelArbol(arbol)
    .filter((nodo) => nodo.type === marcadorTexto)
    .map((nodo) => textoDe(nodo.props?.children).trim())
    .filter((texto) => texto !== '');
}

/**
 * Busca la única acción etiquetada del árbol.
 *
 * Las acciones de fila son `BotonIcono`: se anuncian con `etiqueta` y actúan por `alPresionar`. Las
 * de texto, como «Cancelar» y «Sí, borrar», siguen siendo `Pressable` con `onPress` y nombre
 * accesible. La props devuelta siempre expone `onPress`, así la prueba dispara el toque igual en
 * los dos casos.
 *
 * @param arbol - Árbol del componente.
 * @param etiqueta - Etiqueta accesible, texto o nombre de la acción.
 * @returns Las props de la acción encontrada, con `onPress` para disparar el toque.
 */
function accion(arbol, etiqueta) {
  const encontradas = elementosDelArbol(arbol).filter(
    (nodo) =>
      (typeof nodo.props?.onPress === 'function' &&
        (nodo.props?.accessibilityLabel === etiqueta || textoDe(nodo).trim() === etiqueta)) ||
      (typeof nodo.props?.alPresionar === 'function' && nodo.props?.etiqueta === etiqueta),
  );

  assert.equal(encontradas.length, 1, `el historial dibuja una sola acción «${etiqueta}»`);

  const props = encontradas[0].props;

  return { ...props, onPress: props.onPress ?? props.alPresionar };
}

/**
 * Busca el botón de confirmación que dibuja el átomo `Boton`.
 *
 * @param arbol - Árbol del componente.
 * @param cargar - Acceso al módulo cargado con el componente.
 * @param titulo - Título del botón.
 * @returns La función que dispara su toque.
 */
function botonDeAccion(arbol, cargar, titulo) {
  const encontrados = elementosDelArbol(arbol).filter(
    (nodo) => nodo.type === cargar.boton.Boton && nodo.props?.titulo === titulo,
  );

  assert.equal(encontrados.length, 1, `el historial dibuja un solo botón «${titulo}»`);

  return encontrados[0].props.alPresionar;
}

/**
 * Devuelve las props del único campo de peso del formulario de corrección.
 *
 * @param arbol - Árbol del componente.
 * @param cargar - Acceso al módulo cargado con el componente.
 * @returns Las props del `TextInput`.
 */
function campoDePeso(arbol, cargar) {
  const encontrados = elementosDelArbol(arbol).filter(
    (nodo) => nodo.type === cargar.reactNative.TextInput,
  );

  assert.equal(encontrados.length, 1, 'la corrección tiene un solo campo de peso');

  return encontrados[0].props;
}

/**
 * Devuelve las props del único diálogo de confirmación del historial.
 *
 * El diálogo es un elemento del árbol: sus props se leen sin montar el modal, así que el título y
 * el mensaje se comparan como texto y las acciones se disparan a mano.
 *
 * @param arbol - Árbol del componente.
 * @param cargar - Acceso al módulo cargado con el componente.
 * @returns Las props del diálogo.
 */
function dialogo(arbol, cargar) {
  const encontrados = elementosDelArbol(arbol).filter(
    (nodo) => nodo.type === cargar.modal.ModalDialogo,
  );

  assert.equal(encontrados.length, 1, 'el historial dibuja un único diálogo de confirmación');

  return encontrados[0].props;
}

/**
 * Dispara una acción del diálogo por su texto.
 *
 * @param arbol - Árbol del componente.
 * @param cargar - Acceso al módulo cargado con el componente.
 * @param titulo - Texto de la acción («Sí, borrar», «Cancelar»).
 * @returns La función que dispara el toque, después de exigir que el diálogo esté abierto.
 */
function accionDelDialogo(arbol, cargar, titulo) {
  const abierto = dialogo(arbol, cargar);

  assert.equal(abierto.visible, true, `el diálogo está abierto para «${titulo}»`);

  const encontrada = (abierto.acciones ?? []).find((candidata) => candidata.titulo === titulo);

  assert.ok(encontrada, `el diálogo ofrece «${titulo}»`);

  return encontrada.alPresionar;
}

/**
 * Campos y tonos que el proveedor real de avisos acepta en `avisar`.
 *
 * El doble de `useAvisos` no adivina la forma de la petición: la prueba lee los tipos del
 * proveedor real y compara lo que el historial pide contra esos campos.
 *
 * @returns Los campos de `PeticionAviso` y los tonos de `TonoAviso`.
 */
function contratoDeAviso() {
  const fuenteAvisos = readFileSync(
    new URL('../src/components/organisms/AvisoFlotante.tsx', import.meta.url),
    'utf8',
  ).replace(/\s+/g, ' ');

  const peticion = fuenteAvisos.match(/export type PeticionAviso = \{(.*?)\};/)?.[1] ?? '';
  const tonos = fuenteAvisos.match(/export type TonoAviso = (.*?);/)?.[1] ?? '';

  assert.ok(peticion, 'el proveedor real declara la petición de `avisar`');
  assert.ok(tonos, 'el proveedor real declara los tonos del aviso');

  return {
    campos: [...peticion.matchAll(/(\w+)\??:/g)].map((campo) => campo[1]),
    tonos: [...tonos.matchAll(/'(\w+)'/g)].map((tono) => tono[1]),
  };
}

/**
 * Monta el historial con los pesajes indicados.
 *
 * @param arbol - Montaje que se quiere dibujar de nuevo.
 * @returns El árbol nuevo.
 */
function dibujar() {
  return renderizar(cacheComponente.modulo.HistorialPesajes, { pesajes: PESAJES });
}

test('la consulta de pesajes pide la identidad de cada fila', async () => {
  const modulos = await modulosFalsos();
  modulos.reiniciarSupabase();

  await new SupabaseProgresoRepository(modulos.obtenerClienteSupabase()).obtenerProgresoPersonal({
    inicioSemana: '2026-11-02T05:00:00.000Z',
    inicioVentana: '2026-05-01T05:00:00.000Z',
  });

  const selecciones = modulos.registroSupabase
    .filter((llamada) => llamada.tabla === 'mediciones_peso' && llamada.metodo === 'select')
    .map((llamada) => llamada.campo);

  assert.deepEqual(
    selecciones,
    ['id, peso_kg, medido_en', 'id, peso_kg, medido_en'],
    'sin la columna `id` el historial no puede direccionar la fila que corrige o borra',
  );
});

test('corregir el peso actualiza sólo el peso de la fila indicada', async () => {
  const modulos = await modulosFalsos();
  modulos.reiniciarSupabase();

  await new SupabaseProgresoRepository(modulos.obtenerClienteSupabase()).corregirMedicionPeso(
    'medicion-2',
    72.46,
  );

  const actualizacion = modulos.registroSupabase.find((llamada) => llamada.metodo === 'update');
  const filtro = modulos.registroSupabase.find(
    (llamada) => llamada.metodo === 'eq' && llamada.campo === 'id',
  );

  assert.equal(actualizacion?.tabla, 'mediciones_peso');
  assert.deepEqual(actualizacion?.campo, { peso_kg: 72.5 });
  assert.deepEqual(
    Object.keys(actualizacion.campo),
    ['peso_kg'],
    'corregir un peso mal escrito no mueve el punto en el tiempo: `medido_en` no se envía',
  );
  assert.equal(filtro?.valor, 'medicion-2', 'la corrección apunta a esa fila y a ninguna otra');
  assert.equal(
    modulos.registroSupabase.filter((llamada) => llamada.metodo === 'eq').length,
    1,
    'la fila se direcciona sólo por su id: el titular lo exige la RLS',
  );
});

test('borrar el pesaje elimina sólo la fila indicada', async () => {
  const modulos = await modulosFalsos();
  modulos.reiniciarSupabase();

  await new SupabaseProgresoRepository(modulos.obtenerClienteSupabase()).borrarMedicionPeso(
    'medicion-1',
  );

  const orden = modulos.registroSupabase.map((llamada) => llamada.metodo);
  const filtro = modulos.registroSupabase.find(
    (llamada) => llamada.metodo === 'eq' && llamada.campo === 'id',
  );

  assert.equal(modulos.registroSupabase[0].tabla, 'mediciones_peso');
  assert.ok(orden.includes('delete'), 'el borrado es un delete de la fila, no un update');
  assert.equal(filtro?.valor, 'medicion-1');
  assert.equal(
    modulos.registroSupabase.filter((llamada) => llamada.metodo === 'eq').length,
    1,
    'la fila se direcciona sólo por su id',
  );
});

test('corregir y borrar sin sesión no escriben nada', async () => {
  const modulos = await modulosFalsos();
  modulos.reiniciarSupabase();
  modulos.estadoSupabase.usuario = null;

  const repositorio = new SupabaseProgresoRepository(modulos.obtenerClienteSupabase());

  await assert.rejects(() => repositorio.corregirMedicionPeso('medicion-1', 70), {
    name: 'ProgresoSinSesionError',
  });
  await assert.rejects(() => repositorio.borrarMedicionPeso('medicion-1'), {
    name: 'ProgresoSinSesionError',
  });
  assert.deepEqual(modulos.registroSupabase, [], 'sin sesión no se toca la tabla del titular');
});

test('propaga el error de Supabase al corregir y al borrar', async () => {
  const modulos = await modulosFalsos();
  modulos.reiniciarSupabase();
  modulos.estadoSupabase.error = { message: 'permiso denegado' };

  const repositorio = new SupabaseProgresoRepository(modulos.obtenerClienteSupabase());

  await assert.rejects(
    () => repositorio.corregirMedicionPeso('medicion-1', 70),
    /permiso denegado/,
  );
  await assert.rejects(() => repositorio.borrarMedicionPeso('medicion-1'), /permiso denegado/);
});

test('una corrección fuera de rango se rechaza en el dominio', () => {
  assert.deepEqual(interpretarPesoMedicion('29'), { error: 'Entre 30 y 400 kg.' });
  assert.deepEqual(interpretarPesoMedicion('400,1'), { error: 'Entre 30 y 400 kg.' });
  assert.deepEqual(interpretarPesoMedicion('72,46'), { pesoKg: 72.46 });
});

test('las dos mutaciones invalidan la clave de progreso que refresca el resto', async () => {
  const modulos = await modulosFalsos();
  const { claveConsultaProgresoPersonal } =
    await import('../src/features/progreso/hooks/useProgresoPersonal.ts');
  const { useBorrarMedicionPeso } =
    await import('../src/features/progreso/hooks/useBorrarMedicionPeso.ts');
  const { useCorregirMedicionPeso } =
    await import('../src/features/progreso/hooks/useCorregirMedicionPeso.ts');

  modulos.reiniciarReactQuery();
  modulos.reiniciarSupabase();

  useCorregirMedicionPeso().mutate({ id: 'medicion-2', pesoKg: 72.46 });
  await asentar();

  assert.deepEqual(modulos.registroReactQuery.invalidaciones, [
    { queryKey: claveConsultaProgresoPersonal },
  ]);

  useBorrarMedicionPeso().mutate('medicion-2');
  await asentar();

  assert.deepEqual(
    modulos.registroReactQuery.invalidaciones,
    [{ queryKey: claveConsultaProgresoPersonal }, { queryKey: claveConsultaProgresoPersonal }],
    'borrar refresca la gráfica, el IMC, el anillo OBJETIVO y la línea de meta por la misma clave',
  );
  assert.deepEqual(claveConsultaProgresoPersonal, ['progreso', 'personal']);
});

test('el historial dibuja una fila por pesaje con su fecha y su peso', async () => {
  const cargar = await cargarHistorial();
  reiniciarEstadoDePrueba();

  const arbol = renderizar(cargar.modulo.HistorialPesajes, { pesajes: PESAJES });
  const textos = textosDelArbol(arbol);
  const accionesDeFila = elementosDelArbol(arbol).filter(
    (nodo) => nodo.type === cargar.icono.BotonIcono,
  );
  // El nombre de cada acción de fila dice a qué pesaje afecta, así se cuenta por fecha.
  const accionesDe = (accion) =>
    accionesDeFila.filter(
      (nodo) =>
        nodo.props.etiqueta.startsWith(accion) &&
        ['08/01', '08/06'].some((fecha) => nodo.props.etiqueta.includes(fecha)),
    );

  assert.equal(accionesDe('Corregir').length, 2, 'una acción por fila');
  assert.equal(accionesDe('Borrar').length, 2, 'una acción por fila');

  for (const fecha of ['08/01', '08/06']) {
    assert.ok(textos.includes(fecha), `la fila muestra la fecha ${fecha}`);
  }

  for (const peso of ['76,9 kg', '72,4 kg']) {
    assert.ok(textos.includes(peso), `la fila muestra el peso ${peso}`);
  }

  assert.ok(
    textos.indexOf('08/01') < textos.indexOf('08/06'),
    'las filas siguen el orden de la serie',
  );
  assert.equal(
    textos.filter((texto) => texto.endsWith(' kg')).length,
    2,
    'no hay filas de más: una por pesaje',
  );
});

test('Corregir precarga el peso guardado y lo guarda sin mover la fecha', async () => {
  const cargar = await cargarHistorial();
  const modulos = await modulosFalsos();
  modulos.reiniciarReactQuery();
  modulos.reiniciarSupabase();
  reiniciarEstadoDePrueba();

  let arbol = dibujar();
  accion(arbol, 'Corregir el pesaje del 08/01').onPress();

  arbol = dibujar();
  assert.equal(campoDePeso(arbol, cargar).value, '76,9', 'el campo arranca con el peso guardado');

  botonDeAccion(arbol, cargar, 'Guardar peso')();
  await asentar();

  const actualizacion = modulos.registroSupabase.find((llamada) => llamada.metodo === 'update');

  assert.deepEqual(actualizacion?.campo, { peso_kg: 76.9 });
  assert.ok(
    modulos.registroSupabase.some(
      (llamada) =>
        llamada.metodo === 'eq' && llamada.campo === 'id' && llamada.valor === 'medicion-1',
    ),
    'la corrección apunta a la fila que se estaba editando',
  );

  arbol = dibujar();
  assert.equal(
    elementosDelArbol(arbol).filter((nodo) => nodo.type === cargar.reactNative.TextInput).length,
    0,
    'al guardar, el formulario se cierra',
  );
});

test('una corrección fuera de rango no llega a Supabase', async () => {
  const cargar = await cargarHistorial();
  const modulos = await modulosFalsos();
  modulos.reiniciarReactQuery();
  modulos.reiniciarSupabase();
  reiniciarEstadoDePrueba();

  let arbol = dibujar();
  accion(arbol, 'Corregir el pesaje del 08/06').onPress();

  arbol = dibujar();
  campoDePeso(arbol, cargar).onChangeText('29');

  arbol = dibujar();
  botonDeAccion(arbol, cargar, 'Guardar peso')();
  await asentar();

  arbol = dibujar();

  assert.deepEqual(
    modulos.registroSupabase.filter((llamada) => llamada.metodo === 'update'),
    [],
    'el dominio corta antes de escribir',
  );
  assert.ok(
    textosDelArbol(arbol).includes('Entre 30 y 400 kg.'),
    'el error del dominio se muestra en español',
  );
  assert.equal(
    elementosDelArbol(arbol).filter((nodo) => nodo.type === cargar.reactNative.TextInput).length,
    1,
    'el formulario sigue abierto para corregir el valor',
  );
});

test('el tacho abre el diálogo y no borra hasta confirmar', async () => {
  const cargar = await cargarHistorial();
  const modulos = await modulosFalsos();
  modulos.reiniciarReactQuery();
  modulos.reiniciarSupabase();
  cargar.avisos.reiniciarAvisos();
  reiniciarEstadoDePrueba();

  let arbol = dibujar();
  accion(arbol, 'Borrar el pesaje del 08/01').onPress();

  arbol = dibujar();
  const confirmacion = dialogo(arbol, cargar);

  assert.equal(confirmacion.visible, true, 'el tacho abre el diálogo de confirmación');
  assert.equal(
    confirmacion.titulo,
    '¿Borrar el pesaje del 08/01?',
    'el diálogo nombra el pesaje que va a borrar',
  );
  assert.equal(confirmacion.mensaje, 'No se puede deshacer.', 'el diálogo dice la consecuencia');
  assert.deepEqual(
    (confirmacion.acciones ?? []).map((candidata) => candidata.titulo),
    ['Sí, borrar', 'Cancelar'],
    'el diálogo ofrece la acción destructiva y la salida',
  );
  assert.deepEqual(
    modulos.registroSupabase.filter((llamada) => llamada.metodo === 'delete'),
    [],
    'abrir el diálogo no borra nada por su cuenta',
  );
  assert.deepEqual(modulos.registroReactQuery.invalidaciones, [], 'y no refresca la consulta');
  assert.deepEqual(cargar.avisos.registroAvisos, [], 'ni avisa un resultado que no ocurrió');

  // La confirmación de dos pasos en la fila ya no existe: decidir es tarea del diálogo.
  assert.equal(
    elementosDelArbol(arbol).some((nodo) => textoDe(nodo).trim() === 'Sí, borrar'),
    false,
    'la fila ya no dibuja su «Sí, borrar»: la decisión vive en el diálogo',
  );
});

test('cancelar el diálogo no borra nada', async () => {
  const cargar = await cargarHistorial();
  const modulos = await modulosFalsos();
  modulos.reiniciarReactQuery();
  modulos.reiniciarSupabase();
  cargar.avisos.reiniciarAvisos();
  reiniciarEstadoDePrueba();

  let arbol = dibujar();
  accion(arbol, 'Borrar el pesaje del 08/06').onPress();

  arbol = dibujar();
  accionDelDialogo(arbol, cargar, 'Cancelar')();
  await asentar();

  arbol = dibujar();

  assert.deepEqual(
    modulos.registroSupabase.filter((llamada) => llamada.metodo === 'delete'),
    [],
    'cancelar descarta la acción destructiva',
  );
  assert.deepEqual(modulos.registroReactQuery.invalidaciones, [], 'y no refresca nada');
  assert.deepEqual(cargar.avisos.registroAvisos, [], 'ni avisa un borrado que no ocurrió');
  assert.equal(dialogo(arbol, cargar).visible, false, 'el diálogo se cierra');

  // Cancelar deja la fila como estaba: el pesaje vuelve a ofrecer sus dos acciones de fila.
  const accionesDeFila = elementosDelArbol(arbol).filter(
    (nodo) =>
      nodo.type === cargar.icono.BotonIcono && nodo.props.etiqueta.includes('el pesaje del 08/'),
  );

  assert.equal(
    accionesDeFila.filter((nodo) => nodo.props.etiqueta.startsWith('Borrar')).length,
    2,
    'la fila vuelve a ofrecer sus dos acciones',
  );
  assert.equal(
    accionesDeFila.filter((nodo) => nodo.props.etiqueta.startsWith('Corregir')).length,
    2,
    'la fila vuelve a ofrecer sus dos acciones: corregir también está de vuelta',
  );
});

test('cerrar el diálogo con el fondo o el botón de volver no borra nada', async () => {
  const cargar = await cargarHistorial();
  const modulos = await modulosFalsos();
  modulos.reiniciarReactQuery();
  modulos.reiniciarSupabase();
  cargar.avisos.reiniciarAvisos();
  reiniciarEstadoDePrueba();

  let arbol = dibujar();
  accion(arbol, 'Borrar el pesaje del 08/01').onPress();

  arbol = dibujar();
  dialogo(arbol, cargar).alCerrar();

  arbol = dibujar();
  await asentar();

  assert.deepEqual(
    modulos.registroSupabase.filter((llamada) => llamada.metodo === 'delete'),
    [],
    'cerrar descarta la confirmación sin escribir',
  );
  assert.deepEqual(cargar.avisos.registroAvisos, [], 'cerrar no avisa nada');
  assert.equal(dialogo(arbol, cargar).visible, false, 'el diálogo queda cerrado');
});

test('confirmar el diálogo borra la fila elegida una sola vez y avisa que se eliminó', async () => {
  const cargar = await cargarHistorial();
  const modulos = await modulosFalsos();
  modulos.reiniciarReactQuery();
  modulos.reiniciarSupabase();
  cargar.avisos.reiniciarAvisos();
  reiniciarEstadoDePrueba();

  let arbol = dibujar();
  accion(arbol, 'Borrar el pesaje del 08/01').onPress();

  arbol = dibujar();
  accionDelDialogo(arbol, cargar, 'Sí, borrar')();
  await asentar();

  const borrados = modulos.registroSupabase.filter((llamada) => llamada.metodo === 'delete');

  assert.equal(borrados.length, 1, 'confirmar en el diálogo borra exactamente una vez');
  assert.equal(borrados[0].tabla, 'mediciones_peso');
  assert.ok(
    modulos.registroSupabase.some(
      (llamada) =>
        llamada.metodo === 'eq' && llamada.campo === 'id' && llamada.valor === 'medicion-1',
    ),
    'borra el pesaje elegido y ningún otro',
  );

  // La petición de aviso se compara contra el contrato del proveedor real, no contra una forma
  // inventada por el doble.
  const contrato = contratoDeAviso();

  assert.equal(cargar.avisos.registroAvisos.length, 1, 'el resultado se avisa una sola vez');

  const aviso = cargar.avisos.registroAvisos[0];

  assert.deepEqual(
    Object.keys(aviso).filter((campo) => !contrato.campos.includes(campo)),
    [],
    'la petición usa los campos que declara `PeticionAviso`',
  );
  assert.ok(contrato.tonos.includes(aviso.tono), 'el tono existe en `TonoAviso`');
  assert.equal(aviso.tono, 'exito', 'un borrado que salió bien se avisa como éxito');
  assert.match(aviso.mensaje, /eliminado/i, 'el aviso dice que el pesaje se eliminó');
  assert.doesNotMatch(
    aviso.mensaje,
    /desactivado/i,
    'un borrado no desactiva nada: el aviso no inventa un estado',
  );
  assert.equal(aviso.detalle, 'El pesaje del 08/01', 'y nombra el pesaje que se borró');

  arbol = dibujar();
  assert.equal(
    dialogo(arbol, cargar).visible,
    false,
    'el diálogo se cierra cuando el borrado termina',
  );
});

test('si el borrado falla, el diálogo se cierra y el aviso dice qué falló', async () => {
  const cargar = await cargarHistorial();
  const modulos = await modulosFalsos();
  modulos.reiniciarReactQuery();
  modulos.reiniciarSupabase();
  cargar.avisos.reiniciarAvisos();
  reiniciarEstadoDePrueba();

  modulos.estadoSupabase.error = { message: 'permiso denegado' };

  let arbol = dibujar();
  accion(arbol, 'Borrar el pesaje del 08/01').onPress();

  arbol = dibujar();
  accionDelDialogo(arbol, cargar, 'Sí, borrar')();
  await asentar();

  arbol = dibujar();

  assert.equal(
    dialogo(arbol, cargar).visible,
    false,
    'el diálogo se cierra para que el aviso del rechazo se lea',
  );
  assert.deepEqual(cargar.avisos.registroAvisos, [
    { detalle: 'permiso denegado', mensaje: 'No se pudo borrar el pesaje', tono: 'error' },
  ]);
});

test('el pesaje que ya no existe se avisa con el mensaje del repositorio', async () => {
  const cargar = await cargarHistorial();
  const modulos = await modulosFalsos();
  modulos.reiniciarReactQuery();
  modulos.reiniciarSupabase();
  cargar.avisos.reiniciarAvisos();
  reiniciarEstadoDePrueba();

  modulos.estadoSupabase.sinFilas = true;

  let arbol = dibujar();
  accion(arbol, 'Borrar el pesaje del 08/06').onPress();

  arbol = dibujar();
  accionDelDialogo(arbol, cargar, 'Sí, borrar')();
  await asentar();

  const aviso = cargar.avisos.registroAvisos[0];

  assert.equal(aviso?.tono, 'error', 'un borrado que no alcanzó la fila no se avisa como éxito');
  assert.equal(aviso?.mensaje, 'No se pudo borrar el pesaje');
  assert.equal(
    aviso?.detalle,
    'No encontramos ese pesaje. Puede que lo hayas borrado desde otro dispositivo.',
    'el detalle es el mensaje del repositorio, no uno inventado por el componente',
  );
});

test('sin pesajes el historial no dibuja una lista vacía', async () => {
  const cargar = await cargarHistorial();
  reiniciarEstadoDePrueba();

  const arbol = renderizar(cargar.modulo.HistorialPesajes, { pesajes: [] });

  assert.equal(
    arbol,
    null,
    'sin pesajes queda el estado vacío de la pantalla, no una tarjeta con una lista vacía',
  );
});

test('borrar el último pesaje deja la pantalla en su estado vacío', async () => {
  const cargar = await cargarHistorial();
  const modulos = await modulosFalsos();
  modulos.reiniciarReactQuery();
  modulos.reiniciarSupabase();
  cargar.avisos.reiniciarAvisos();
  reiniciarEstadoDePrueba();

  const ultimo = PESAJES[1];
  let arbol = renderizar(cargar.modulo.HistorialPesajes, { pesajes: [ultimo] });
  accion(arbol, `Borrar el pesaje del 08/06`).onPress();

  arbol = renderizar(cargar.modulo.HistorialPesajes, { pesajes: [ultimo] });
  accionDelDialogo(arbol, cargar, 'Sí, borrar')();
  await asentar();

  assert.ok(
    modulos.registroSupabase.some(
      (llamada) => llamada.metodo === 'eq' && llamada.campo === 'id' && llamada.valor === ultimo.id,
    ),
    'se borra la única fila que quedaba',
  );
  assert.equal(cargar.avisos.registroAvisos[0]?.mensaje, 'Pesaje eliminado', 'y se avisa igual');

  // La consulta invalidada vuelve sin pesajes: la pantalla cae en su estado vacío conocido.
  reiniciarEstadoDePrueba();
  const vacio = renderizar(cargar.modulo.HistorialPesajes, { pesajes: [] });

  assert.equal(vacio, null, 'sin el último pesaje la gráfica vuelve a su estado vacío');
});

test('la pantalla dibuja el historial con los pesajes de la consulta', () => {
  const pantalla = readFileSync(
    new URL('../src/features/progreso/screens/PantallaProgreso.tsx', import.meta.url),
    'utf8',
  ).replace(/\s+/g, ' ');

  assert.match(
    pantalla,
    /<HistorialPesajes pesajes=\{pesajes\} \/>/,
    'la pantalla dibuja el historial',
  );
  assert.match(
    pantalla,
    /pesajes=\{progreso\.medicionesPeso\}/,
    'el historial recibe las filas del titular tal como llegan de la consulta',
  );
});
