import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';
import { isValidElement } from 'react';

// Estas aserciones leen la fuente porque el arranque de la app no se puede montar en Node:
// lo que se verifica es que la primera pintura nunca quede vacía y que la pantalla de espera
// tenga una sola definición.
const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

const LAYOUT = () => sinEspacios(leer('../src/app/_layout.tsx'));
const RUTA_INICIAL = () => sinEspacios(leer('../src/app/index.tsx'));
const PANTALLA = () => sinEspacios(leer('../src/components/organisms/PantallaCargando.tsx'));

test('la primera pintura muestra la pantalla de espera en vez de un vacío', () => {
  const layout = LAYOUT();

  assert.doesNotMatch(
    layout,
    /if \(!fontsLoaded\) return null;/,
    'devolver null deja la pantalla en blanco hasta que cargan las fuentes',
  );
  assert.match(layout, /if \(!fontsLoaded && !fontError\) return <PantallaCargando \/>;/);
  assert.match(
    layout,
    /import \{ PantallaCargando \} from '@\/components\/organisms\/PantallaCargando';/,
    'la pantalla de espera se importa del componente compartido',
  );
});

test('la ruta inicial usa la pantalla de espera compartida', () => {
  const ruta = RUTA_INICIAL();

  assert.match(
    ruta,
    /import \{ PantallaCargando \} from '@\/components\/organisms\/PantallaCargando';/,
    'la ruta inicial ya no redefine la pantalla de espera',
  );
  assert.match(ruta, /if \(isPending \|\| cargandoRoles\) \{ return <PantallaCargando \/>; \}/);
});

test('la pantalla de espera está definida una sola vez', () => {
  const ruta = RUTA_INICIAL();
  const pantalla = PANTALLA();

  assert.match(pantalla, /export function PantallaCargando\(\)/, 'el componente compartido existe');
  assert.doesNotMatch(
    ruta,
    /function Cargando\(/,
    'la copia local de la pantalla de espera tiene que desaparecer',
  );
  assert.doesNotMatch(
    ruta,
    /StyleSheet\.create\(/,
    'los estilos viven en el componente compartido',
  );
  assert.doesNotMatch(
    ruta,
    /innova-logo-56586a\.png/,
    'el logo lo dibuja la pantalla compartida, no la ruta inicial',
  );
});

test('la pantalla compartida conserva la apariencia y la accesibilidad', () => {
  const pantalla = PANTALLA();

  assert.match(pantalla, /require\('\.\.\/\.\.\/\.\.\/assets\/images\/innova-logo-56586a\.png'\)/);
  assert.match(pantalla, /accessibilityLabel="Verificando tu sesión"/);
  assert.match(pantalla, /accessibilityLiveRegion="polite"/);
  assert.match(pantalla, /accessibilityRole="progressbar"/);
  assert.match(pantalla, /accessibilityState=\{\{ busy: true \}\}/);
  assert.match(pantalla, /Verificando tu sesión/);
});

// El error de fuentes se observa ejecutando el layout: React Native y Expo no se pueden interpretar
// en Node, así que se cambian por dobles y la prueba lee el árbol de elementos que devuelve. Las
// demás aserciones de este archivo siguen leyendo la fuente.
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));
const urlLayout = '/src/app/_layout.tsx';

/** Error con el que el navegador reporta la fuente que no carga. */
const ERROR_FUENTES = new Error(
  'Fetching the font family "Outfit_300Light" timed out after 12000ms',
);

/**
 * Arma un módulo doble como URL de datos, sin dejar archivos en el proyecto.
 *
 * @param codigo - Fuente del doble.
 * @returns La URL con la que se importa el doble.
 */
const doble = (codigo) => `data:text/javascript;charset=utf-8,${encodeURIComponent(codigo)}`;

/**
 * Arma un doble con marcadores sin vista, uno por nombre exportado.
 *
 * @param nombres - Nombres de los componentes marcadores.
 * @returns La URL con la que se importa el doble.
 */
const marcadores = (nombres) =>
  doble(nombres.map((nombre) => `export function ${nombre}() { return null; }`).join('\n'));

/**
 * Arma el doble de un paquete de fuentes de Google con sus constantes de familia.
 *
 * @param nombres - Familias que exporta el paquete.
 * @returns La URL con la que se importa el doble.
 */
const familias = (nombres) =>
  doble(nombres.map((nombre) => `export const ${nombre} = '${nombre}';`).join('\n'));

/** Doble de `react`: el layout se invoca sin renderizador, así que los efectos se ejecutan a mano. */
const urlReact = doble(`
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

/** Doble de `expo-font`: la prueba decide si las fuentes cargaron o fallaron. */
const urlFuentes = doble(`
  let estado = { cargadas: false, error: null };
  export function useFonts() {
    return [estado.cargadas, estado.error];
  }
  export function configurarFuentes(nuevo) {
    estado = { cargadas: false, error: null, ...nuevo };
  }
`);

/** Doble de `expo-router`: el stack y sus pantallas solo se reconocen en el árbol. */
const urlRouter = doble(`
  export function Stack() { return null; }
  Stack.Screen = function Screen() { return null; };
  export function ErrorBoundary() { return null; }
`);

/** Módulos de la app y de Expo que se cambian por dobles en esta prueba. */
const dobles = new Map([
  ['react-native', new URL('./ayudas/reactNativeDePrueba.mjs', import.meta.url).href],
  ['react-native-svg', new URL('./ayudas/reactNativeSvgDePrueba.mjs', import.meta.url).href],
  ['react/jsx-runtime', new URL('./ayudas/jsxRuntimeDePrueba.mjs', import.meta.url).href],
  ['react-native-reanimated', doble('export {};')],
  ['react-native-gesture-handler', marcadores(['GestureHandlerRootView'])],
  ['react-native-safe-area-context', marcadores(['SafeAreaProvider'])],
  ['@/providers/AppProviders', marcadores(['AppProviders'])],
  ['expo-font', urlFuentes],
  ['expo-router', urlRouter],
  ['expo-status-bar', marcadores(['StatusBar'])],
  ['expo-navigation-bar', marcadores(['NavigationBar'])],
  [
    'expo-system-ui',
    doble('export function setBackgroundColorAsync() { return Promise.resolve(); }'),
  ],
  ['expo-web-browser', doble('export function maybeCompleteAuthSession() {}')],
  [
    '@expo-google-fonts/outfit',
    familias([
      'Outfit_300Light',
      'Outfit_400Regular',
      'Outfit_500Medium',
      'Outfit_600SemiBold',
      'Outfit_700Bold',
    ]),
  ],
  [
    '@expo-google-fonts/plus-jakarta-sans',
    familias([
      'PlusJakartaSans_400Regular',
      'PlusJakartaSans_500Medium',
      'PlusJakartaSans_600SemiBold',
      'PlusJakartaSans_700Bold',
    ]),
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
    const dobleDelModulo = dobles.get(especificador);

    if (dobleDelModulo) {
      return { shortCircuit: true, url: dobleDelModulo };
    }

    // El layout usa `useEffect`; los componentes de la app se dibujan sin renderizador.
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
const { configurarFuentes } = await import('expo-font');
const { AppProviders } = await import('@/providers/AppProviders');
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
 * @returns Los tipos del árbol dibujado y los avisos que se escribieron en la consola.
 */
function dibujarArranque(fuentes) {
  configurarFuentes(fuentes);
  olvidarEfectos();

  const avisos = [];
  const consolaOriginal = console.warn;
  console.warn = (...argumentos) => avisos.push(argumentos);

  try {
    const elementos = elementosDelArbol(RootLayout({}));
    ejecutarEfectos();

    return { avisos, tipos: elementos.map((elemento) => elemento.type) };
  } finally {
    console.warn = consolaOriginal;
  }
}

test('un error de fuentes se diagnostica en vez de cortar el arranque', () => {
  const { avisos, tipos } = dibujarArranque({ cargadas: false, error: ERROR_FUENTES });

  assert.ok(tipos.includes(AppProviders), 'la app se dibuja con la tipografía de reserva');
  assert.ok(
    !tipos.includes(PantallaCargando),
    'un error de fuentes no deja el arranque en la pantalla de espera',
  );
  assert.equal(avisos.length, 1, 'el fallo se reporta como diagnóstico, una sola vez');
  assert.ok(
    avisos[0].includes(ERROR_FUENTES),
    'el diagnóstico conserva el error que reportó el navegador',
  );
});

test('el resto del shell sigue igual', () => {
  const layout = LAYOUT();

  assert.match(
    layout,
    /<GestureHandlerRootView style=\{\{ backgroundColor: colors\.background, flex: 1 \}\}>/,
  );
  assert.match(layout, /<SafeAreaProvider style=\{\{ backgroundColor: colors\.background \}\}>/);
  assert.match(layout, /<AppProviders>[\s\S]*<Stack/);
  assert.match(layout, /<Stack\.Screen name="index" options=\{\{ headerShown: false \}\} \/>/);
  assert.doesNotMatch(
    layout,
    /expo-splash-screen/,
    'la espera es un componente, no un splash nativo',
  );
});

test('la ruta inicial sigue resolviendo los mismos destinos', () => {
  const ruta = RUTA_INICIAL();

  assert.match(ruta, /if \(!usuario\) \{ return <Redirect href="\/iniciar-sesion" \/>; \}/);
  assert.match(
    ruta,
    /return <Redirect href=\{calcularDestinoInicial\(Platform\.OS, roles\)\} \/>;/,
  );
});
