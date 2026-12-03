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

/** Doble de `expo-router`: el stack y sus pantallas solo se reconocen en el árbol. */
const urlRouter = moduloDoble(`
  export function Stack() { return null; }
  Stack.Screen = function Screen() { return null; };
  export function ErrorBoundary() { return null; }
`);

/** Módulos de la app y de Expo que se cambian por dobles en esta prueba. */
const dobles = new Map([
  ['react-native', new URL('./ayudas/reactNativeDePrueba.mjs', import.meta.url).href],
  ['react-native-svg', new URL('./ayudas/reactNativeSvgDePrueba.mjs', import.meta.url).href],
  ['react/jsx-runtime', new URL('./ayudas/jsxRuntimeDePrueba.mjs', import.meta.url).href],
  ['react-native-reanimated', moduloDoble('export {};')],
  ['react-native-gesture-handler', moduloMarcadores(['GestureHandlerRootView'])],
  ['react-native-safe-area-context', moduloMarcadores(['SafeAreaProvider'])],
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
const { Stack } = await import('expo-router');
const { PantallaCargando } = await import('@/components/organisms/PantallaCargando');
const { default: RootLayout } = await import('../src/app/_layout.tsx');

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
