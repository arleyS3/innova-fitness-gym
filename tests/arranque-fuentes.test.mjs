import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';
import { isValidElement } from 'react';

/**
 * El arranque no se puede montar con React en Node, pero el layout raíz sí se puede invocar como
 * pasada de render: se cambian sus módulos por dobles y se lee el árbol de elementos que devuelve.
 * Lo que se observa es qué dibuja —la espera o la app— y qué reporta cuando las fuentes fallan,
 * siguen pendientes o ya cargaron.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));
const urlLayout = '/src/app/_layout.tsx';
const urlRetornoGoogle = '/src/app/(auth)/auth/callback.tsx';

/** Error con el que el navegador reporta la fuente que no carga. */
const ERROR_FUENTES = new Error(
  'Fetching the font family "Outfit_300Light" timed out after 12000ms',
);

/**
 * Arma un módulo doble como URL de datos: la prueba no deja archivos temporales en el proyecto.
 *
 * @param codigo - Fuente del módulo doble.
 * @returns La URL con la que se importa el doble.
 */
function moduloDoble(codigo) {
  return `data:text/javascript;charset=utf-8,${encodeURIComponent(codigo)}`;
}

/**
 * Arma un módulo doble con marcadores sin vista, uno por nombre exportado.
 *
 * @param nombres - Nombres de los componentes marcadores.
 * @returns La URL con la que se importa el doble.
 */
function moduloMarcadores(nombres) {
  return moduloDoble(
    nombres.map((nombre) => `export function ${nombre}() { return null; }`).join('\n'),
  );
}

/** Doble de `react`: el layout se invoca sin renderizador, así que los efectos se ejecutan a mano. */
const urlReact = moduloDoble(`
  let pendientes = [];
  export function useEffect(efecto) {
    pendientes.push(efecto);
  }
  export function ejecutarEfectos() {
    const efectos = pendientes;
    pendientes = [];
    for (const efecto of efectos) {
      const limpieza = efecto();
      if (typeof limpieza === 'function') limpieza();
    }
  }
  export function olvidarEfectos() {
    pendientes = [];
  }
`);

/**
 * Doble de `expo-font`: la prueba decide si las fuentes cargaron, siguen pendientes o fallaron, y
 * conserva el mapa de familias que el layout pide.
 */
const urlFuentes = moduloDoble(`
  let estado = { cargadas: false, error: null };
  let familias = [];
  export function useFonts(mapa) {
    familias = Object.keys(mapa);
    return [estado.cargadas, estado.error];
  }
  export function configurarFuentes(nuevo) {
    estado = { cargadas: false, error: null, ...nuevo };
  }
  export function familiasSolicitadas() {
    return familias;
  }
`);

/**
 * Doble de `expo-router`: el stack y sus pantallas solo se reconocen en el árbol; la ruta del
 * retorno de Google declara además los parámetros de la URL y el destino de la redirección.
 */
const urlRouter = moduloDoble(`
  let parametros = {};
  let destinos = [];
  export function Stack() { return null; }
  Stack.Screen = function Screen() { return null; };
  export function ErrorBoundary() { return null; }
  export function Link() { return null; }
  export function useLocalSearchParams() { return parametros; }
  export function useRouter() { return { replace: (ruta) => destinos.push(ruta) }; }
  export function configurarParametros(nuevos) { parametros = nuevos; }
  export function reiniciarNavegacion() { destinos = []; }
  export function redirecciones() { return destinos; }
`);

/**
 * Doble de `react` para el retorno de Google: guarda el estado y las referencias entre pasadas de
 * render y deja los efectos para que la prueba los ejecute a mano.
 */
const urlReactRetornoGoogle = moduloDoble(`
  let estados = [];
  let referencias = [];
  let posicion = 0;
  let efectos = [];

  export function reiniciarHooks() {
    estados = [];
    referencias = [];
    posicion = 0;
    efectos = [];
  }

  export function iniciarRender() { posicion = 0; }

  export function useState(valorInicial) {
    const indice = posicion++;
    if (!(indice in estados)) {
      estados[indice] = typeof valorInicial === 'function' ? valorInicial() : valorInicial;
    }
    function actualizar(nuevo) {
      estados[indice] = typeof nuevo === 'function' ? nuevo(estados[indice]) : nuevo;
    }
    return [estados[indice], actualizar];
  }

  export function useRef(valorInicial) {
    const indice = posicion++;
    if (!(indice in referencias)) referencias[indice] = { current: valorInicial };
    return referencias[indice];
  }

  export function useEffect(efecto) { efectos.push(efecto); }

  export function ejecutarEfectos() {
    const pendientes = efectos;
    efectos = [];
    return Promise.all(pendientes.map((efecto) => efecto()));
  }
`);

/** Doble de `@tanstack/react-query`: la caché solo registra lo que guarda la ruta. */
const urlCache = moduloDoble(`
  let guardados = [];
  export function useQueryClient() {
    return { setQueryData: (clave, valor) => guardados.push([clave, valor]) };
  }
  export function reiniciarCache() { guardados = []; }
  export function datosGuardados() { return guardados; }
`);

/** Doble del repositorio de autenticación: la prueba decide si el canje resuelve o falla. */
const urlRepositorio = moduloDoble(`
  let respuesta = { resultado: null, error: null };
  let codigos = [];
  export class SupabaseAutenticacionRepository {
    constructor(cliente) { this.cliente = cliente; }
    completarInicioSesionConCodigo(codigo) {
      codigos.push(codigo);
      return respuesta.error
        ? Promise.reject(respuesta.error)
        : Promise.resolve(respuesta.resultado);
    }
  }
  export function configurarIntercambio(nueva) {
    respuesta = { resultado: null, error: null, ...nueva };
    codigos = [];
  }
  export function codigosIntercambiados() { return codigos; }
`);

/** Módulos de la app y de Expo que se cambian por dobles en esta prueba. */
const dobles = new Map([
  ['react-native', new URL('./ayudas/reactNativeDePrueba.mjs', import.meta.url).href],
  ['react-native-svg', new URL('./ayudas/reactNativeSvgDePrueba.mjs', import.meta.url).href],
  ['react/jsx-runtime', new URL('./ayudas/jsxRuntimeDePrueba.mjs', import.meta.url).href],
  ['react-native-reanimated', moduloDoble('export {};')],
  ['react-native-gesture-handler', moduloMarcadores(['GestureHandlerRootView'])],
  ['react-native-safe-area-context', moduloMarcadores(['SafeAreaProvider', 'SafeAreaView'])],
  ['expo-font', urlFuentes],
  ['expo-router', urlRouter],
  ['expo-status-bar', moduloMarcadores(['StatusBar'])],
  ['expo-navigation-bar', moduloMarcadores(['NavigationBar'])],
  [
    'expo-system-ui',
    moduloDoble('export function setBackgroundColorAsync() { return Promise.resolve(); }'),
  ],
  ['expo-web-browser', moduloDoble('export function maybeCompleteAuthSession() {}')],
  [
    '@expo-google-fonts/outfit',
    moduloDoble(
      [
        'Outfit_300Light',
        'Outfit_400Regular',
        'Outfit_500Medium',
        'Outfit_600SemiBold',
        'Outfit_700Bold',
      ]
        .map((familia) => `export const ${familia} = '${familia}';`)
        .join('\n'),
    ),
  ],
  [
    '@expo-google-fonts/plus-jakarta-sans',
    moduloDoble(
      [
        'PlusJakartaSans_400Regular',
        'PlusJakartaSans_500Medium',
        'PlusJakartaSans_600SemiBold',
        'PlusJakartaSans_700Bold',
      ]
        .map((familia) => `export const ${familia} = '${familia}';`)
        .join('\n'),
    ),
  ],
  ['@/providers/AppProviders', moduloMarcadores(['AppProviders'])],
  ['@tanstack/react-query', urlCache],
  ['@/features/autenticacion/data/SupabaseAutenticacionRepository', urlRepositorio],
  [
    '@/features/autenticacion/hooks/useUsuarioActual',
    moduloDoble("export const claveConsultaUsuarioActual = ['usuarioActual'];\n"),
  ],
  [
    '@/services/supabaseClient',
    moduloDoble('export function obtenerClienteSupabase() { return {}; }'),
  ],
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

    // El layout usa `useEffect`; los componentes de la app se dibujan sin renderizador y siguen
    // con el React real.
    if (especificador === 'react' && contexto.parentURL?.endsWith(urlLayout)) {
      return { shortCircuit: true, url: urlReact };
    }

    if (especificador === 'react' && contexto.parentURL?.endsWith(urlRetornoGoogle)) {
      return { shortCircuit: true, url: urlReactRetornoGoogle };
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

const { ejecutarEfectos, olvidarEfectos } = await import(urlReact);
const { configurarFuentes, familiasSolicitadas } = await import('expo-font');
const { GestureHandlerRootView } = await import('react-native-gesture-handler');
const { SafeAreaProvider } = await import('react-native-safe-area-context');
const { AppProviders } = await import('@/providers/AppProviders');
const { Stack, Link, configurarParametros, reiniciarNavegacion, redirecciones } =
  await import('expo-router');
const { reiniciarCache, datosGuardados } = await import('@tanstack/react-query');
const { configurarIntercambio, codigosIntercambiados } =
  await import('@/features/autenticacion/data/SupabaseAutenticacionRepository');
const { claveConsultaUsuarioActual } =
  await import('@/features/autenticacion/hooks/useUsuarioActual');
const {
  reiniciarHooks: reiniciarHooksDeRetorno,
  iniciarRender: iniciarRenderDeRetorno,
  ejecutarEfectos: ejecutarEfectosDeRetorno,
} = await import(urlReactRetornoGoogle);
const { ActivityIndicator, Image, Text } = await import('react-native');
const { PantallaCargando, PantallaEspera } =
  await import('@/components/organisms/PantallaCargando');
const { default: RootLayout } = await import('../src/app/_layout.tsx');
const { default: RetornoGoogle } = await import('../src/app/(auth)/auth/callback.tsx');

/**
 * Recorre el árbol de elementos y devuelve sus elementos en orden de aparición.
 *
 * @param arbol - Elemento o lista de elementos devuelta por el layout.
 * @returns Los elementos del árbol.
 */
function elementosDelArbol(arbol) {
  const pendientes = [arbol];
  const elementos = [];

  while (pendientes.length > 0) {
    const nodo = pendientes.shift();

    if (Array.isArray(nodo)) {
      pendientes.push(...nodo);
      continue;
    }

    if (!isValidElement(nodo)) {
      continue;
    }

    elementos.push(nodo);
    pendientes.push(nodo.props?.children);
  }

  return elementos;
}

/**
 * Dibuja el arranque con el estado de fuentes pedido y ejecuta los efectos, como React después de
 * la primera pintura.
 *
 * @param fuentes - Estado del doble de `useFonts`: `cargadas` y `error`.
 * @returns Los elementos del árbol dibujado, los tipos que aparecen y los avisos de la consola.
 */
function dibujarArranque(fuentes) {
  configurarFuentes(fuentes);
  olvidarEfectos();

  const avisos = [];
  const consolaOriginal = console.warn;
  console.warn = (...argumentos) => avisos.push(argumentos);

  try {
    const arbol = RootLayout({});
    ejecutarEfectos();

    const elementos = elementosDelArbol(arbol);

    return { avisos, elementos, tipos: elementos.map((elemento) => elemento.type) };
  } finally {
    console.warn = consolaOriginal;
  }
}

test('un error de fuentes no reemplaza la app por la pantalla de fallo', () => {
  const { tipos } = dibujarArranque({ cargadas: false, error: ERROR_FUENTES });

  assert.ok(
    tipos.includes(GestureHandlerRootView),
    'la app se dibuja con la tipografía de reserva cuando una fuente no carga',
  );
  assert.ok(tipos.includes(SafeAreaProvider));
  assert.ok(tipos.includes(AppProviders));
  assert.ok(tipos.includes(Stack));
  assert.ok(!tipos.includes(PantallaCargando), 'un error de fuentes no deja la espera en pantalla');
});

test('el error de fuentes se reporta solo como diagnóstico', () => {
  const { avisos, tipos } = dibujarArranque({ cargadas: false, error: ERROR_FUENTES });

  assert.ok(tipos.includes(Stack), 'la app queda en pantalla junto al diagnóstico');
  assert.equal(avisos.length, 1, 'el fallo se reporta una sola vez');
  assert.ok(
    avisos[0].includes(ERROR_FUENTES),
    'el diagnóstico conserva el error que reportó el navegador',
  );
});

test('mientras las fuentes siguen pendientes se mantiene la pantalla de espera', () => {
  const { avisos, tipos } = dibujarArranque({ cargadas: false, error: null });

  assert.deepEqual(tipos, [PantallaCargando], 'la primera pintura es la espera compartida');
  assert.equal(avisos.length, 0, 'una fuente que todavía carga no se reporta como error');
});

test('con las fuentes cargadas el shell y sus pantallas no cambian', () => {
  const { avisos, elementos, tipos } = dibujarArranque({ cargadas: true, error: null });

  assert.ok(tipos.includes(AppProviders));
  assert.deepEqual(
    elementos
      .filter((elemento) => elemento.type === Stack.Screen)
      .map((elemento) => elemento.props.name),
    [
      'index',
      '(socio)',
      '(auth)',
      'recepcion/ingreso',
      'recepcion/index',
      'mi-clase',
      'administracion',
    ],
  );
  assert.ok(!tipos.includes(PantallaCargando));
  assert.equal(avisos.length, 0);
});

test('el mapa de fuentes se sigue pidiendo completo', () => {
  dibujarArranque({ cargadas: true, error: null });

  assert.deepEqual(familiasSolicitadas().sort(), [
    'Outfit_300Light',
    'Outfit_400Regular',
    'Outfit_500Medium',
    'Outfit_600SemiBold',
    'Outfit_700Bold',
    'PlusJakartaSans_400Regular',
    'PlusJakartaSans_500Medium',
    'PlusJakartaSans_600SemiBold',
    'PlusJakartaSans_700Bold',
  ]);
});

/**
 * Lee un archivo del repositorio; devuelve vacío si todavía no existe.
 *
 * @param relativa - Ruta relativa a la raíz del proyecto.
 * @returns El contenido del archivo, o cadena vacía si no existe.
 */
function leer(relativa) {
  try {
    return readFileSync(new URL(`../${relativa}`, import.meta.url), 'utf8');
  } catch {
    return '';
  }
}

/** Texto con los espacios colapsados, para comparar sin depender del formato. */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/** Pantalla de espera compartida y la hoja que anima su indicador en web. */
const PANTALLA_ESPERA = 'src/components/organisms/PantallaCargando.tsx';
const HOJA_ESPERA = 'src/theme/loaderWeb.ts';

// El logo se resuelve con `require`, que existe en Metro pero no en el Node de la prueba. Se
// declara en el global para poder dibujar la pantalla sin cambiar cómo la app carga la imagen.
globalThis.require = (ruta) => `asset:${ruta}`;

/**
 * Dibuja la espera y devuelve los elementos de su árbol.
 *
 * @param props - Opciones de la espera.
 * @returns Los elementos del árbol dibujado.
 */
function dibujarEspera(props = {}) {
  return elementosDelArbol(PantallaEspera(props));
}

test('la espera sin mensaje muestra «Cargando» y conserva el estado accesible', () => {
  const elementos = dibujarEspera();

  assert.deepEqual(
    elementos
      .filter((elemento) => elemento.type === Text)
      .map((elemento) => elemento.props.children),
    ['Cargando'],
    'el texto visible por defecto es «Cargando»',
  );

  const region = elementos.find((elemento) => elemento.props.accessibilityRole === 'progressbar');

  assert.ok(region, 'la espera se anuncia como barra de progreso');
  assert.equal(region.props.accessibilityLabel, 'Verificando tu sesión');
  assert.equal(region.props.accessibilityLiveRegion, 'polite');
  assert.deepEqual(region.props.accessibilityState, { busy: true });
});

test('la espera conserva el logo del arranque', () => {
  const elementos = dibujarEspera();

  assert.ok(
    elementos.some((elemento) => elemento.type === Image),
    'el logo sigue en la pantalla de espera',
  );
});

test('la espera acepta el mensaje de la ruta que la usa', () => {
  const mensaje = 'Conectando con tu cuenta de Google…';
  const elementos = dibujarEspera({ mensaje });

  assert.deepEqual(
    elementos
      .filter((elemento) => elemento.type === Text)
      .map((elemento) => elemento.props.children),
    [mensaje],
    'el mensaje reemplaza al texto por defecto',
  );
});

test('PantallaCargando sigue siendo la espera con el texto por defecto', () => {
  const elemento = PantallaCargando({});

  assert.equal(elemento.type, PantallaEspera, 'la espera del arranque es la misma pantalla');
  assert.equal(elemento.props.mensaje, undefined, 'el arranque no impone un mensaje propio');
});

test('la vista del indicador lleva la marca que anima la hoja web', () => {
  const marcada = dibujarEspera().find(
    (elemento) => elemento.props.dataSet?.indicadorCarga === 'true',
  );

  assert.ok(marcada, 'la vista del indicador declara dataSet para que la hoja la encuentre');
  assert.match(
    sinEspacios(leer(HOJA_ESPERA)),
    /\[data-indicador-carga='true'\]/,
    'la hoja usa el mismo atributo que escribe react-native-web',
  );
});

test('la hoja del indicador se inyecta una sola vez con los tokens del tema', () => {
  const hoja = leer(HOJA_ESPERA);

  assert.notEqual(hoja, '', 'existe src/theme/loaderWeb.ts');
  assert.match(
    hoja,
    /export function aplicarEstiloDeLoader\(\): void \{/,
    'el módulo exporta el inyector que llama el layout',
  );
  assert.match(hoja, /import \{ colors \} from '\.\/colors';/, 'lee los tokens del tema');
  assert.doesNotMatch(hoja, /#[0-9a-f]{3,8}/i, 'no inventa colores: usa los tokens del tema');
  assert.match(hoja, /const ID = '[^']+';/, 'el módulo declara el id de su etiqueta de estilo');
  assert.match(
    hoja,
    /typeof document === 'undefined' \|\| document\.getElementById\(ID\)/,
    'no hace nada fuera del navegador ni duplica el estilo ya inyectado',
  );
  assert.match(hoja, /estilo\.id = ID;/, 'la etiqueta lleva el id del guard');
  assert.match(hoja, /document\.head\.appendChild\(estilo\);/, 'la hoja se inyecta en el head');
});

test('el indicador dibuja tres lóbulos con la geometría y el tiempo pedidos', () => {
  const hoja = sinEspacios(leer(HOJA_ESPERA));
  const lobulos =
    hoja.match(
      /radial-gradient\(circle closest-side, \$\{colors\.accent\} 79\.5%, transparent 80%\)/g,
    ) ?? [];

  assert.equal(lobulos.length, 3, 'el indicador se dibuja con tres lóbulos de acento');
  assert.match(hoja, /background-size: 50\.5% 220%;/, 'la geometría de las losetas es la pedida');
  assert.match(
    hoja,
    /background-position: -100% \d+%, 0% \d+%, 100% \d+%;/,
    'los lóbulos se ubican en -100%, 0% y 100%',
  );
  assert.match(hoja, /animation: l9 2s infinite linear;/, 'la animación es l9, de 2 s y lineal');
  assert.match(
    hoja,
    /@keyframes l9 \{ to \{ background-position: -100% \d+%, 0% \d+%, 100% \d+%; \} \}/,
    'el ciclo mueve las tres losetas y vuelve a empezar',
  );
});

test('con menos movimiento los lóbulos se quedan quietos pero a la vista', () => {
  const hoja = sinEspacios(leer(HOJA_ESPERA));
  const desde = hoja.indexOf('@media (prefers-reduced-motion: reduce)');

  assert.notEqual(desde, -1, 'la hoja declara la preferencia de menos movimiento');

  const reducido = hoja.slice(desde);

  assert.match(reducido, /animation: none;/, 'la espera deja de girar');
  assert.match(
    reducido,
    /background-position: -100% \d+%, 0% \d+%, 100% \d+%;/,
    'los tres lóbulos siguen a la vista: la espera se sigue anunciando ocupada',
  );
});

test('en nativo el indicador gira de verdad y respeta menos movimiento', () => {
  const fuente = sinEspacios(leer(PANTALLA_ESPERA));

  assert.match(fuente, /Platform\.OS === 'web'/, 'la rama web es explícita');
  assert.match(
    fuente,
    /AccessibilityInfo\.isReduceMotionEnabled\(\)/,
    'la caída nativa pregunta por la preferencia del sistema',
  );
  assert.match(fuente, /Animated\.loop\(/, 'en nativo el indicador gira con una animación real');
  assert.match(fuente, /useNativeDriver: true/, 'el giro corre en el driver nativo');
  assert.match(fuente, /Easing\.linear/, 'el giro es lineal, como la hoja web');
  assert.match(fuente, /const DURACION_GIRO = 2000;/, 'el giro dura los mismos 2 s que en web');
  assert.match(fuente, /outputRange: \['0deg', '360deg'\]/, 'el giro da la vuelta completa');
  assert.match(fuente, /\[0, 1, 2\]\.map\(/, 'el indicador nativo dibuja tres lóbulos');
});

test('el layout inyecta la hoja del indicador junto a los demás estilos', () => {
  const layout = sinEspacios(leer('src/app/_layout.tsx'));

  assert.match(layout, /import \{ aplicarEstiloDeLoader \} from '@\/theme\/loaderWeb';/);
  assert.match(
    layout,
    /aplicarEstiloDeScroll\(\); aplicarEstiloDeFoco\(\); aplicarEstiloDeLoader\(\);/,
    'los tres estilos globales se inyectan al arrancar',
  );
});

/** Ruta del retorno de Google, que tiene que usar la misma espera que el resto de la app. */
const RETORNO_GOOGLE = 'src/app/(auth)/auth/callback.tsx';

/** Mensaje visible de la espera del retorno de Google. */
const MENSAJE_GOOGLE = 'Conectando con tu cuenta de Google…';

/**
 * Dibuja el retorno de Google con los parámetros que trae la URL del proveedor.
 *
 * @param parametros - Parámetros de la URL de retorno.
 * @returns Los elementos del árbol dibujado.
 */
function dibujarRetornoGoogle(parametros) {
  configurarParametros(parametros);
  iniciarRenderDeRetorno();

  return elementosDelArbol(RetornoGoogle());
}

/**
 * Prepara un montaje nuevo del retorno de Google, sin el estado de la prueba anterior.
 *
 * @param parametros - Parámetros de la URL de retorno.
 * @returns Los elementos del árbol dibujado.
 */
function montarRetornoGoogle(parametros) {
  reiniciarHooksDeRetorno();
  reiniciarNavegacion();
  reiniciarCache();

  return dibujarRetornoGoogle(parametros);
}

/** Deja correr las promesas que dispara el efecto de canje. */
function esperarPromesas() {
  return new Promise((resolver) => setImmediate(resolver));
}

/** Textos visibles del árbol, en orden de aparición. */
function textos(elementos) {
  return elementos
    .filter((elemento) => elemento.type === Text)
    .map((elemento) => elemento.props.children);
}

test('el retorno de Google dibuja la espera compartida con su mensaje', () => {
  configurarIntercambio({});
  const elementos = montarRetornoGoogle({ code: 'codigo-pkce' });
  const espera = elementos.find((elemento) => elemento.type === PantallaEspera);

  assert.ok(espera, 'el retorno usa la pantalla de espera compartida, no una copia local');
  assert.equal(espera.props.mensaje, MENSAJE_GOOGLE, 'conserva el texto que ya decía la ruta');
  assert.ok(
    !elementos.some((elemento) => elemento.type === ActivityIndicator),
    'el indicador local ya no se dibuja',
  );
});

test('el retorno de Google no conserva el indicador ni la etiqueta locales', () => {
  const fuente = sinEspacios(leer(RETORNO_GOOGLE));

  assert.match(
    fuente,
    /import \{ PantallaEspera \} from '@\/components\/organisms\/PantallaCargando';/,
    'la espera se importa del componente compartido',
  );
  assert.match(
    fuente,
    new RegExp(`<PantallaEspera mensaje="${MENSAJE_GOOGLE}" />`),
    'la ruta le pasa su mensaje a la espera compartida',
  );
  assert.doesNotMatch(fuente, /ActivityIndicator/, 'el indicador en línea desapareció');
  assert.doesNotMatch(
    fuente,
    /accessibilityLiveRegion/,
    'el anuncio accesible lo pone la espera compartida',
  );
});

test('el retorno de Google canjea el código y entra al inicio del socio', async () => {
  const usuario = { correoElectronico: 'persona@example.com', identificador: 'usuario-1' };
  configurarIntercambio({ resultado: usuario });
  montarRetornoGoogle({ code: 'codigo-pkce' });

  await ejecutarEfectosDeRetorno();
  await esperarPromesas();

  assert.deepEqual(codigosIntercambiados(), ['codigo-pkce'], 'el código se canjea una vez');
  assert.deepEqual(
    datosGuardados(),
    [[claveConsultaUsuarioActual, usuario]],
    'el usuario queda en la caché de consultas',
  );
  assert.deepEqual(redirecciones(), ['/(socio)/(tabs)'], 'la sesión sigue al inicio del socio');
});

test('el retorno de Google no repite el canje del mismo código', async () => {
  configurarIntercambio({ resultado: {} });
  montarRetornoGoogle({ code: 'codigo-pkce' });
  await ejecutarEfectosDeRetorno();
  await esperarPromesas();

  dibujarRetornoGoogle({ code: 'codigo-pkce' });
  await ejecutarEfectosDeRetorno();
  await esperarPromesas();

  assert.deepEqual(
    codigosIntercambiados(),
    ['codigo-pkce'],
    'el mismo código no se canjea dos veces',
  );
});

test('el retorno de Google conserva el aviso del proveedor y su enlace', () => {
  configurarIntercambio({});
  const elementos = montarRetornoGoogle({
    error: 'access_denied',
    error_description: 'La autorización se canceló en Google.',
  });

  assert.deepEqual(textos(elementos), [
    'No pudimos completar el ingreso con Google',
    'La autorización se canceló en Google.',
    'Volver a iniciar sesión',
  ]);

  const enlace = elementos.find((elemento) => elemento.type === Link);

  assert.ok(enlace, 'el aviso ofrece volver al acceso');
  assert.equal(enlace.props.href, '/iniciar-sesion');
  assert.ok(
    !elementos.some((elemento) => elemento.type === PantallaEspera),
    'un fallo no deja la espera en pantalla',
  );
});

test('el retorno de Google sin código muestra el aviso de siempre', () => {
  configurarIntercambio({});
  const elementos = montarRetornoGoogle({});

  assert.deepEqual(textos(elementos), [
    'No pudimos completar el ingreso con Google',
    'La autorización venció o se canceló. Volvé a intentarlo desde el acceso.',
    'Volver a iniciar sesión',
  ]);
});

test('una falla del canje deja el aviso y no redirige', async () => {
  configurarIntercambio({ error: new Error('sin red') });
  montarRetornoGoogle({ code: 'codigo-pkce' });

  await ejecutarEfectosDeRetorno();
  await esperarPromesas();

  const elementos = dibujarRetornoGoogle({ code: 'codigo-pkce' });

  assert.deepEqual(textos(elementos), [
    'No pudimos completar el ingreso con Google',
    'La autorización venció o se canceló. Volvé a intentarlo desde el acceso.',
    'Volver a iniciar sesión',
  ]);
  assert.deepEqual(redirecciones(), [], 'una falla no navega al inicio del socio');
});
